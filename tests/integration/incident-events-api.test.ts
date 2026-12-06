import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { app } from "../../src/app.js";
import { getDatabase } from "../../src/db/client.js";
import { validate } from "../../src/validation/contract-validator.js";
import { seedTestUsers } from "../../scripts/seed-test-users.js";
import { seedTestScenarios } from "./helpers.js";

// Tests for reading the events of one incident,
// which is what the analyst's timeline shows.
let server: Server;
let baseUrl: string;
let activationId: number;

async function login(username: string, password: string) {
  const response = await fetch(`${baseUrl}/api/v1/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password, client: "web" }),
  });
  assert.equal(response.status, 200);
  return ((await response.json()) as { token: string }).token;
}

function getEventsForIncident(id: number, token?: string) {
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

  // In this test-scenario an M1/M2 operator activates a scenario and stands it down,
  // so there is one incident with events to read from.
  const operatorToken = await login("events-operator", "operator123");

  const activated = await fetch(
    // The test-scenario activates DEMO-001 which is an M1/M2 scenario.
    `${baseUrl}/api/v1/scenarios/DEMO-001/activate`,
    { method: "POST", headers: { Authorization: `Bearer ${operatorToken}` } },
  );
  assert.equal(activated.status, 201);
  activationId = (await activated.json()).activationId;

  const announced = await fetch(`${baseUrl}/api/v1/announcements`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${operatorToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      clientMessageId: randomUUID(),
      text: "Husk veste",
      writtenAt: new Date().toISOString(),
    }),
  });
  assert.equal(announced.status, 201);

  const stoodDown = await fetch(
    `${baseUrl}/api/v1/activations/${activationId}/stand-down`,
    { method: "POST", headers: { Authorization: `Bearer ${operatorToken}` } },
  );
  assert.equal(stoodDown.status, 200);
});

after(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
  await getDatabase().end();
});

test("an analyst gets the events of an incident in sequence order", async () => {
  const token = await login("events-analyst", "analyst123");
  const response = await getEventsForIncident(activationId, token);
  assert.equal(response.status, 200);
  const events = await response.json();
  assert.deepEqual(validate(events, "incident-events.schema.json"), []);
  assert.deepEqual(
    events.map((event: { type: string }) => event.type),
    ["SCENARIO_ACTIVATED", "ANNOUNCEMENT_SENT", "SCENARIO_STOOD_DOWN"],
  );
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

test("getting incident-events from another line group answers 404", async () => {
  const token = await login("events-analyst-m3m4", "analyst123");
  const response = await getEventsForIncident(activationId, token);
  assert.equal(response.status, 404);
});

test("trying to get events without a token is refused", async () => {
  const response = await getEventsForIncident(activationId);
  assert.equal(response.status, 401);
});
