import test, { after } from "node:test";
import assert from "node:assert/strict";
import pg from "pg";
import {
  seedNetwork,
  type NetworkSeed,
} from "../../../scripts/seeding/seed-network.js";
import { getNetwork } from "../../../src/api/repositories/network-repository.js";
import { getDatabase } from "../../../src/api/db/client.js";
import { validate } from "../../../src/api/validation/contract-validator.js";

after(() => getDatabase().end());

test("network seeding is repeatable and keeps station and segment identities", async () => {
  const data: NetworkSeed = {
    stations: [
      { code: "NETWORK-TEST-A", name: "Test A", x: 10, y: 20 },
      { code: "NETWORK-TEST-B", name: "Test B", x: 30, y: 40 },
    ],
    segments: [
      {
        trackNumber: 1,
        stationA: "NETWORK-TEST-A",
        stationB: "NETWORK-TEST-B",
      },
      {
        trackNumber: 2,
        stationA: "NETWORK-TEST-A",
        stationB: "NETWORK-TEST-B",
      },
    ],
    normalPatterns: [
      {
        line: "M1",
        routeCode: "NETWORK-TEST",
        operationType: "ROUNDTRIP",
        trackNumber: 12,
        maximumTrains: 2,
        did: "TEST",
        color: "#008D40",
        stops: ["NETWORK-TEST-A", "NETWORK-TEST-B"],
      },
    ],
  };
  const client = new pg.Client({
    connectionString: process.env.OWNER_DATABASE_URL,
  });
  await client.connect();
  try {
    await seedNetwork(client, data);
    const before = await client.query(
      "SELECT id, station_a_id, station_b_id FROM track_segments WHERE station_a_id = (SELECT id FROM stations WHERE code = $1) ORDER BY track_number",
      ["NETWORK-TEST-A"],
    );
    data.stations[0].x = 15;
    data.normalPatterns[0].color = "#123ABC";
    data.segments[0] = {
      ...data.segments[0],
      stationA: "NETWORK-TEST-B",
      stationB: "NETWORK-TEST-A",
    };
    await seedNetwork(client, data);
    const after = await client.query(
      "SELECT id, station_a_id, station_b_id FROM track_segments WHERE station_a_id = (SELECT id FROM stations WHERE code = $1) ORDER BY track_number",
      ["NETWORK-TEST-A"],
    );
    assert.deepEqual(after.rows, before.rows);
    const patternColor = await client.query(
      "SELECT color FROM operating_patterns WHERE normal_line = $1 AND route_code = $2",
      ["M1", "NETWORK-TEST"],
    );
    assert.equal(patternColor.rows[0].color, "#123ABC");
    const loaded = await client.query(
      `SELECT p.x, (SELECT count(*)::int FROM operating_patterns WHERE normal_line = 'M1' AND route_code = 'NETWORK-TEST') AS patterns, (SELECT count(*)::int FROM line_stops ls JOIN operating_patterns op ON op.id = ls.operating_pattern_id WHERE op.normal_line = 'M1' AND op.route_code = 'NETWORK-TEST') AS stops FROM station_map_positions p JOIN stations s ON s.id = p.station_id WHERE s.code = $1`,
      ["NETWORK-TEST-A"],
    );
    assert.deepEqual(loaded.rows[0], { x: 15, patterns: 1, stops: 2 });
    // An ambiguous existing pattern aborts the whole seed, including the
    // station-position update that ran before the duplicate was detected.
    await client.query(
      `INSERT INTO operating_patterns (normal_line, route_code, operation_type, track_number, maximum_trains, did, color)
       VALUES ('M1', 'NETWORK-TEST', 'ROUNDTRIP', 12, 1, 'DUPLICATE', '#007D55')`,
    );
    data.stations[0].x = 99;
    await assert.rejects(
      seedNetwork(client, data),
      /multiple existing patterns/,
    );
    const position = await client.query(
      "SELECT p.x FROM station_map_positions p JOIN stations s ON s.id = p.station_id WHERE s.code = $1",
      ["NETWORK-TEST-A"],
    );
    assert.equal(position.rows[0].x, 15);
    await client.query(
      "DELETE FROM operating_patterns WHERE normal_line = 'M1' AND route_code = 'NETWORK-TEST' AND did = 'DUPLICATE'",
    );
    const response = await getNetwork();
    assert.equal(
      response.normalPatterns.find(
        (pattern) => pattern.routeCode === "NETWORK-TEST",
      )?.color,
      "#123ABC",
    );
    assert.deepEqual(validate(response, "network.schema.json"), []);
    assert.deepEqual(
      response.normalPatterns.find(
        (pattern) => pattern.routeCode === "NETWORK-TEST",
      )?.stops,
      ["NETWORK-TEST-A", "NETWORK-TEST-B"],
    );
    assert.equal(
      response.stations.find((station) => station.code === "NETWORK-TEST-A")?.x,
      15,
    );
    assert.equal(
      response.segments.filter(
        (segment) => segment.stationA === "NETWORK-TEST-A",
      ).length,
      2,
    );
  } finally {
    await client.query(
      "DELETE FROM operating_patterns WHERE normal_line = 'M1' AND route_code = 'NETWORK-TEST'",
    );
    await client.query(
      "DELETE FROM track_segments WHERE station_a_id IN (SELECT id FROM stations WHERE code LIKE 'NETWORK-TEST-%') OR station_b_id IN (SELECT id FROM stations WHERE code LIKE 'NETWORK-TEST-%')",
    );
    await client.query("DELETE FROM stations WHERE code LIKE 'NETWORK-TEST-%'");
    await client.end();
  }
});

test("network seeding stores each crossover once, counted from the stored station order", async () => {
  const data: NetworkSeed = {
    stations: [
      { code: "CROSS-TEST-A", name: "Cross A", x: 10, y: 20 },
      { code: "CROSS-TEST-B", name: "Cross B", x: 30, y: 40 },
    ],
    segments: [
      { trackNumber: 1, stationA: "CROSS-TEST-A", stationB: "CROSS-TEST-B" },
      // Stored the other way round, so its position must be flipped.
      { trackNumber: 2, stationA: "CROSS-TEST-B", stationB: "CROSS-TEST-A" },
    ],
    normalPatterns: [],
    crossovers: [
      { stationA: "CROSS-TEST-A", stationB: "CROSS-TEST-B", position: 0.3 },
    ],
  };
  const client = new pg.Client({
    connectionString: process.env.OWNER_DATABASE_URL,
  });
  await client.connect();
  try {
    await seedNetwork(client, data);
    await seedNetwork(client, data);
    const stored = await client.query(
      `SELECT c.from_position::float AS "fromPosition",
              c.to_position::float AS "toPosition",
              f.track_number AS "fromTrack", t.track_number AS "toTrack"
       FROM crossovers c
       JOIN track_segments f ON f.id = c.from_track_segment_id
       JOIN track_segments t ON t.id = c.to_track_segment_id
       WHERE f.station_a_id IN (SELECT id FROM stations WHERE code LIKE 'CROSS-TEST-%')`,
    );
    assert.deepEqual(stored.rows, [
      { fromPosition: 0.3, toPosition: 0.7, fromTrack: 1, toTrack: 2 },
    ]);
    const response = await getNetwork();
    assert.deepEqual(validate(response, "network.schema.json"), []);
    const segment = response.segments.find(
      (item) => item.trackNumber === 1 && item.stationA === "CROSS-TEST-A",
    );
    const crossover = response.crossovers?.find(
      (item) => item.fromSegmentId === segment?.id,
    );
    assert.equal(crossover?.fromPosition, 0.3);
    assert.equal(crossover?.x, null);

    // A new position moves the crossover and drops its old drawn place.
    await client.query(
      "INSERT INTO crossover_map_positions (crossover_id, x, y) VALUES ($1, 1, 2)",
      [crossover?.id],
    );
    await seedNetwork(client, {
      ...data,
      crossovers: [
        { stationA: "CROSS-TEST-B", stationB: "CROSS-TEST-A", position: 0.4 },
      ],
    });
    const moved = await client.query(
      `SELECT c.id, c.from_position::float AS "fromPosition",
              c.to_position::float AS "toPosition", p.x
       FROM crossovers c
       JOIN track_segments f ON f.id = c.from_track_segment_id
       LEFT JOIN crossover_map_positions p ON p.crossover_id = c.id
       WHERE f.station_a_id IN (SELECT id FROM stations WHERE code LIKE 'CROSS-TEST-%')`,
    );
    assert.deepEqual(moved.rows, [
      { id: crossover?.id, fromPosition: 0.6, toPosition: 0.4, x: null },
    ]);

    // An earlier seed's row on the stretch, already at the new position, is folded in.
    await client.query(
      `INSERT INTO crossovers (from_track_segment_id, from_position, to_track_segment_id, to_position)
       SELECT from_track_segment_id, 0.3, to_track_segment_id, 0.7 FROM crossovers WHERE id = $1`,
      [crossover?.id],
    );
    await seedNetwork(client, data);
    const folded = await client.query(
      `SELECT c.id, c.from_position::float AS "fromPosition"
       FROM crossovers c
       JOIN track_segments f ON f.id = c.from_track_segment_id
       WHERE f.station_a_id IN (SELECT id FROM stations WHERE code LIKE 'CROSS-TEST-%')`,
    );
    assert.deepEqual(folded.rows, [{ id: crossover?.id, fromPosition: 0.3 }]);
  } finally {
    await client.query(
      "DELETE FROM crossovers WHERE from_track_segment_id IN (SELECT id FROM track_segments WHERE station_a_id IN (SELECT id FROM stations WHERE code LIKE 'CROSS-TEST-%'))",
    );
    await client.query(
      "DELETE FROM track_segments WHERE station_a_id IN (SELECT id FROM stations WHERE code LIKE 'CROSS-TEST-%') OR station_b_id IN (SELECT id FROM stations WHERE code LIKE 'CROSS-TEST-%')",
    );
    await client.query("DELETE FROM stations WHERE code LIKE 'CROSS-TEST-%'");
    await client.end();
  }
});
