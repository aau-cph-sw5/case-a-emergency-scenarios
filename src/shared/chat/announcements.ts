import type { AnnouncementEvent } from "../socket/events";
import type { Announcement } from "../types/v1/announcement";

// Checks for Global chat data from the server, shared by the
// operator dashboard and the steward app.

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export function isAnnouncement(value: unknown): value is Announcement {
  return (
    isRecord(value) &&
    Number.isSafeInteger(value.id) &&
    typeof value.clientMessageId === "string" &&
    typeof value.senderName === "string" &&
    typeof value.text === "string" &&
    typeof value.writtenAt === "string" &&
    typeof value.receivedAt === "string"
  );
}

export function isAnnouncementList(value: unknown): value is Announcement[] {
  return Array.isArray(value) && value.every(isAnnouncement);
}

export function isAnnouncementEvent(
  value: unknown,
): value is AnnouncementEvent {
  return isRecord(value) && isAnnouncement(value.announcement);
}

export function mergeAnnouncements(
  current: Announcement[],
  added: Announcement[],
): Announcement[] {
  const byId = new Map(current.map((item) => [item.id, item]));
  for (const item of added) byId.set(item.id, item);
  return [...byId.values()].sort((a, b) => a.id - b.id);
}
