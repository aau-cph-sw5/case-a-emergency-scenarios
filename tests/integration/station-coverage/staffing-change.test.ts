import "dotenv/config";
import test, { after, before, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { getDatabase } from "../../../src/api/db/client.js";
import { seedTestUsers } from "../../../scripts/seeding/seed-test-users.js";
import {
  closeOwnerDatabase,
  getOwnerDatabase,
  seedTestScenarios,
  seededUser,
} from "../helpers.js";
import {
  api,
  assertError,
  login,
  nextEvent,
  startTestServer,
  type TestServerHandle,
} from "../http-socket-helpers.js";

// The operator sets how many stewards a station requires (#541). Station B in
// DEMO-001 requires one.
const STATION = "Station B";

const sql = getDatabase();
// The application may not delete position reports, so cleanup runs as the owner.
const owner = getOwnerDatabase();
let server: TestServerHandle;
let operatorToken: string;
let operatorId: number;
let otherGroupOperatorToken: string;
let activationId: number;
const stewards: { id: string; token: string }[] = [];

before(async () => {
  // Two sets of users, so two stewards in the same line group.
  const first = await seedTestUsers("staffing-a-");
  const second = await seedTestUsers("staffing-b-");
  await seedTestScenarios();
  server = await startTestServer();

  for (const users of [first, second]) {
    const steward = seededUser(users, "STEWARD", "M1_M2");
    stewards.push({
      id: String(steward.id),
      token: await login(
        server.baseUrl,
        steward.username,
        "steward123",
        "mobile",
      ),
    });
  }
  const operator = seededUser(first, "OPERATOR", "M1_M2");
  operatorId = operator.id;
  operatorToken = await login(
    server.baseUrl,
    operator.username,
    "operator123",
    "web",
  );
  otherGroupOperatorToken = await login(
    server.baseUrl,
    seededUser(first, "OPERATOR", "M3_M4").username,
    "operator123",
    "web",
  );
  const activated = await api(
    server.baseUrl,
    "/api/v1/scenarios/DEMO-001/activate",
    operatorToken,
    "POST",
  );
  assert.equal(activated.status, 201);
  ({ activationId } = (await activated.json()) as { activationId: number });
});

// Every test starts with the station free and requiring one steward again.
beforeEach(async () => {
  await owner`DELETE FROM position_reports WHERE activation_id = ${activationId}`;
  assert.equal((await setStaffing(1)).status, 200);
});

after(async () => {
  await owner`DELETE FROM position_reports WHERE activation_id = ${activationId}`;
  await server.close();
  await sql.end();
  await closeOwnerDatabase();
});

function setStaffing(
  required: unknown,
  token = operatorToken,
  station = STATION,
  id: number | string = activationId,
) {
  return fetch(
    `${server.baseUrl}/api/v1/activations/${id}/staffing/${encodeURIComponent(station)}`,
    {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ required }),
    },
  );
}

async function reserve(steward: number) {
  const response = await api(
    server.baseUrl,
    "/api/v1/position-reports",
    stewards[steward].token,
    "POST",
    {
      activationId,
      staff: "",
      station: STATION,
      reportedAt: "2026-12-04T08:00:00Z",
      event: "EN_ROUTE",
    },
  );
  return response.status;
}

// The station's required staffing and its stewards, as the control room sees it.
async function station(token = operatorToken) {
  const response = await api(server.baseUrl, "/api/v1/scenario-state", token);
  const state = (await response.json()) as {
    staffing: { station: string; required: number }[];
    deployments: { staff: string | null; fulfills: string }[];
  };
  return {
    required: state.staffing.find((s) => s.station === STATION)?.required,
    stewards: state.deployments.filter(
      (d) => d.fulfills === STATION && d.staff !== null,
    ).length,
  };
}

function staffingEvents() {
  return sql<
    {
      actorId: string;
      actorRole: string;
      payload: { stationId: string; previous: number; required: number };
      serverTime: Date;
    }[]
  >`
    SELECT actor_id, actor_role, payload, server_time FROM incident_events
    WHERE type = 'STAFFING_CHANGED' AND activation_id = ${String(activationId)}
    ORDER BY sequence
  `;
}

test("raising the required staffing lets another steward reserve", async () => {
  assert.equal(await reserve(0), 202);
  assert.equal(await reserve(1), 409);

  const response = await setStaffing(2);
  assert.equal(response.status, 200);
  const body = (await response.json()) as {
    staffing: { station: string; required: number }[];
  };
  assert.equal(body.staffing.find((s) => s.station === STATION)?.required, 2);

  assert.equal(await reserve(1), 202);
  assert.deepEqual(await station(), { required: 2, stewards: 2 });
  // The steward app reads the same number.
  assert.deepEqual(await station(stewards[0].token), {
    required: 2,
    stewards: 2,
  });
});

test("lowering it keeps the stewards already there and refuses new ones", async () => {
  assert.equal((await setStaffing(2)).status, 200);
  assert.equal(await reserve(0), 202);
  assert.equal(await reserve(1), 202);

  assert.equal((await setStaffing(0)).status, 200);
  // Both stewards keep their place; they are now above what is required.
  assert.deepEqual(await station(), { required: 0, stewards: 2 });

  await owner`DELETE FROM position_reports WHERE activation_id = ${activationId}
    AND staff = ${stewards[1].id}`;
  assert.equal(await reserve(1), 409);
});

test("each change is logged with the operator and the time", async () => {
  const before = (await staffingEvents()).length;
  const start = Date.now();
  assert.equal((await setStaffing(3)).status, 200);

  const events = await staffingEvents();
  assert.equal(events.length, before + 1);
  const logged = events.at(-1)!;
  assert.equal(logged.actorId, String(operatorId));
  assert.equal(logged.actorRole, "OPERATOR");
  assert.deepEqual(logged.payload, {
    stationId: STATION,
    previous: 1,
    required: 3,
  });
  assert.ok(logged.serverTime.getTime() >= start - 1000);
});

test("setting the number the station already has logs nothing", async () => {
  const before = (await staffingEvents()).length;
  assert.equal((await setStaffing(1)).status, 200);
  assert.equal((await staffingEvents()).length, before);
});

test("both apps are told about a change", async () => {
  const operatorSocket = await server.openSocket(operatorToken);
  const stewardSocket = await server.openSocket(stewards[0].token);
  const told = Promise.all([
    nextEvent(operatorSocket, "activations-changed"),
    nextEvent(stewardSocket, "activations-changed"),
  ]);
  assert.equal((await setStaffing(2)).status, 200);
  await told;
});

test("only an operator may change the staffing", async () => {
  await assertError(await setStaffing(2, stewards[0].token), 403, "E0002");
  assert.equal((await station()).required, 1);
});

test("the body must be a whole number from 0 to 99", async () => {
  for (const required of [-1, 100, 1.5, "2", null]) {
    await assertError(await setStaffing(required), 400, "E0006");
  }
  assert.equal((await station()).required, 1);
});

test("another line group's activation is not found", async () => {
  await assertError(
    await setStaffing(2, otherGroupOperatorToken),
    404,
    "E0004",
  );
  await assertError(
    await setStaffing(2, operatorToken, STATION, "abc"),
    404,
    "E0004",
  );
});

test("a station outside the scenario is refused", async () => {
  await assertError(
    await setStaffing(2, operatorToken, "Not A Station"),
    409,
    "E1004",
  );
});

// Last, since it stands the activation down.
test("a stood-down activation cannot be changed", async () => {
  const stood = await api(
    server.baseUrl,
    `/api/v1/activations/${activationId}/stand-down`,
    operatorToken,
    "POST",
  );
  assert.equal(stood.status, 200);
  await assertError(await setStaffing(2), 409, "E1003");
});
