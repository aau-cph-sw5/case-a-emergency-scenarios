import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import pg from "pg";
import { app } from "../../../src/api/app.js";
import { getDatabase } from "../../../src/api/db/client.js";
import {
  seedNetwork,
  type NetworkSeed,
} from "../../../scripts/seeding/seed-network.js";
import { seedTestUsers } from "../../../scripts/seeding/seed-test-users.js";
import type { AdministrationLogEntry } from "../../../src/shared/types/v1/administration-log-entry.js";
import { closeOwnerDatabase, getOwnerDatabase } from "../helpers.js";

const owner = getOwnerDatabase();
let server: Server;
let baseUrl: string;
let adminToken: string;
let operatorToken: string;
let coveredId: number;
let usedId: number;

async function login(username: string) {
  const response = await fetch(`${baseUrl}/api/v1/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password: "operator123", client: "web" }),
  });
  assert.equal(response.status, 200);
  return ((await response.json()) as { token: string }).token;
}

function request(scenarioId: string) {
  return {
    scenarioId,
    name: "Created scenario",
    lineGroup: "M1_M2",
    version: "1.0",
    revision: "First revision",
    patterns: [
      {
        operationType: "PENDULUM",
        trackNumber: 1,
        did: "TEST-DID",
        color: "#724fa3",
        maximumTrains: 2,
        stops: ["CREATE-A", "CREATE-B"],
      },
    ],
    stationRequirements: [
      {
        station: "CREATE-B",
        placement: "Near stairs",
        minimumStaffing: 2,
        activeDuring: [
          { dayPattern: "MON-THU", startTime: "07:00", endTime: "09:00" },
          { dayPattern: "MON-THU", startTime: "14:00", endTime: "18:00" },
        ],
        actions: ["Stop escalator", "Inform passengers"],
      },
    ],
    coveredSegmentIds: [coveredId],
  };
}

async function post(body: unknown, token?: string) {
  return fetch(`${baseUrl}/api/v1/scenarios`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  });
}

before(async () => {
  const users = await seedTestUsers("create-");
  const admin = users.find((user) => user.username === "create-operator")!;
  const other = users.find((user) => user.username === "create-operator-m3m4")!;
  await owner`UPDATE users SET role = 'ADMIN' WHERE id = ${admin.id}`;
  const input: NetworkSeed = {
    stations: [
      { code: "CREATE-A", name: "A", x: 10, y: 10 },
      { code: "CREATE-B", name: "B", x: 20, y: 10 },
      { code: "CREATE-C", name: "C", x: 30, y: 10 },
    ],
    segments: [
      { trackNumber: 1, stationA: "CREATE-A", stationB: "CREATE-B" },
      { trackNumber: 2, stationA: "CREATE-A", stationB: "CREATE-B" },
      { trackNumber: 1, stationA: "CREATE-B", stationB: "CREATE-C" },
      { trackNumber: 2, stationA: "CREATE-B", stationB: "CREATE-C" },
    ],
    normalPatterns: [
      {
        line: "M1",
        routeCode: "CREATE-TEST",
        operationType: "ROUNDTRIP",
        trackNumber: 12,
        maximumTrains: 2,
        did: "TEST",
        color: "#008D40",
        stops: ["CREATE-A", "CREATE-B", "CREATE-C"],
      },
    ],
  };
  const client = new pg.Client({
    connectionString: process.env.OWNER_DATABASE_URL,
  });
  await client.connect();
  try {
    await seedNetwork(client, input);
  } finally {
    await client.end();
  }
  // Sequence values need only be ordered, not consecutive.
  await owner`UPDATE line_stops SET sequence = sequence * 10 WHERE operating_pattern_id = (SELECT id FROM operating_patterns WHERE normal_line = 'M1' AND route_code = 'CREATE-TEST')`;
  const tracks = await owner<{ id: number; trackNumber: number }[]>`
    SELECT id, track_number FROM track_segments WHERE station_a_id = (SELECT id FROM stations WHERE code = 'CREATE-A') ORDER BY track_number
  `;
  usedId = tracks.find((track) => track.trackNumber === 1)!.id;
  coveredId = tracks.find((track) => track.trackNumber === 2)!.id;
  server = await new Promise<Server>((resolve) => {
    const listening = app.listen(0, "127.0.0.1", () => resolve(listening));
  });
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  adminToken = await login(admin.username);
  operatorToken = await login(other.username);
});

after(async () => {
  if (server)
    await new Promise<void>((resolve) => server.close(() => resolve()));
  await owner`DELETE FROM scenarios WHERE scenario_id LIKE 'CREATE-TEST-%'`;
  await owner`DELETE FROM operating_patterns WHERE normal_line = 'M1' AND route_code = 'CREATE-TEST'`;
  await owner`DELETE FROM track_segments WHERE station_a_id IN (SELECT id FROM stations WHERE code LIKE 'CREATE-%') OR station_b_id IN (SELECT id FROM stations WHERE code LIKE 'CREATE-%')`;
  await owner`DELETE FROM stations WHERE code LIKE 'CREATE-%'`;
  await getDatabase().end();
  await closeOwnerDatabase();
});

test("scenario creation requires an authenticated admin", async () => {
  assert.equal((await post(request("CREATE-TEST-NOAUTH"))).status, 401);
  assert.equal(
    (await post(request("CREATE-TEST-OPERATOR"), operatorToken)).status,
    403,
  );
  assert.equal((await post({}, operatorToken)).status, 403);
});

test("an admin creates a scenario with ordered stops, staffing, tasks, and confirmed coverage", async () => {
  const response = await post(request("CREATE-TEST-VALID"), adminToken);
  assert.equal(response.status, 201);
  assert.deepEqual(await response.json(), { scenarioId: "CREATE-TEST-VALID" });
  const get = await fetch(`${baseUrl}/api/v1/scenarios/CREATE-TEST-VALID`, {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  assert.equal(get.status, 200);
  const scenario = await get.json();
  assert.equal(scenario.currentVersion, "1.0");
  assert.equal(scenario.versions[0].operatingPlan.patterns[0].color, "#724fa3");
  assert.deepEqual(
    scenario.versions[0].operatingPlan.patterns[0].route.map(
      (stop: { station: string }) => stop.station,
    ),
    ["CREATE-A", "CREATE-B"],
  );
  assert.equal(scenario.versions[0].stationRequirements[0].minimumStaffing, 2);
  assert.deepEqual(
    scenario.versions[0].stationRequirements[0].activeDuring.sort(
      (a: { startTime: string }, b: { startTime: string }) =>
        a.startTime.localeCompare(b.startTime),
    ),
    [
      { dayPattern: "MON-THU", startTime: "07:00", endTime: "09:00" },
      { dayPattern: "MON-THU", startTime: "14:00", endTime: "18:00" },
    ],
  );
  assert.deepEqual(
    scenario.versions[0].stationRequirements[0].actions.map(
      (action: { instruction: string }) => action.instruction,
    ),
    ["Stop escalator", "Inform passengers"],
  );
  assert.deepEqual(scenario.covers, [
    { trackNumber: 2, stationA: "CREATE-A", stationB: "CREATE-B" },
  ]);
  assert.equal(
    (await post(request("CREATE-TEST-VALID"), adminToken)).status,
    409,
  );
});

test("a route can pass through a station without stopping", async () => {
  const body = request("CREATE-TEST-SKIP");
  body.patterns[0].stops = ["CREATE-A", "CREATE-C"];
  body.coveredSegmentIds = [];
  assert.equal((await post(body, adminToken)).status, 201);
  const get = await fetch(`${baseUrl}/api/v1/scenarios/CREATE-TEST-SKIP`, {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  const scenario = await get.json();
  assert.deepEqual(
    scenario.versions[0].operatingPlan.patterns[0].route.map(
      (stop: { station: string }) => stop.station,
    ),
    ["CREATE-A", "CREATE-C"],
  );
  const blocked = request("CREATE-TEST-SKIP-BLOCKED");
  blocked.patterns[0].stops = ["CREATE-A", "CREATE-C"];
  blocked.coveredSegmentIds = [usedId];
  assert.equal((await post(blocked, adminToken)).status, 400);
});

test("creation notifies operators in the scenario's line group", async () => {
  const sent: { room: string; event: string }[] = [];
  const previous = app.locals.io;
  app.locals.io = {
    to: (room: string) => ({
      emit: (event: string) => sent.push({ room, event }),
    }),
  };
  try {
    const response = await post(request("CREATE-TEST-NOTIFY"), adminToken);
    assert.equal(response.status, 201);
    assert.deepEqual(sent, [
      { room: "OPERATOR:M1_M2", event: "scenarios-changed" },
    ]);
  } finally {
    app.locals.io = previous;
  }
});

test("a pattern must include a valid colour", async () => {
  const missing = request("CREATE-TEST-NO-COLOR");
  const invalid = request("CREATE-TEST-BAD-COLOR");
  invalid.patterns[0].color = "red";
  assert.equal(
    (
      await post(
        {
          ...missing,
          patterns: [{ ...missing.patterns[0], color: undefined }],
        },
        adminToken,
      )
    ).status,
    400,
  );
  assert.equal((await post(invalid, adminToken)).status, 400);
});

test("invalid network references and covered tracks used by a pattern are rejected", async () => {
  const invalid = request("CREATE-TEST-BAD-TRACK");
  invalid.coveredSegmentIds = [usedId];
  assert.equal((await post(invalid, adminToken)).status, 400);
  const equalTimes = request("CREATE-TEST-BAD-TIME");
  equalTimes.stationRequirements[0].activeDuring[0].endTime = "07:00";
  assert.equal((await post(equalTimes, adminToken)).status, 400);
  const unknown = request("CREATE-TEST-BAD-STATION");
  unknown.stationRequirements[0].station = "UNKNOWN";
  assert.equal((await post(unknown, adminToken)).status, 400);
  assert.equal(
    (
      await owner`SELECT 1 FROM scenarios WHERE scenario_id IN ('CREATE-TEST-BAD-TRACK', 'CREATE-TEST-BAD-STATION')`
    ).length,
    0,
  );
});

test("a database error rolls back the entire scenario", async () => {
  await owner`ALTER TABLE actions ADD CONSTRAINT create_test_fail CHECK (instruction <> 'CREATE-TEST-FAIL')`;
  try {
    const failing = request("CREATE-TEST-ROLLBACK");
    failing.stationRequirements[0].actions = ["CREATE-TEST-FAIL"];
    assert.equal((await post(failing, adminToken)).status, 500);
    assert.equal(
      (
        await owner`SELECT 1 FROM scenarios WHERE scenario_id = 'CREATE-TEST-ROLLBACK'`
      ).length,
      0,
    );
  } finally {
    await owner`ALTER TABLE actions DROP CONSTRAINT create_test_fail`;
  }
});

test("roundtrips require turnbacks at both ends or a complete ring", async () => {
  const addedStations: string[] = [];
  const addedSegments: number[] = [];
  let patternId: number | undefined;
  try {
    for (const code of ["NEL", "MOP", "EBR", "HOL"]) {
      const inserted = await owner<
        { id: number }[]
      >`INSERT INTO stations (code, name) VALUES (${code}, ${code}) ON CONFLICT (code) DO NOTHING RETURNING id`;
      if (inserted.length) addedStations.push(code);
    }
    for (const [a, b] of [
      ["NEL", "MOP"],
      ["MOP", "CREATE-A"],
      ["CREATE-A", "EBR"],
      ["EBR", "HOL"],
      ["HOL", "NEL"],
    ]) {
      for (const track of [1, 2]) {
        const inserted = await owner<{ id: number }[]>`
          INSERT INTO track_segments (track_number, station_a_id, station_b_id)
          SELECT ${track}, a.id, b.id FROM stations a, stations b WHERE a.code = ${a} AND b.code = ${b}
          ON CONFLICT DO NOTHING RETURNING id
        `;
        if (inserted[0]) addedSegments.push(inserted[0].id);
      }
    }
    const [pattern] = await owner<{ id: number }[]>`
      INSERT INTO operating_patterns (normal_line, operation_type, route_code, track_number, maximum_trains, did, color)
      VALUES ('M3', 'ROUNDTRIP', 'CREATE-TURNBACK', 12, 2, 'TEST', '#008D40') RETURNING id
    `;
    patternId = pattern.id;
    for (const [index, code] of [
      "NEL",
      "MOP",
      "CREATE-A",
      "EBR",
      "HOL",
      "NEL",
    ].entries()) {
      await owner`INSERT INTO line_stops (operating_pattern_id, station_id, sequence) SELECT ${pattern.id}, id, ${index + 1} FROM stations WHERE code = ${code}`;
    }
    const [tail] = await owner<{ id: number }[]>`
      SELECT t.id FROM track_segments t JOIN stations a ON a.id = t.station_a_id JOIN stations b ON b.id = t.station_b_id
      WHERE t.track_number = 1 AND ((a.code = 'NEL' AND b.code = 'MOP') OR (a.code = 'MOP' AND b.code = 'NEL')) LIMIT 1
    `;
    const body = {
      ...request("CREATE-TEST-TURNBACK"),
      lineGroup: "M3_M4",
      patterns: [
        {
          operationType: "ROUNDTRIP",
          trackNumber: 12,
          did: "D",
          color: "#724fa3",
          maximumTrains: 2,
          stops: ["MOP", "EBR"],
        },
      ],
      stationRequirements: [],
      coveredSegmentIds: [tail.id],
    };
    assert.equal((await post(body, adminToken)).status, 400);
    const uncovered = { ...body, coveredSegmentIds: [] };
    for (const stops of [
      ["MOP", "CREATE-A"],
      ["CREATE-A", "MOP"],
      ["CREATE-A", "EBR", "HOL", "EBR", "CREATE-A"],
    ]) {
      const invalid = {
        ...uncovered,
        patterns: [{ ...body.patterns[0], stops }],
      };
      assert.equal((await post(invalid, adminToken)).status, 400);
    }
    const noTurnbacks = {
      ...request("CREATE-TEST-TURNBACK-NONE"),
      patterns: [
        {
          ...request("CREATE-TEST-TURNBACK-NONE").patterns[0],
          operationType: "ROUNDTRIP",
          trackNumber: 12,
        },
      ],
      coveredSegmentIds: [],
    };
    assert.equal((await post(noTurnbacks, adminToken)).status, 400);
    assert.equal((await post(uncovered, adminToken)).status, 201);
    const ring = {
      ...uncovered,
      scenarioId: "CREATE-TEST-TURNBACK-RING",
      patterns: [
        {
          ...body.patterns[0],
          stops: ["CREATE-A", "EBR", "HOL", "NEL", "MOP", "CREATE-A"],
        },
      ],
    };
    assert.equal((await post(ring, adminToken)).status, 201);
    const response = await fetch(
      `${baseUrl}/api/v1/scenarios/CREATE-TEST-TURNBACK`,
      { headers: { Authorization: `Bearer ${operatorToken}` } },
    );
    assert.equal(response.status, 200);
    const scenario = await response.json();
    const adminResponse = await fetch(
      `${baseUrl}/api/v1/scenarios/CREATE-TEST-TURNBACK`,
      { headers: { Authorization: `Bearer ${adminToken}` } },
    );
    assert.equal(adminResponse.status, 200);
    const adminScenario = await adminResponse.json();
    assert.equal(adminScenario.scenarioId, "CREATE-TEST-TURNBACK");
    assert.equal(adminScenario.lineGroup, "M3_M4");
    const adminListResponse = await fetch(`${baseUrl}/api/v1/scenarios`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(adminListResponse.status, 200);
    const adminList = await adminListResponse.json();
    assert.ok(
      adminList.some(
        (item: { scenarioId: string }) =>
          item.scenarioId === "CREATE-TEST-TURNBACK",
      ),
    );
    assert.deepEqual(
      scenario.versions[0].operatingPlan.patterns[0].route.map(
        (stop: { station: string }) => stop.station,
      ),
      ["MOP", "EBR"],
    );
  } finally {
    await owner`DELETE FROM scenarios WHERE scenario_id LIKE 'CREATE-TEST-TURNBACK%'`;
    if (patternId)
      await owner`DELETE FROM operating_patterns WHERE id = ${patternId}`;
    for (const id of addedSegments)
      await owner`DELETE FROM track_segments WHERE id = ${id}`;
    for (const code of addedStations)
      await owner`DELETE FROM stations WHERE code = ${code}`;
  }
});

test("editing changes only permitted fields and deletion retains version history", async () => {
  const id = "CREATE-TEST-EDIT";
  assert.equal((await post(request(id), adminToken)).status, 201);
  const url = `${baseUrl}/api/v1/scenarios/${id}`;
  const headers = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${adminToken}`,
  };
  const changes = {
    expectedVersion: "1.0",
    name: "Renamed scenario",
    patterns: [
      { index: 0, did: "NEW-DID", maximumTrains: 3, color: "#008D40" },
    ],
    stationRequirements: [
      {
        station: "CREATE-B",
        placement: "At platform",
        minimumStaffing: 3,
        activeDuring: [
          { dayPattern: "tir–tor", startTime: "08:00", endTime: "10:00" },
        ],
        actions: ["Help passengers"],
      },
      {
        station: "CREATE-A",
        placement: "Entrance",
        minimumStaffing: 1,
        activeDuring: [],
        actions: [],
      },
    ],
  };
  async function edit(body: unknown, token = adminToken) {
    return fetch(`${url}/versions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(body),
    });
  }
  assert.equal((await edit(changes, operatorToken)).status, 403);
  assert.equal((await edit({ ...changes, name: " " })).status, 400);
  assert.equal((await edit({ ...changes, coveredSegmentIds: [] })).status, 400);
  assert.equal((await edit({ ...changes, patterns: [] })).status, 400);
  assert.equal(
    (
      await edit({
        ...changes,
        patterns: [{ ...changes.patterns[0], color: "green" }],
      })
    ).status,
    400,
  );
  assert.equal(
    (
      await edit({
        ...changes,
        stationRequirements: [
          ...changes.stationRequirements,
          {
            station: "OUTSIDE",
            placement: "",
            minimumStaffing: 1,
            activeDuring: [],
            actions: [],
          },
        ],
      })
    ).status,
    400,
  );
  assert.equal(
    (
      await edit({
        ...changes,
        stationRequirements: [
          changes.stationRequirements[0],
          changes.stationRequirements[0],
        ],
      })
    ).status,
    400,
  );
  assert.equal(
    (
      await edit({
        ...changes,
        stationRequirements: [
          {
            ...changes.stationRequirements[0],
            activeDuring: [
              { dayPattern: "man–fre", startTime: "08:00", endTime: "08:00" },
            ],
          },
        ],
      })
    ).status,
    400,
  );
  assert.equal((await edit(changes)).status, 201);
  assert.equal((await edit(changes)).status, 409);
  const listUrl = `${baseUrl}/api/v1/scenarios`;
  const editedList = await (await fetch(listUrl, { headers })).json();
  const editedSummary = editedList.find(
    (item: { scenarioId: string }) => item.scenarioId === id,
  );
  assert.equal(editedSummary.lineGroup, "M1_M2");
  assert.equal(editedSummary.currentVersion, "2");
  const response = await fetch(url, { headers });
  const scenario = await response.json();
  assert.equal(scenario.currentVersion, "2");
  assert.equal(scenario.name, "Renamed scenario");
  assert.deepEqual(scenario.covers, [
    { trackNumber: 2, stationA: "CREATE-A", stationB: "CREATE-B" },
  ]);
  const version = scenario.versions[0];
  assert.equal(version.operatingPlan.patterns[0].did, "NEW-DID");
  assert.equal(version.operatingPlan.patterns[0].maximumTrains, 3);
  assert.equal(version.operatingPlan.patterns[0].color, "#008D40");
  assert.deepEqual(
    version.operatingPlan.patterns[0].route.map(
      (stop: { station: string }) => stop.station,
    ),
    ["CREATE-A", "CREATE-B"],
  );
  assert.equal(version.stationRequirements[0].minimumStaffing, 3);
  assert.equal(version.stationRequirements[0].placement, "At platform");
  assert.deepEqual(version.stationRequirements[0].activeDuring, [
    { dayPattern: "tir–tor", startTime: "08:00", endTime: "10:00" },
  ]);
  assert.equal(version.stationRequirements[1].station, "CREATE-A");
  assert.equal(
    version.stationRequirements[0].actions[0].instruction,
    "Help passengers",
  );
  const versions = await owner<
    { version: string; did: string; color: string }[]
  >`SELECT v.version, p.did, p.color FROM scenario_versions v JOIN operating_patterns p ON p.scenario_version_id = v.id WHERE v.scenario_id = ${id} ORDER BY v.id`;
  assert.deepEqual(
    [...versions],
    [
      { version: "1.0", did: "TEST-DID", color: "#724fa3" },
      { version: "2", did: "NEW-DID", color: "#008D40" },
    ],
  );
  const oldStaffing = await owner<{ count: number; windows: number }[]>`
    SELECT r.minimum_staffing AS count, (SELECT COUNT(*)::int FROM staffing_windows w WHERE w.station_requirement_id = r.id) AS windows
    FROM station_requirements r JOIN scenario_versions v ON v.id = r.scenario_version_id
    WHERE v.scenario_id = ${id} AND v.version = '1.0'
  `;
  assert.deepEqual([...oldStaffing], [{ count: 2, windows: 2 }]);
  assert.equal(
    (
      await edit({
        ...changes,
        expectedVersion: "2",
        stationRequirements: [changes.stationRequirements[1]],
      })
    ).status,
    201,
  );
  assert.equal(
    (
      await fetch(url, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${operatorToken}` },
      })
    ).status,
    403,
  );
  const [activation] = await owner<{ id: number }[]>`
    INSERT INTO incident_activations (scenario_id, scenario_version_id, line_group, activated_by, activated_at)
    SELECT s.scenario_id, s.current_version_id, s.line_group, (SELECT id FROM users WHERE username = 'create-operator'), clock_timestamp() FROM scenarios s WHERE s.scenario_id = ${id} RETURNING id
  `;
  assert.equal((await fetch(url, { method: "DELETE", headers })).status, 409);
  await owner`DELETE FROM incident_activations WHERE id = ${activation.id}`;
  assert.equal((await fetch(url, { method: "DELETE", headers })).status, 200);
  assert.equal((await fetch(url, { headers })).status, 404);
  assert.equal((await edit(changes)).status, 404);
  const [stored] = await owner<
    { deleted: boolean; count: number }[]
  >`SELECT s.deleted_at IS NOT NULL AS deleted, (SELECT count(*)::int FROM scenario_versions WHERE scenario_id = ${id}) AS count FROM scenarios s WHERE s.scenario_id = ${id}`;
  assert.equal(stored.deleted, true);
  assert.equal(stored.count, 3);
  const deletedUrl = `${baseUrl}/api/v1/deleted-scenarios`;
  const restoreUrl = `${url}/restore`;
  assert.equal((await fetch(deletedUrl)).status, 401);
  assert.equal(
    (
      await fetch(deletedUrl, {
        headers: { Authorization: `Bearer ${operatorToken}` },
      })
    ).status,
    403,
  );
  assert.equal(
    (
      await fetch(restoreUrl, {
        method: "POST",
        headers: { Authorization: `Bearer ${operatorToken}` },
      })
    ).status,
    403,
  );
  const deletedList = await (await fetch(deletedUrl, { headers })).json();
  assert.ok(
    deletedList.some((item: { scenarioId: string }) => item.scenarioId === id),
  );
  const normalList = await (
    await fetch(`${baseUrl}/api/v1/scenarios`, { headers })
  ).json();
  assert.ok(
    !normalList.some((item: { scenarioId: string }) => item.scenarioId === id),
  );
  const notifications: { room: string; event: string }[] = [];
  const previousIo = app.locals.io;
  app.locals.io = {
    to: (room: string) => ({
      emit: (event: string) => notifications.push({ room, event }),
    }),
  };
  try {
    assert.equal(
      (await fetch(restoreUrl, { method: "POST", headers })).status,
      200,
    );
    assert.deepEqual(notifications, [
      { room: "OPERATOR:M1_M2", event: "scenarios-changed" },
    ]);
  } finally {
    app.locals.io = previousIo;
  }
  assert.equal(
    (await fetch(restoreUrl, { method: "POST", headers })).status,
    404,
  );
  const restored = await (await fetch(url, { headers })).json();
  assert.equal(restored.currentVersion, "3");
  assert.equal(restored.name, "Renamed scenario");
  assert.deepEqual(restored.covers, scenario.covers);
  const afterRestore = await owner<
    { count: number }[]
  >`SELECT count(*)::int AS count FROM scenario_versions WHERE scenario_id = ${id}`;
  assert.equal(afterRestore[0].count, 3);
  const deletedAfter = await (await fetch(deletedUrl, { headers })).json();
  assert.ok(
    !deletedAfter.some(
      (item: { scenarioId: string }) => item.scenarioId === id,
    ),
  );
  const historyUrl = `${url}/versions`;
  assert.equal(
    (
      await fetch(historyUrl, {
        headers: { Authorization: `Bearer ${operatorToken}` },
      })
    ).status,
    403,
  );
  const history = await (await fetch(historyUrl, { headers })).json();
  assert.equal(history.length, 3);
  assert.equal(history[0].version, "3");
  assert.equal(history[0].isCurrent, true);
  const first = history.find(
    (item: { version: string }) => item.version === "1.0",
  );
  const preview = await (
    await fetch(`${historyUrl}/${first.id}`, { headers })
  ).json();
  assert.equal(preview.versions[0].operatingPlan.patterns[0].did, "TEST-DID");
  assert.equal(preview.versions[0].stationRequirements[0].minimumStaffing, 2);
  assert.equal(
    (
      await edit({
        ...changes,
        expectedVersion: "3",
        sourceVersionId: first.id,
        patterns: [{ ...changes.patterns[0], did: "FROM-OLD" }],
      })
    ).status,
    201,
  );
  const editedFromOld = await (await fetch(url, { headers })).json();
  assert.equal(editedFromOld.currentVersion, "4");
  assert.equal(
    editedFromOld.versions[0].operatingPlan.patterns[0].did,
    "FROM-OLD",
  );
  const versionSelect = `${historyUrl}/${first.id}/select`;
  const selectVersion = (token: string, expectedVersion: string) =>
    fetch(versionSelect, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ expectedVersion }),
    });
  assert.equal((await selectVersion(operatorToken, "4")).status, 403);
  assert.equal((await selectVersion(adminToken, "3")).status, 409);
  const [liveActivation] = await owner<{ id: number }[]>`
    INSERT INTO incident_activations (scenario_id, scenario_version_id, line_group, activated_by, activated_at)
    SELECT s.scenario_id, s.current_version_id, s.line_group, (SELECT id FROM users WHERE username = 'create-operator'), clock_timestamp()
    FROM scenarios s WHERE s.scenario_id = ${id} RETURNING id
  `;
  const selectedVersion = await selectVersion(adminToken, "4");
  assert.equal(selectedVersion.status, 200);
  assert.equal((await selectedVersion.json()).version, "1.0");
  const selectedDetails = await (await fetch(url, { headers })).json();
  assert.equal(selectedDetails.currentVersion, "1.0");
  assert.equal(selectedDetails.name, "Renamed scenario");
  assert.deepEqual(selectedDetails.covers, scenario.covers);
  assert.equal(
    selectedDetails.versions[0].operatingPlan.patterns[0].did,
    "TEST-DID",
  );
  assert.equal(
    selectedDetails.versions[0].stationRequirements[0].minimumStaffing,
    2,
  );
  const activeVersion = await (
    await fetch(`${url}?activationId=${liveActivation.id}`, { headers })
  ).json();
  assert.equal(activeVersion.currentVersion, "4");
  assert.equal(
    activeVersion.versions[0].operatingPlan.patterns[0].did,
    "FROM-OLD",
  );
  await owner`DELETE FROM incident_activations WHERE id = ${liveActivation.id}`;
  const selectedHistory = await (await fetch(historyUrl, { headers })).json();
  assert.equal(selectedHistory.length, 4);
  assert.equal(
    selectedHistory.find((item: { isCurrent: boolean }) => item.isCurrent)
      .version,
    "1.0",
  );
  const second = history.find(
    (item: { version: string }) => item.version === "2",
  );
  await owner`UPDATE operating_patterns SET track_number = 2 WHERE scenario_version_id = ${second.id}`;
  assert.equal(
    (
      await fetch(`${historyUrl}/${second.id}/select`, {
        method: "POST",
        headers,
        body: JSON.stringify({ expectedVersion: "1.0" }),
      })
    ).status,
    409,
  );
  assert.equal(
    (
      await edit({
        ...changes,
        expectedVersion: "1.0",
        sourceVersionId: second.id,
      })
    ).status,
    400,
  );
});

test("deleted scenarios are hidden from operators and can be restored by admins", async () => {
  const id = "CREATE-TEST-DELETE";
  assert.equal((await post(request(id), adminToken)).status, 201);
  const url = `${baseUrl}/api/v1/scenarios/${id}`;
  const auth = (token: string) => ({ Authorization: `Bearer ${token}` });
  const adminHeaders = auth(adminToken);
  const remove = (headers: { Authorization: string }) =>
    fetch(url, { method: "DELETE", headers });
  const restore = (headers: { Authorization: string }) =>
    fetch(`${url}/restore`, { method: "POST", headers });
  assert.equal((await remove(auth(operatorToken))).status, 403);
  assert.equal((await remove(adminHeaders)).status, 200);
  assert.equal((await remove(adminHeaders)).status, 404);
  assert.equal(
    (await fetch(url, { headers: auth(operatorToken) })).status,
    404,
  );
  const deleted = await (
    await fetch(`${baseUrl}/api/v1/deleted-scenarios`, {
      headers: adminHeaders,
    })
  ).json();
  assert.ok(
    deleted.some((item: { scenarioId: string }) => item.scenarioId === id),
  );
  assert.equal((await restore(auth(operatorToken))).status, 403);
  assert.equal((await restore(adminHeaders)).status, 200);
  assert.equal((await restore(adminHeaders)).status, 404);
  assert.equal((await fetch(url, { headers: adminHeaders })).status, 200);

  const response = await fetch(`${baseUrl}/api/v1/admin/logs?limit=3`, {
    headers: adminHeaders,
  });
  assert.equal(response.status, 200);
  const logs = (await response.json()) as AdministrationLogEntry[];
  assert.deepEqual(
    logs.map(({ action, actorUsername, targetId }) => [
      action,
      actorUsername,
      targetId,
    ]),
    [
      ["SCENARIO_RESTORED", "create-operator", id],
      ["SCENARIO_DELETED", "create-operator", id],
      ["SCENARIO_CREATED", "create-operator", id],
    ],
  );
});

test("scenario edits create a new version and reject stale writes", async () => {
  const id = "CREATE-TEST-UPDATE";
  assert.equal((await post(request(id), adminToken)).status, 201);
  const url = `${baseUrl}/api/v1/scenarios/${id}/versions`;
  const update = {
    expectedVersion: "1.0",
    name: "Updated",
    patterns: [
      { index: 0, did: "UPDATED", maximumTrains: 3, color: "#008D40" },
    ],
    stationRequirements: [],
  };
  async function save(token: string) {
    return fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(update),
    });
  }
  assert.equal((await save(operatorToken)).status, 403);
  const response = await save(adminToken);
  assert.equal(response.status, 201);
  assert.equal((await response.json()).version, "2");
  assert.equal((await save(adminToken)).status, 409);
  const current = await (
    await fetch(`${baseUrl}/api/v1/scenarios/${id}`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    })
  ).json();
  assert.equal(current.name, "Updated");
  assert.equal(current.currentVersion, "2");
  assert.equal(current.versions[0].operatingPlan.patterns[0].did, "UPDATED");
  const logs = await fetch(`${baseUrl}/api/v1/admin/logs?limit=2`, {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  assert.equal(logs.status, 200);
  const entries = (await logs.json()) as AdministrationLogEntry[];
  assert.deepEqual(
    entries.map(({ action, actorUsername, targetId }) => ({
      action,
      actorUsername,
      targetId,
    })),
    [
      {
        action: "SCENARIO_UPDATED",
        actorUsername: "create-operator",
        targetId: id,
      },
      {
        action: "SCENARIO_CREATED",
        actorUsername: "create-operator",
        targetId: id,
      },
    ],
  );
});
test("edits a decimal version using whole numbers and keeps incrementing after switching back", async () => {
  const id = "CREATE-TEST-DECIMAL";
  assert.equal(
    (await post({ ...request(id), version: "1.1" }, adminToken)).status,
    201,
  );
  const url = `${baseUrl}/api/v1/scenarios/${id}`;
  const headers = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${adminToken}`,
  };
  const changes = {
    name: "Updated",
    patterns: [{ index: 0, did: "D", color: "#008D40", maximumTrains: 2 }],
    stationRequirements: [
      {
        station: "CREATE-B",
        placement: "Near stairs",
        minimumStaffing: 2,
        activeDuring: [],
        actions: [],
      },
    ],
  };
  const save = (expectedVersion: string) =>
    fetch(`${url}/versions`, {
      method: "POST",
      headers,
      body: JSON.stringify({ ...changes, expectedVersion }),
    });
  const firstEdit = await save("1.1");
  assert.equal(firstEdit.status, 201);
  assert.deepEqual(await firstEdit.json(), { scenarioId: id, version: "2" });
  const versions = await (await fetch(`${url}/versions`, { headers })).json();
  const original = versions.find(
    (item: { version: string }) => item.version === "1.1",
  );
  assert.ok(original);
  const select = await fetch(`${url}/versions/${original.id}/select`, {
    method: "POST",
    headers,
    body: JSON.stringify({ expectedVersion: "2" }),
  });
  assert.equal(select.status, 200);
  const secondEdit = await save("1.1");
  assert.equal(secondEdit.status, 201);
  const logs = await fetch(`${baseUrl}/api/v1/admin/logs?limit=4`, { headers });
  assert.equal(logs.status, 200);
  const entries = (await logs.json()) as AdministrationLogEntry[];
  assert.deepEqual(
    entries.map(({ action, targetId }) => [action, targetId]),
    [
      ["SCENARIO_UPDATED", id],
      ["SCENARIO_UPDATED", id],
      ["SCENARIO_UPDATED", id],
      ["SCENARIO_CREATED", id],
    ],
  );
  assert.deepEqual(await secondEdit.json(), { scenarioId: id, version: "3" });
  const updated = await (await fetch(url, { headers })).json();
  assert.equal(updated.currentVersion, "3");
  const after = await (await fetch(`${url}/versions`, { headers })).json();
  assert.deepEqual(
    after.map((item: { version: string }) => item.version),
    ["3", "2", "1.1"],
  );
});
