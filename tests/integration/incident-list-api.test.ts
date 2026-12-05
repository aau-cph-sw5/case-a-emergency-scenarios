import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { app } from "../../src/app.js";
import { getDatabase } from "../../src/db/client.js";
import { validate } from "../../src/validation/contract-validator.js";
import { seedTestUsers } from "../../scripts/seed-test-users.js";
import type { IncidentList } from "../../shared/types/v1/incident-list.js";
import {
  closeOwnerDatabase,
  getOwnerDatabase,
  seedTestScenarios,
  seededUser,
} from "./helpers.js";
import { api, assertError, login } from "./http-socket-helpers.js";

// Tests for the list an analyst picks a past incident from (MET-A-024).
let server: Server;
let baseUrl: string;
let analystToken: string;
let midnightId: number;
let deletedId: number;
let activeId: number;
let summerId: number;

const getIncidents = (query = "", token = analystToken) =>
  api(baseUrl, `/api/v1/incidents${query}`, token);

async function ids(query: string) {
  const response = await getIncidents(query);
  assert.equal(response.status, 200, query);
  return ((await response.json()) as IncidentList).map((i) => i.activationId);
}

// Inserted directly, with chosen times and no events.
async function seedActivation(
  scenario: string,
  by: number,
  startedAt: string,
  endedAt: string | null,
) {
  const [row] = await getOwnerDatabase()<{ id: number }[]>`
    INSERT INTO incident_activations
      (scenario_version_id, scenario_id, line_group, activated_at, deactivated_at, activated_by)
    SELECT current_version_id, scenario_id, line_group,
      ${startedAt}::timestamptz, ${endedAt}::timestamptz, ${by}
    FROM scenarios WHERE scenario_id = ${scenario} RETURNING id
  `;
  return row.id;
}

before(async () => {
  const users = await seedTestUsers("incidents-");
  await seedTestScenarios();
  server = await new Promise<Server>((resolve) => {
    const s = app.listen(0, "127.0.0.1", () => resolve(s));
  });
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

  const by = seededUser(users, "OPERATOR", "M1_M2").id;
  // M1/M2, 23:30 on 15 January to 00:30 on 16 January, Copenhagen time (CET).
  midnightId = await seedActivation(
    "DEMO-001",
    by,
    "2026-01-15T22:30Z",
    "2026-01-15T23:30Z",
  );
  // M1/M2, 9 to 11 January. Its scenario is deleted afterwards.
  deletedId = await seedActivation(
    "DEMO-003",
    by,
    "2026-01-09T09:00Z",
    "2026-01-11T10:00Z",
  );
  await getOwnerDatabase()`UPDATE scenarios SET deleted_at = now() WHERE scenario_id = 'DEMO-003'`;
  // M3/M4, active since 18 January.
  activeId = await seedActivation("DEMO-002", by, "2026-01-18T10:00Z", null);
  // M1/M2, 00:30 to 01:00 summer time (CEST) on 15 July.
  summerId = await seedActivation(
    "DEMO-001",
    by,
    "2026-07-14T22:30Z",
    "2026-07-14T23:00Z",
  );
  analystToken = await login(
    baseUrl,
    "incidents-analyst-m3m4",
    "analyst123",
    "web",
  );
});

after(async () => {
  await getOwnerDatabase()`UPDATE scenarios SET deleted_at = NULL WHERE scenario_id = 'DEMO-003'`;
  await new Promise<void>((resolve) => server.close(() => resolve()));
  await getDatabase().end();
  await closeOwnerDatabase();
});

test("an analyst lists both line groups newest first, with incidents without events and of deleted scenarios", async () => {
  const response = await getIncidents();
  assert.equal(response.status, 200);
  const items = (await response.json()) as IncidentList;
  assert.deepEqual(validate(items, "incident-list.schema.json"), []);
  assert.deepEqual(
    items.map((i) => i.activationId),
    [summerId, activeId, midnightId, deletedId],
  );
  assert.equal(items[1].status, "ACTIVE");
  assert.equal(items[1].endedAt, null);
  assert.equal(items[1].lineGroup, "M3_M4");
  assert.equal(items[2].scenarioName, "Synthetic fallback scenario");
  assert.equal(items[3].scenarioName, "Synthetic fallback scenario 3");
  assert.equal(items[3].status, "CLOSED");
});

test("lineGroup narrows the list to one line group", async () => {
  assert.deepEqual(await ids("?lineGroup=M1_M2"), [
    summerId,
    midnightId,
    deletedId,
  ]);
  assert.deepEqual(await ids("?lineGroup=M3_M4"), [activeId]);
});

test("from and to match incidents active on any of those Copenhagen days", async () => {
  const cases: [string, number[]][] = [
    // Crosses midnight in winter, so it is on both days.
    ["?from=2026-01-15&to=2026-01-15", [midnightId]],
    ["?from=2026-01-16&to=2026-01-16", [midnightId]],
    ["?from=2026-01-14&to=2026-01-14", []],
    ["?from=2026-01-17&to=2026-01-17", []],
    // Started before from and ended after to.
    ["?from=2026-01-10&to=2026-01-10", [deletedId]],
    // Still active, so on every later day.
    ["?from=2026-01-20", [summerId, activeId]],
    ["?to=2026-01-17", [midnightId, deletedId]],
    // 00:30 summer time is on 15 July, not 14 July.
    ["?from=2026-07-15&to=2026-07-15", [summerId, activeId]],
    ["?from=2026-07-14&to=2026-07-14", [activeId]],
  ];
  for (const [query, expected] of cases) {
    assert.deepEqual(await ids(query), expected, query);
  }
});

test("dates and lineGroup combine", async () => {
  assert.deepEqual(
    await ids("?lineGroup=M1_M2&from=2026-07-15&to=2026-07-15"),
    [summerId],
  );
});

test("an invalid, repeated or inverted parameter answers 400", async () => {
  for (const query of [
    "?from=2026-02-29",
    "?from=0000-01-01",
    "?to=not-a-date",
    "?from=2026-01-16&to=2026-01-15",
    "?lineGroup=M1",
    "?from=2026-01-15&from=2026-01-16",
    "?lineGroup=M1_M2&lineGroup=M3_M4",
  ]) {
    await assertError(await getIncidents(query), 400, "E0005");
  }
});

test("an operator can not list incidents", async () => {
  const token = await login(
    baseUrl,
    "incidents-operator",
    "operator123",
    "web",
  );
  assert.equal((await getIncidents("", token)).status, 403);
});

test("listing incidents without a token is refused", async () => {
  const response = await fetch(`${baseUrl}/api/v1/incidents`);
  assert.equal(response.status, 401);
});
