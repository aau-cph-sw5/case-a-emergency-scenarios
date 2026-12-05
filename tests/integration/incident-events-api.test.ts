import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { app } from "../../src/app.js";
import { getDatabase } from "../../src/db/client.js";
import { validate } from "../../src/validation/contract-validator.js";
import { seedTestUsers } from "../../scripts/seed-test-users.js";
import type { IncidentEvents } from "../../shared/types/v1/incident-events.js";
import {
  closeOwnerDatabase,
  getOwnerDatabase,
  seedTestScenarios,
} from "./helpers.js";

// Tests for reading the timeline of one incident, which is what the
// analyst's page shows (MET-A-024).
let server: Server;
let baseUrl: string;
let activationId: number;
let emptyActivationId: number;

async function login(username: string, password: string) {
  const response = await fetch(`${baseUrl}/api/v1/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password, client: "web" }),
  });
  assert.equal(response.status, 200);
  return ((await response.json()) as { token: string }).token;
}

function post(path: string, token: string, body?: unknown) {
  return fetch(`${baseUrl}${path}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

async function announce(token: string, text: string) {
  const response = await post("/api/v1/announcements", token, {
    clientMessageId: randomUUID(),
    text,
    writtenAt: new Date().toISOString(),
  });
  assert.equal(response.status, 201);
}

function getEventsForIncident(id: number | string, token?: string) {
  return fetch(`${baseUrl}/api/v1/activations/${id}/events`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
}

before(async () => {
  await seedTestUsers("events-");
  await seedTestScenarios();
  server = await new Promise<Server>((resolve) => {
    const listening = app.listen(0, "127.0.0.1", () => resolve(listening));
  });
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

  // An M1/M2 operator activates DEMO-001 (an M1/M2 scenario), sends an
  // announcement and stands the scenario down. An M3/M4 operator announces
  // meanwhile, and the M1/M2 operator announces again after the stand-down.
  const operatorToken = await login("events-operator", "operator123");
  const otherGroupToken = await login("events-operator-m3m4", "operator123");

  const activated = await post(
    "/api/v1/scenarios/DEMO-001/activate",
    operatorToken,
  );
  assert.equal(activated.status, 201);
  activationId = (await activated.json()).activationId;

  await announce(operatorToken, "Under hændelsen");
  await announce(otherGroupToken, "Anden liniegruppe");

  const stoodDown = await post(
    `/api/v1/activations/${activationId}/stand-down`,
    operatorToken,
  );
  assert.equal(stoodDown.status, 200);

  await announce(operatorToken, "Efter hændelsen");

  // An activation with no events. The application always writes
  // SCENARIO_ACTIVATED with the activation, so it is inserted directly.
  const [empty] = await getOwnerDatabase()<{ id: number }[]>`
    INSERT INTO incident_activations
      (scenario_version_id, scenario_id, line_group, activated_at,
       deactivated_at, activated_by)
    SELECT scenario_version_id, scenario_id, line_group,
      now() - interval '2 hours', now() - interval '1 hour', activated_by
    FROM incident_activations WHERE id = ${activationId}
    RETURNING id
  `;
  emptyActivationId = empty.id;
});

after(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
  await getDatabase().end();
  await closeOwnerDatabase();
});

test("an analyst gets the activation's events and its announcements in sequence order", async () => {
  const token = await login("events-analyst", "analyst123");
  const response = await getEventsForIncident(activationId, token);
  assert.equal(response.status, 200);
  const events = (await response.json()) as IncidentEvents;
  assert.deepEqual(validate(events, "incident-events.schema.json"), []);
  assert.deepEqual(
    events.map((event) => event.type),
    ["SCENARIO_ACTIVATED", "ANNOUNCEMENT_SENT", "SCENARIO_STOOD_DOWN"],
  );
  assert.equal(events[1].payload.text, "Under hændelsen");
  assert.equal(events[1].activationId, String(activationId));
  assert.ok(events[1].clientTime, "an announcement keeps the device's time");
  const sequences = events.map((event) => event.sequence);
  assert.deepEqual(
    sequences,
    [...sequences].sort((a, b) => a - b),
  );
});

test("an analyst of the other line group can read the timeline too", async () => {
  const token = await login("events-analyst-m3m4", "analyst123");
  const response = await getEventsForIncident(activationId, token);
  assert.equal(response.status, 200);
  assert.equal(((await response.json()) as IncidentEvents).length, 3);
});

test("an incident with no events answers an empty list, not an error", async () => {
  const token = await login("events-analyst", "analyst123");
  const response = await getEventsForIncident(emptyActivationId, token);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), []);
});

test("an operator can not use the get-events endpoint", async () => {
  const token = await login("events-operator", "operator123");
  const response = await getEventsForIncident(activationId, token);
  assert.equal(response.status, 403);
});

test("a non-existing incident answers 404", async () => {
  const token = await login("events-analyst", "analyst123");
  // 1000000000 just represents an incident that does not exist.
  const response = await getEventsForIncident(1000000000, token);
  assert.equal(response.status, 404);
});

test("an activation id that is not a positive integer answers 400", async () => {
  const token = await login("events-analyst", "analyst123");
  for (const id of ["1e2", "0", "abc"]) {
    const response = await getEventsForIncident(id, token);
    assert.equal(response.status, 400, id);
  }
});

test("trying to get events without a token is refused", async () => {
  const response = await getEventsForIncident(activationId);
  assert.equal(response.status, 401);
});
