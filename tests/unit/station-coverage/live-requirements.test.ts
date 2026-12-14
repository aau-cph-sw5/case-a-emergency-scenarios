import test from "node:test";
import assert from "node:assert/strict";
import {
  getStationState,
  liveRequirements,
} from "../../../src/shared/scenario/stationState.ts";

// What each station requires while the scenario is active (#541).
const planned = [
  { station: "Station A", placement: "Platform", minimumStaffing: 1 },
  { station: "Station B", placement: "Platform", minimumStaffing: 1 },
  { station: "Station B", placement: "Entrance", minimumStaffing: 1 },
];

test("the operator's number replaces the scenario's", () => {
  const rows = liveRequirements(planned, {
    deployments: [],
    staffing: [
      { station: "Station A", required: 3 },
      { station: "Station B", required: 0 },
    ],
  });
  assert.deepEqual(
    rows.map((r) => [r.station, r.minimumStaffing]),
    [
      ["Station A", 3],
      ["Station B", 0],
    ],
  );
});

test("without staffing, a station needs the stewards of all its rows", () => {
  const rows = liveRequirements(planned, { deployments: [] });
  assert.deepEqual(
    rows.map((r) => [r.station, r.placement, r.minimumStaffing]),
    [
      ["Station A", "Platform", 1],
      ["Station B", "Platform", 2],
    ],
  );
});

test("stewards above the requirement are counted as extra", () => {
  const active = {
    deployments: [
      { fulfills: "Station A", status: "MANNED" as const },
      { fulfills: "Station A", status: "PENDING" as const },
      { fulfills: "Station A", status: "CHECKED_OUT" as const },
    ],
  };
  assert.equal(getStationState(active, "Station A", 1).extra, 1);
  assert.equal(getStationState(active, "Station A", 2).extra, 0);
  assert.equal(getStationState(active, "Station A", 0).extra, 2);
});
