import { test } from "node:test";
import assert from "node:assert/strict";
import { ApiError } from "../../web/src/get-json.ts";
import {
  buildIncidentsPath,
  fetchIncidentEvents,
  fetchIncidents,
  incidentError,
  isIncidentEvents,
  isIncidentList,
  type Incident,
} from "../../web/src/incidents.ts";
import { makeIncidentEvent } from "../helpers/incident-events.ts";

const validIncident: Incident = {
  activationId: 1,
  scenarioId: "DEMO-001",
  scenarioName: "Scenarie 1",
  scenarioVersionId: 1,
  lineGroup: "M1_M2",
  startedAt: "2026-07-15T08:00:00.000Z",
  endedAt: null,
  status: "ACTIVE",
};

test("buildIncidentsPath encodes only supplied filter fields", () => {
  assert.equal(buildIncidentsPath({}), "/api/v1/incidents");
  assert.equal(
    buildIncidentsPath({ from: "2026-07-15" }),
    "/api/v1/incidents?from=2026-07-15",
  );
  assert.equal(
    buildIncidentsPath({
      from: "2026-07-15",
      to: "2026-07-16",
      lineGroup: "M1_M2",
    }),
    "/api/v1/incidents?from=2026-07-15&to=2026-07-16&lineGroup=M1_M2",
  );
});

test("isIncidentList accepts valid incidents and rejects malformed or invalid dates", () => {
  assert.equal(isIncidentList([validIncident]), true);
  assert.equal(
    isIncidentList([
      {
        ...validIncident,
        endedAt: "2026-07-15T09:00:00.000Z",
        status: "CLOSED",
      },
    ]),
    true,
  );

  for (const bad of [
    null,
    "not-an-array",
    [null],
    [{ ...validIncident, activationId: 0 }],
    [{ ...validIncident, activationId: -5 }],
    [{ ...validIncident, activationId: 1.5 }],
    [{ ...validIncident, activationId: Number.MAX_SAFE_INTEGER + 1 }],
    [{ ...validIncident, activationId: "1" }],
    [{ ...validIncident, scenarioName: 42 }],
    [{ ...validIncident, lineGroup: "M5" }],
    [{ ...validIncident, status: "PAUSED" }],
    [{ ...validIncident, startedAt: "" }],
    [{ ...validIncident, startedAt: "not-a-date" }],
    [{ ...validIncident, endedAt: "not-a-date" }],
  ]) {
    assert.equal(isIncidentList(bad), false);
  }
});

test("isIncidentEvents accepts valid events and rejects malformed or invalid dates", () => {
  assert.equal(isIncidentEvents([makeIncidentEvent()]), true);
  assert.equal(
    isIncidentEvents([
      makeIncidentEvent({ clientTime: "2026-01-15T22:29:00.000Z" }),
    ]),
    true,
  );

  for (const bad of [
    null,
    "not-an-array",
    [null],
    [{ ...makeIncidentEvent(), id: 123 }],
    [{ ...makeIncidentEvent(), type: null }],
    [{ ...makeIncidentEvent(), schemaVersion: "1" }],
    [{ ...makeIncidentEvent(), actorType: "BOT" }],
    [{ ...makeIncidentEvent(), actorRole: 123 }],
    [{ ...makeIncidentEvent(), line: 123 }],
    [{ ...makeIncidentEvent(), payload: [] }],
    [{ ...makeIncidentEvent(), payload: null }],
    [{ ...makeIncidentEvent(), serverTime: "not-a-date" }],
    [{ ...makeIncidentEvent(), clientTime: "not-a-date" }],
  ]) {
    assert.equal(isIncidentEvents(bad), false);
  }
});

test("fetchIncidents sends Authorization header and parses valid responses", async (t) => {
  const calls: Array<{ url: string; authorization: string | undefined }> = [];
  t.mock.method(
    globalThis,
    "fetch",
    async (url: string | URL | Request, init?: RequestInit) => {
      const headers = new Headers(init?.headers);
      calls.push({
        url: String(url),
        authorization: headers.get("Authorization") ?? undefined,
      });
      return new Response(JSON.stringify([validIncident]), { status: 200 });
    },
  );

  const controller = new AbortController();
  const list = await fetchIncidents(
    "analyst-secret",
    { from: "2026-07-15", lineGroup: "M1_M2" },
    controller.signal,
  );

  assert.equal(list.length, 1);
  assert.deepEqual(calls, [
    {
      url: "/api/v1/incidents?from=2026-07-15&lineGroup=M1_M2",
      authorization: "Bearer analyst-secret",
    },
  ]);
});

test("fetchIncidentEvents sends Authorization header and parses valid responses", async (t) => {
  const calls: Array<{ url: string; authorization: string | undefined }> = [];
  t.mock.method(
    globalThis,
    "fetch",
    async (url: string | URL | Request, init?: RequestInit) => {
      const headers = new Headers(init?.headers);
      calls.push({
        url: String(url),
        authorization: headers.get("Authorization") ?? undefined,
      });
      return new Response(JSON.stringify([makeIncidentEvent()]), {
        status: 200,
      });
    },
  );

  const controller = new AbortController();
  const events = await fetchIncidentEvents(
    "analyst-secret",
    7,
    controller.signal,
  );

  assert.equal(events.length, 1);
  assert.deepEqual(calls, [
    {
      url: "/api/v1/activations/7/events",
      authorization: "Bearer analyst-secret",
    },
  ]);
});

test("incidentError maps 404 to incident text and delegates other errors", () => {
  assert.equal(
    incidentError(new ApiError("not found", 404)),
    "Hændelsen findes ikke længere.",
  );
  assert.equal(
    incidentError(new ApiError("boom", 500)),
    "Serveren har et problem. Prøv igen om lidt.",
  );
});
