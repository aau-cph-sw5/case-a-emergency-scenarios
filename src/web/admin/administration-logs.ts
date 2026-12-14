import { isAdministrationLogAction } from "../../shared/administration-logs";
import type { AdministrationLogEntry } from "../../shared/types/v1/administration-log-entry";
import { getJson } from "../data/get-json";

export type LogFilters = {
  action: AdministrationLogEntry["action"] | "";
  date: string;
};

export type LogRequest = LogFilters & { beforeId?: number };

const PAGE_SIZE = 25;

function isEntry(data: unknown): data is AdministrationLogEntry {
  const entry = data as Partial<AdministrationLogEntry> | null;
  return (
    typeof entry?.id === "number" &&
    Number.isSafeInteger(entry.id) &&
    isAdministrationLogAction(entry.action) &&
    typeof entry.actorUserId === "number" &&
    typeof entry.actorUsername === "string" &&
    typeof entry.occurredAt === "string" &&
    Number.isFinite(Date.parse(entry.occurredAt)) &&
    typeof entry.targetId === "string"
  );
}

function isEntryList(data: unknown): data is AdministrationLogEntry[] {
  return Array.isArray(data) && data.every(isEntry);
}

export async function fetchAdministrationLogs(
  token: string,
  { action, date, beforeId }: LogRequest,
  signal: AbortSignal,
) {
  // Look one entry ahead to avoid offering an empty page at the end of the log.
  const params = new URLSearchParams({ limit: String(PAGE_SIZE + 1) });
  if (action) params.set("action", action);
  if (date) params.set("date", date);
  if (beforeId !== undefined) params.set("beforeId", String(beforeId));

  const rows = await getJson(
    `/api/v1/admin/logs?${params}`,
    token,
    isEntryList,
    signal,
  );
  return {
    entries: rows.slice(0, PAGE_SIZE),
    hasMore: rows.length > PAGE_SIZE,
  };
}
