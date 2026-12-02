import type { LineGroup } from "../../shared/auth/line-groups.js";
import type { Announcement } from "../../shared/types/v1/announcement.js";
import type { Db } from "../db/client.js";

type StoredAnnouncement = {
  id: number;
  clientMessageId: string;
  lineGroup: LineGroup;
  senderId: number;
  senderName: string;
  text: string;
  writtenAt: Date;
  receivedAt: Date;
};

export type FoundAnnouncement = {
  lineGroup: LineGroup;
  senderId: number;
  announcement: Announcement;
};

function toAnnouncement(row: StoredAnnouncement): Announcement {
  return {
    id: row.id,
    clientMessageId: row.clientMessageId,
    senderName: row.senderName,
    text: row.text,
    writtenAt: row.writtenAt.toISOString(),
    receivedAt: row.receivedAt.toISOString(),
  };
}

export async function lockAnnouncementClientId(
  db: Db,
  clientMessageId: string,
): Promise<void> {
  // Make requests with the same ID wait so a retry can't save twice.
  await db`
    SELECT pg_advisory_xact_lock(hashtext(${`announcement:${clientMessageId}`}))
  `;
}

export async function lockAnnouncementLineGroup(
  db: Db,
  lineGroup: LineGroup,
): Promise<void> {
  // One new announcement per line group at a time, so they are committed in
  // id order. Otherwise a lower id could arrive after a higher one, and a
  // steward who already read the higher one would never see it as new.
  await db`
    SELECT pg_advisory_xact_lock(hashtext(${`announcement-line:${lineGroup}`}))
  `;
}

export async function findAnnouncementByClientId(
  db: Db,
  clientMessageId: string,
): Promise<FoundAnnouncement | null> {
  const [row] = await db<StoredAnnouncement[]>`
    SELECT a.id, a.client_message_id, a.line_group, a.sender_id,
           u.username AS sender_name, a.text, a.written_at, a.received_at
    FROM announcements a
    JOIN users u ON u.id = a.sender_id
    WHERE a.client_message_id = ${clientMessageId}
  `;
  return row
    ? {
        lineGroup: row.lineGroup,
        senderId: row.senderId,
        announcement: toAnnouncement(row),
      }
    : null;
}

export async function insertAnnouncement(
  db: Db,
  input: {
    clientMessageId: string;
    lineGroup: LineGroup;
    senderId: number;
    text: string;
    writtenAt: Date;
  },
): Promise<Announcement> {
  // Keep when the operator wrote it; the database records when it arrived.
  const [row] = await db<StoredAnnouncement[]>`
    WITH inserted AS (
      INSERT INTO announcements
        (client_message_id, line_group, sender_id, text, written_at)
      VALUES
        (${input.clientMessageId}, ${input.lineGroup}, ${input.senderId},
         ${input.text}, ${input.writtenAt})
      RETURNING *
    )
    SELECT i.id, i.client_message_id, i.line_group, i.sender_id,
           u.username AS sender_name, i.text, i.written_at, i.received_at
    FROM inserted i
    JOIN users u ON u.id = i.sender_id
  `;
  return toAnnouncement(row);
}

// The line group's latest announcements.
export async function listAnnouncements(
  db: Db,
  lineGroup: LineGroup,
  limit: number,
): Promise<Announcement[]> {
  const rows = await db<StoredAnnouncement[]>`
    SELECT a.id, a.client_message_id, a.line_group, a.sender_id,
           u.username AS sender_name, a.text, a.written_at, a.received_at
    FROM announcements a
    JOIN users u ON u.id = a.sender_id
    WHERE a.line_group = ${lineGroup}
    ORDER BY a.id DESC
    LIMIT ${limit}
  `;
  return rows.map(toAnnouncement);
}
