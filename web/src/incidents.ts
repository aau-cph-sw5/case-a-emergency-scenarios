import { isLineGroup, type LineGroup } from "../../shared/auth/line-groups";
import { isRecord } from "../../shared/scenario/active-scenario";
import type { IncidentEvents } from "../../shared/types/v1/incident-events";
import type { IncidentList } from "../../shared/types/v1/incident-list";
import { ApiError, getJson, userMessage } from "./get-json";

export type Incident = IncidentList[number];
export type IncidentEvent = IncidentEvents[number];

export type IncidentFilter = {
  from?: string;
  to?: string;
  lineGroup?: LineGroup;
};

function isPositiveSafeInt(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
}

function isTimestamp(value: unknown): value is string {
  return typeof value === "string" && !Number.isNaN(Date.parse(value));
}

// Checks the fields of contracts/v1/incident-list.schema.json that the client
// reads, including parseable timestamps so formatters can trust them.
function isIncident(data: unknown): data is Incident {
  if (!isRecord(data)) return false;
  return (
    isPositiveSafeInt(data.activationId) &&
    typeof data.scenarioName === "string" &&
    isLineGroup(data.lineGroup) &&
    isTimestamp(data.startedAt) &&
    (data.endedAt === null || isTimestamp(data.endedAt)) &&
    (data.status === "ACTIVE" || data.status === "CLOSED")
  );
}

export function isIncidentList(data: unknown): data is IncidentList {
  return Array.isArray(data) && data.every(isIncident);
}

// Checks the fields of contracts/v1/incident-events.schema.json that the client
// reads, including parseable timestamps so formatters can trust them.
function isIncidentEvent(data: unknown): data is IncidentEvent {
  if (!isRecord(data)) return false;
  return (
    typeof data.id === "string" &&
    typeof data.type === "string" &&
    typeof data.schemaVersion === "number" &&
    (data.actorType === "USER" || data.actorType === "SYSTEM") &&
    (data.actorRole === null || typeof data.actorRole === "string") &&
    (data.line === null || typeof data.line === "string") &&
    isRecord(data.payload) &&
    isTimestamp(data.serverTime) &&
    (data.clientTime === null || isTimestamp(data.clientTime))
  );
}

export function isIncidentEvents(data: unknown): data is IncidentEvents {
  return Array.isArray(data) && data.every(isIncidentEvent);
}

export function buildIncidentsPath(filter: IncidentFilter): string {
  const params = new URLSearchParams();
  if (filter.from) params.set("from", filter.from);
  if (filter.to) params.set("to", filter.to);
  if (filter.lineGroup) params.set("lineGroup", filter.lineGroup);
  const query = params.toString();
  return query ? `/api/v1/incidents?${query}` : "/api/v1/incidents";
}

export function fetchIncidents(
  token: string,
  filter: IncidentFilter,
  signal: AbortSignal,
): Promise<IncidentList> {
  return getJson(buildIncidentsPath(filter), token, isIncidentList, signal);
}

export function fetchIncidentEvents(
  token: string,
  activationId: number,
  signal: AbortSignal,
): Promise<IncidentEvents> {
  return getJson(
    `/api/v1/activations/${activationId}/events`,
    token,
    isIncidentEvents,
    signal,
  );
}

export function incidentError(reason: unknown): string {
  if (reason instanceof ApiError && reason.status === 404) {
    return "Hændelsen findes ikke længere.";
  }
  return userMessage(reason);
}
