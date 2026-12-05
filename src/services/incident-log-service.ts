import { getDatabase, type Db } from "../db/client.js";
import { findActivationWindow } from "../repositories/activation-repository.js";
import {
  insertEvent,
  listEventsForActivation,
  listTimelineEvents,
  type EventPayload,
  type IncidentEvent,
} from "../repositories/incident-event-repository.js";
import type { AuthUser } from "./auth-service.js";
import type { IncidentEvents } from "../../shared/types/v1/incident-events.js";

// What a feature passes in. There's no actor, id, sequence or time here:
// the actor comes from the verified token, and the rest from the database.
export type NewIncidentEvent = {
  type: string; // SCREAMING_SNAKE_CASE, past tense, e.g. "SCENARIO_ACTIVATED"
  schemaVersion: number; // version of this type's payload shape
  subject: { type: string; id: string };
  activationId?: string;
  line?: string;
  payload?: EventPayload; // Data for this event, as allowed by its contract.
  clientTime?: Date; // the device's own time, e.g. for queued steward reports
};

// The single write entry point for the incident log. Pass the transaction that
// makes the change being recorded, so the change and its event commit together.
export async function appendEvent(
  db: Db,
  user: AuthUser,
  event: NewIncidentEvent,
): Promise<IncidentEvent> {
  return insertEvent(db, {
    type: event.type,
    schemaVersion: event.schemaVersion,
    actorType: "USER",
    actorId: String(user.userId),
    actorRole: user.role,
    subjectType: event.subject.type,
    subjectId: event.subject.id,
    activationId: event.activationId ?? null,
    line: event.line ?? null,
    payload: event.payload ?? {},
    clientTime: event.clientTime ?? null,
  });
}

export function listIncidentEvents(
  db: Db,
  activationId: string,
): Promise<IncidentEvent[]> {
  return listEventsForActivation(db, activationId);
}

// The timeline an analyst reads for one activation (MET-A-024), in the shape
// of incident-events.schema.json. Undefined when the activation doesn't exist.
export async function getIncidentTimeline(
  activationId: number,
  db: Db = getDatabase(),
): Promise<IncidentEvents | undefined> {
  const activation = await findActivationWindow(activationId, db);
  if (!activation) return undefined;
  const events = await listTimelineEvents(db, {
    ...activation,
    activationId: String(activation.activationId),
  });
  return events.map((event) => ({
    ...event,
    // BIGINT arrives as a string. Sequences stay far below 2^53.
    sequence: Number(event.sequence),
    serverTime: event.serverTime.toISOString(),
    clientTime: event.clientTime?.toISOString() ?? null,
  }));
}

// Writes a system-attributed event when no individual user actor should be recorded.
export async function appendSystemEvent(
  db: Db,
  actorId: string,
  event: NewIncidentEvent,
): Promise<IncidentEvent> {
  return insertEvent(db, {
    type: event.type,
    schemaVersion: event.schemaVersion,
    actorType: "SYSTEM",
    actorId,
    actorRole: null,
    subjectType: event.subject.type,
    subjectId: event.subject.id,
    activationId: event.activationId ?? null,
    line: event.line ?? null,
    payload: event.payload ?? {},
    clientTime: event.clientTime ?? null,
  });
}
