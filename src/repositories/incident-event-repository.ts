import type postgres from "postgres";
import type { Role } from "../../shared/auth/roles.js";
import type { Db } from "../db/client.js";

// Only incident-log-service.ts may import this file. Everything else writes
// events through appendEvent, so the actor and clock rules live in one place.

export type EventPayload = {
  readonly [key: string]: postgres.JSONValue | undefined;
};

export type IncidentEvent = {
  id: string;
  sequence: string; // BIGINT arrives as a string from the postgres library
  type: string;
  schemaVersion: number;
  actorType: "USER" | "SYSTEM";
  actorId: string;
  actorRole: Role | null;
  subjectType: string;
  subjectId: string;
  activationId: string | null;
  line: string | null;
  payload: EventPayload;
  serverTime: Date;
  clientTime: Date | null;
};

// The database sets id, sequence and server_time. They can't be passed in.
export type NewIncidentEventRow = Omit<
  IncidentEvent,
  "id" | "sequence" | "serverTime"
>;

export async function insertEvent(
  db: Db,
  event: NewIncidentEventRow,
): Promise<IncidentEvent> {
  const [inserted] = await db<IncidentEvent[]>`
    INSERT INTO incident_events
      (type, schema_version, actor_type, actor_id, actor_role, subject_type,
       subject_id, activation_id, line, payload, client_time)
    VALUES
      (${event.type}, ${event.schemaVersion}, ${event.actorType}, ${event.actorId},
       ${event.actorRole}, ${event.subjectType}, ${event.subjectId},
       ${event.activationId}, ${event.line}, ${db.json(event.payload)},
       ${event.clientTime})
    RETURNING *
  `;
  return inserted;
}

export function listEventsForActivation(
  db: Db,
  activationId: string,
): Promise<IncidentEvent[]> {
  return db<IncidentEvent[]>`
    SELECT * FROM incident_events
    WHERE activation_id = ${activationId}
    ORDER BY sequence
  `;
}

// The timeline of one activation: its own events, and the line group's
// announcements, which have no activation id, written while it was active.
export function listTimelineEvents(
  db: Db,
  activation: {
    activationId: string;
    lineGroup: string;
    activatedAt: Date;
    deactivatedAt: Date | null;
  },
): Promise<IncidentEvent[]> {
  return db<IncidentEvent[]>`
    SELECT * FROM incident_events
    WHERE activation_id = ${activation.activationId}
      OR (
        activation_id IS NULL
        AND line = ${activation.lineGroup}
        AND server_time >= ${activation.activatedAt}
        AND (${activation.deactivatedAt}::timestamptz IS NULL
          OR server_time <= ${activation.deactivatedAt})
      )
    ORDER BY sequence
  `;
}
