import type { IncidentEvents } from "../../shared/types/v1/incident-events";

export type IncidentEventFixture = IncidentEvents[number];

export function makeIncidentEvent(
  overrides: Partial<IncidentEventFixture> = {},
): IncidentEventFixture {
  return {
    id: "evt-1",
    sequence: 1,
    type: "SCENARIO_ACTIVATED",
    schemaVersion: 1,
    actorType: "USER",
    actorId: "42",
    actorRole: "OPERATOR",
    subjectType: "activation",
    subjectId: "10",
    activationId: "10",
    line: null,
    payload: { scenarioId: "DEMO-001" },
    serverTime: "2026-01-15T22:30:05.000Z",
    clientTime: null,
    ...overrides,
  };
}
