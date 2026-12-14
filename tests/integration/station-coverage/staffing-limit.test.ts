import "dotenv/config";
import test, { after, before, beforeEach } from "node:test";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { app } from "../../../src/api/app.js";
import { getDatabase } from "../../../src/api/db/client.js";
import { seedTestUsers } from "../../../scripts/seeding/seed-test-users.js";
import {
  closeOwnerDatabase,
  getOwnerDatabase,
  seedTestScenarios,
  seededUser,
} from "../helpers.js";

// A station takes no more stewards than it requires (#507, #540). Station B
// in DEMO-001 requires one.
const STATION = "Station B";

const sql = getDatabase();
// The application may not delete position reports, so cleanup runs as the owner.
const owner = getOwnerDatabase();
let server: Server;
let baseUrl: string;
let operatorToken: string;
let activationId: number;
const stewards: { id: string; token: string }[] = [];

async function login(username: string, password: string, client: string) {
  const response = await fetch(`${baseUrl}/api/v1/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password, client }),
  });
  return ((await response.json()) as { token: string }).token;
}

before(async () => {
  // Two sets of users, so two stewards in the same line group.
  const first = await seedTestUsers("limit-a-");
  const second = await seedTestUsers("limit-b-");
  await seedTestScenarios();

  server = await new Promise<Server>((resolve) => {
    const listening = app.listen(0, "127.0.0.1", () => resolve(listening));
  });
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

  for (const users of [first, second]) {
    const steward = seededUser(users, "STEWARD", "M1_M2");
    stewards.push({
      id: String(steward.id),
      token: await login(steward.username, "steward123", "mobile"),
    });
  }
  operatorToken = await login(
    seededUser(first, "OPERATOR", "M1_M2").username,
    "operator123",
    "web",
  );
  const activated = await fetch(
    `${baseUrl}/api/v1/scenarios/DEMO-001/activate`,
    {
      method: "POST",
      headers: { Authorization: `Bearer ${operatorToken}` },
    },
  );
  assert.equal(activated.status, 201);
  ({ activationId } = (await activated.json()) as { activationId: number });
});

// Every test starts with the station free.
beforeEach(async () => {
  await owner`DELETE FROM position_reports WHERE activation_id = ${activationId}`;
});

after(async () => {
  await owner`DELETE FROM position_reports WHERE activation_id = ${activationId}`;
  await new Promise<void>((resolve) => server.close(() => resolve()));
  await sql.end();
  await closeOwnerDatabase();
});

async function report(steward: number, event = "EN_ROUTE") {
  const response = await fetch(`${baseUrl}/api/v1/position-reports`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${stewards[steward].token}`,
    },
    body: JSON.stringify({
      activationId,
      staff: "",
      station: STATION,
      reportedAt: "2026-12-02T08:00:00Z",
      event,
    }),
  });
  return { status: response.status, body: await response.json() };
}

// The stewards holding a deployment at the station, as the control room sees it.
async function stewardsAtStation() {
  const response = await fetch(`${baseUrl}/api/v1/activations?status=ACTIVE`, {
    headers: { Authorization: `Bearer ${operatorToken}` },
  });
  const [activation] = (await response.json()) as {
    deployments: { status: string; staff: string | null; fulfills: string }[];
  }[];
  return activation.deployments
    .filter((d) => d.fulfills === STATION && d.staff !== null)
    .map((d) => [d.staff, d.status]);
}

function reportEventsBy(steward: number) {
  return sql<{ id: string }[]>`
    SELECT id FROM incident_events
    WHERE type = 'POSITION_REPORTED' AND actor_id = ${stewards[steward].id}
      AND activation_id = ${String(activationId)}
  `;
}

test("a second steward cannot reserve a station that requires one", async () => {
  assert.equal((await report(0)).status, 202);
  const eventsBefore = (await reportEventsBy(1)).length;

  const refused = await report(1);
  assert.equal(refused.status, 409);
  assert.equal(refused.body.error.code, "E1008");
  // Nothing was stored or logged for the refused steward.
  assert.deepEqual(await stewardsAtStation(), [[stewards[0].id, "PENDING"]]);
  assert.equal((await reportEventsBy(1)).length, eventsBefore);
});

test("an arrived steward also fills the station", async () => {
  assert.equal((await report(0)).status, 202);
  assert.equal((await report(0, "ARRIVED")).status, 202);

  assert.equal((await report(1)).status, 409);
  assert.deepEqual(await stewardsAtStation(), [[stewards[0].id, "MANNED"]]);
});

test("the steward already on the way may repeat the reservation", async () => {
  assert.equal((await report(0)).status, 202);
  assert.equal((await report(0)).status, 202);
  assert.deepEqual(await stewardsAtStation(), [[stewards[0].id, "PENDING"]]);
});

test("a cancelled reservation frees the place", async () => {
  assert.equal((await report(0)).status, 202);
  assert.equal((await report(0, "CANCELLED")).status, 202);

  assert.equal((await report(1)).status, 202);
  assert.deepEqual(await stewardsAtStation(), [[stewards[1].id, "PENDING"]]);
});

test("checking out frees the place", async () => {
  for (const event of ["EN_ROUTE", "ARRIVED", "CHECKED_OUT"]) {
    assert.equal((await report(0, event)).status, 202);
  }

  assert.equal((await report(1)).status, 202);
  assert.deepEqual(
    (await stewardsAtStation()).find(([staff]) => staff === stewards[1].id),
    [stewards[1].id, "PENDING"],
  );
});

test("simultaneous reservations cannot overstaff the station", async () => {
  const results = await Promise.all([report(0), report(1)]);

  assert.deepEqual(results.map((r) => r.status).sort(), [202, 409]);
  assert.equal(results.find((r) => r.status === 409)?.body.error.code, "E1008");
  assert.equal((await stewardsAtStation()).length, 1);
});
