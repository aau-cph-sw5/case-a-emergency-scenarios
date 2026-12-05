import type { AdministrationLogEntry } from "../../shared/types/v1/administration-log-entry.js";
import { getDatabase, type Db } from "../db/client.js";

type LogRow = Omit<AdministrationLogEntry, "occurredAt"> & { occurredAt: Date };

export async function insertAdministrationLog(
  db: Db,
  action: AdministrationLogEntry["action"],
  actorUserId: number,
  targetId: string,
): Promise<void> {
  await db`
    INSERT INTO administration_logs (action, actor_user_id, target_id)
    VALUES (${action}, ${actorUserId}, ${targetId})
  `;
}

export function readAdministrationLogs(
  beforeId: number | null,
  limit: number,
): Promise<LogRow[]> {
  const sql = getDatabase();
  const olderEntries =
    beforeId === null ? sql`` : sql`WHERE log.id < ${beforeId}`;
  return sql<LogRow[]>`
    SELECT log.id, log.action, log.actor_user_id, actor.username AS actor_username,
      log.occurred_at, log.target_id
    FROM administration_logs AS log
    JOIN users AS actor ON actor.id = log.actor_user_id
    ${olderEntries}
    ORDER BY log.id DESC
    LIMIT ${limit}
  `;
}
