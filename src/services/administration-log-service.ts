import type { AdministrationLogEntry } from "../../shared/types/v1/administration-log-entry.js";
import { readAdministrationLogs } from "../repositories/administration-log-repository.js";

export async function listAdministrationLogs(
  beforeId: number | null,
  limit: number,
): Promise<AdministrationLogEntry[]> {
  const rows = await readAdministrationLogs(beforeId, limit);
  return rows.map(({ occurredAt, ...entry }) => ({
    ...entry,
    occurredAt: occurredAt.toISOString(),
  }));
}
