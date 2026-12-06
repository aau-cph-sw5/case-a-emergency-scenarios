import type { LineGroup } from "../../shared/auth/line-groups.js";
import { ERROR_CODES, type ErrorCode } from "../../shared/error-codes.js";
import type { Announcement } from "../../shared/types/v1/announcement.js";
import type { AnnouncementRequest } from "../../shared/types/v1/announcement-request.js";
import { getDatabase } from "../db/client.js";
import {
  findAnnouncementByClientId,
  insertAnnouncement,
  listAnnouncements,
  lockAnnouncementClientId,
  lockAnnouncementLineGroup,
} from "../repositories/announcement-repository.js";
import {
  listActivations,
  lockActivationLifecycle,
} from "../repositories/activation-repository.js";
import type { AuthUser } from "./auth-service.js";
import { appendEvent } from "./incident-log-service.js";

// How many announcements a client gets at most; older ones stay stored.
export const ANNOUNCEMENT_LIMIT = 100;

export type CreateAnnouncementResult =
  | { kind: "created"; announcement: Announcement; lineGroup: LineGroup }
  | { kind: "repeat"; announcement: Announcement }
  | { kind: "refused"; code: ErrorCode };

export async function createAnnouncement(
  user: AuthUser,
  request: AnnouncementRequest,
): Promise<CreateAnnouncementResult> {
  return getDatabase().begin(async (tx) => {
    const clientMessageId = request.clientMessageId.toLowerCase();
    await lockAnnouncementClientId(tx, clientMessageId);

    const previous = await findAnnouncementByClientId(tx, clientMessageId);
    if (previous) {
      const sameContent =
        previous.lineGroup === user.lineGroup &&
        previous.senderId === user.userId &&
        previous.announcement.text === request.text &&
        Date.parse(previous.announcement.writtenAt) ===
          Date.parse(request.writtenAt);
      return sameContent
        ? { kind: "repeat", announcement: previous.announcement }
        : { kind: "refused", code: ERROR_CODES.CONFLICT };
    }

    // Always after the clientMessageId lock, so two requests never wait on
    // each other's locks.
    await lockAnnouncementLineGroup(tx, user.lineGroup);
    const announcement = await insertAnnouncement(tx, {
      clientMessageId,
      lineGroup: user.lineGroup,
      senderId: user.userId,
      text: request.text,
      writtenAt: new Date(request.writtenAt),
    });

    await lockActivationLifecycle(tx);
    const [activation] = (await listActivations("ACTIVE", tx)).filter(
      (active) => active.lineGroup === user.lineGroup,
    );

    // The announcement and its log event are in one transaction, so both
    // succeed or neither does.
    await appendEvent(tx, user, {
      type: "ANNOUNCEMENT_SENT",
      schemaVersion: 1,
      subject: { type: "announcement", id: String(announcement.id) },
      line: user.lineGroup,
      activationId: activation ? String(activation.activationId) : undefined,
      payload: {
        text: announcement.text,
        writtenAt: announcement.writtenAt,
        receivedAt: announcement.receivedAt,
      },
      clientTime: new Date(announcement.writtenAt),
    });

    return { kind: "created", announcement, lineGroup: user.lineGroup };
  });
}

export function readAnnouncements(user: AuthUser): Promise<Announcement[]> {
  return listAnnouncements(getDatabase(), user.lineGroup, ANNOUNCEMENT_LIMIT);
}
