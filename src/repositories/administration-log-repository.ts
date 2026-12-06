import type { AdministrationLogEntry } from "../../shared/types/v1/administration-log-entry.js";
import { ADMINISTRATION_LOG_TIME_ZONE } from "../../shared/administration-logs.js";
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

export type AdministrationLogQuery = {
  beforeId: number | null;
  limit: number;
  action?: AdministrationLogEntry["action"];
  date?: string;
};

export function readAdministrationLogs({
  beforeId,
  limit,
  action,
  date,
}: AdministrationLogQuery): Promise<LogRow[]> {
  const sql = getDatabase();
  const olderEntries =
    beforeId === null ? sql`` : sql`AND log.id < ${beforeId}`;
  const matchingAction =
    action === undefined ? sql`` : sql`AND log.action = ${action}`;
  // Interpret each midnight separately because a Copenhagen day can be 23 or 25 hours.
  const onDate =
    date === undefined
      ? sql``
      : sql`
          AND log.occurred_at >= (${date}::date::timestamp AT TIME ZONE ${ADMINISTRATION_LOG_TIME_ZONE})
          AND log.occurred_at < ((${date}::date + 1)::timestamp AT TIME ZONE ${ADMINISTRATION_LOG_TIME_ZONE})
        `;
  return sql<LogRow[]>`
    SELECT log.id, log.action, log.actor_user_id, actor.username AS actor_username,
      log.occurred_at, log.target_id
    FROM administration_logs AS log
    JOIN users AS actor ON actor.id = log.actor_user_id
    WHERE TRUE
      ${olderEntries}
      ${matchingAction}
      ${onDate}
    ORDER BY log.id DESC
    LIMIT ${limit}
  `;
}
