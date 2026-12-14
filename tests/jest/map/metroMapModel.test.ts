import { describe, expect, it } from "@jest/globals";
import type { MapNetwork } from "../../../src/shared/network/network";
import type { Scenario } from "../../../src/shared/types/v1/scenario";
import { mapTurnbacks } from "../../../src/web/map/metroMapModel";

const connections: [string, string][] = [
  ["NEL", "MOP"],
  ["MOP", "SLU"],
  ["SLU", "EBR"],
  ["EBR", "HOL"],
];
const lines = [{ name: "M3", tracks: [1, 2], connections }];
const network: MapNetwork = {
  positions: {},
  lines,
  segments: connections.flatMap(([stationA, stationB], index) =>
    ([1, 2] as const).map((trackNumber) => ({
      id: index * 2 + trackNumber,
      trackNumber,
      stationA,
      stationB,
    })),
  ),
  incomplete: false,
  ringStations: [],
};
// A roundtrip from MOP to EBR turns back on the NEL–MOP and EBR–HOL crossovers.
const scenario: Scenario = {
  scenarioId: "TURN",
  name: "Turnback",
  lineGroup: "M3_M4",
  currentVersion: "1",
  covers: [],
  versions: [
    {
      version: "1",
      revision: "Test",
      operatingPlan: {
        name: "Plan",
        patterns: [
          {
            operationType: "ROUNDTRIP",
            routeCode: "MOP-EBR",
            trackNumber: 12,
            maximumTrains: 1,
            did: "TURN",
            route: [
              { sequence: 1, station: "MOP" },
              { sequence: 2, station: "EBR" },
            ],
          },
        ],
      },
      stationRequirements: [],
    },
  ],
};
const running = [
  {
    name: "TURN",
    tracks: [1, 2],
    connections: [
      ["MOP", "SLU"],
      ["SLU", "EBR"],
    ] as [string, string][],
  },
];

describe("mapTurnbacks", () => {
  it("places a turnback crossover at its database position and station order", () => {
    const result = mapTurnbacks(
      scenario,
      "M3/M4",
      {
        ...network,
        crossovers: [{ stationA: "MOP", stationB: "NEL", position: 0.2 }],
      },
      lines,
      running,
      { TURN: "#f00" },
    );
    expect(result.crossovers).toEqual([
      { stationA: "MOP", stationB: "NEL", color: "#f00", position: 0.2 },
      {
        stationA: "EBR",
        stationB: "HOL",
        color: "#f00",
        position: undefined,
      },
    ]);
  });

  it("keeps the fixed station order and no position without database crossovers", () => {
    const result = mapTurnbacks(scenario, "M3/M4", network, lines, running, {
      TURN: "#f00",
    });
    expect(result.crossovers).toEqual([
      { stationA: "NEL", stationB: "MOP", color: "#f00", position: undefined },
      { stationA: "EBR", stationB: "HOL", color: "#f00", position: undefined },
    ]);
  });
});
