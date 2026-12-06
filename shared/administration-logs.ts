import type { AdministrationLogEntry } from "./types/v1/administration-log-entry.js";

export const ADMINISTRATION_LOG_TIME_ZONE = "Europe/Copenhagen";

export const ADMINISTRATION_LOG_ACTIONS = [
  "ACCOUNT_CREATED",
  "ACCOUNT_UPDATED",
  "ACCOUNT_DELETED",
  "SCENARIO_CREATED",
  "SCENARIO_UPDATED",
  "SCENARIO_DELETED",
  "SCENARIO_RESTORED",
] as const satisfies readonly AdministrationLogEntry["action"][];

export function isAdministrationLogAction(
  value: unknown,
): value is AdministrationLogEntry["action"] {
  return ADMINISTRATION_LOG_ACTIONS.some((action) => action === value);
}
