import type { AdministrationLogEntry } from "../../shared/types/v1/administration-log-entry.js";
import {
  readAdministrationLogs,
  type AdministrationLogQuery,
} from "../repositories/administration-log-repository.js";

export async function listAdministrationLogs(
  query: AdministrationLogQuery,
): Promise<AdministrationLogEntry[]> {
  const rows = await readAdministrationLogs(query);
  return rows.map(({ occurredAt, ...entry }) => ({
    ...entry,
    occurredAt: occurredAt.toISOString(),
  }));
}
