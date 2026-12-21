import { describe, expect, it } from "@jest/globals";
import {
  countManned,
  countStewards,
  coverageShare,
  getStationState,
  coverageLevel,
  stationCoverage,
} from "../../../src/shared/scenario/stationState";
import type { ScenarioState } from "../../../src/shared/types/v1/scenario-state";

type Deployment = ScenarioState["deployments"][number];

function createDeployment(
  fulfills: string,
  status: Deployment["status"],
  reportedAt?: string | null,
): Deployment {
  return {
    fulfills,
    status,
    ...(reportedAt === undefined ? {} : { reportedAt }),
  };
}

describe("getStationState", () => {
  it("fills missing required positions as unmanned", () => {
    expect(getStationState({ deployments: [] }, "Station A", 2)).toEqual({
      statuses: ["UNMANNED", "UNMANNED"],
      current: 0,
      enRoute: 0,
      extra: 0,
    });
  });

  it("includes extra deployments, and counts manned and en-route stewards", () => {
    const state = getStationState(
      {
        deployments: [
          createDeployment("Station A", "PENDING", "2026-10-18T08:30:00Z"),
          createDeployment("Station A", "MANNED", "2026-10-18T09:15:00Z"),
          createDeployment("Station A", "UNMANNED", null),
          createDeployment("Station B", "MANNED", "2026-10-18T10:00:00Z"),
        ],
      },
      "Station A",
      1,
    );

    expect(state).toEqual({
      statuses: ["PENDING", "MANNED", "UNMANNED"],
      current: 1,
      enRoute: 1,
      // One required, one arrived and one on the way: one extra (#541).
      extra: 1,
    });
  });
});

describe("countManned", () => {
  it("counts fully staffed requirements and treats zero staffing as covered", () => {
    const requirements = [
      { station: "Station A", minimumStaffing: 2 },
      { station: "Station B", minimumStaffing: 1 },
      { station: "Station C", minimumStaffing: 0 },
    ];
    const state = {
      deployments: [
        createDeployment("Station A", "MANNED"),
        createDeployment("Station A", "PENDING"),
        createDeployment("Station B", "MANNED"),
      ],
    };

    expect(countManned(state, requirements)).toBe(2);
  });
});

describe("countStewards", () => {
  it("counts no more arrived stewards at a station than it needs", () => {
    expect(
      countStewards(
        {
          deployments: [
            createDeployment("Station A", "MANNED"),
            createDeployment("Station A", "MANNED"),
            createDeployment("Station B", "PENDING"),
          ],
        },
        [
          { station: "Station A", minimumStaffing: 1 },
          { station: "Station B", minimumStaffing: 2 },
        ],
      ),
    ).toEqual({ arrived: 1, enRoute: 1, needed: 3 });
  });
});

describe("coverageShare", () => {
  it("is the share of needed stewards who arrived, at most 1", () => {
    const state = {
      deployments: [
        createDeployment("Station A", "MANNED"),
        createDeployment("Station A", "PENDING"),
        createDeployment("Station B", "MANNED"),
        createDeployment("Station B", "MANNED"),
      ],
    };

    expect(
      coverageShare(state, { station: "Station A", minimumStaffing: 2 }),
    ).toBe(0.5);
    expect(
      coverageShare(state, { station: "Station B", minimumStaffing: 1 }),
    ).toBe(1);
  });

  it("treats a station that needs nobody as covered", () => {
    expect(
      coverageShare(
        { deployments: [] },
        { station: "Station C", minimumStaffing: 0 },
      ),
    ).toBe(1);
  });
});

// The map colours each required station like its coverage card (#310).
describe("stationCoverage", () => {
  const requirements = [
    { station: "VAN", placement: "Platform", minimumStaffing: 1 },
    { station: "FL", placement: "Platform", minimumStaffing: 2 },
    { station: "LIT", placement: "Platform", minimumStaffing: 2 },
  ];

  it("is covered, partial or a gap by the stewards who have arrived", () => {
    const deployments = [
      createDeployment("VAN", "MANNED"),
      createDeployment("FL", "MANNED"),
    ];
    expect(stationCoverage(requirements, { deployments })).toEqual({
      VAN: "covered",
      FL: "partial",
      LIT: "gap",
    });
  });

  it("lifts an empty station to partial when stewards are on the way", () => {
    const deployments = [
      createDeployment("VAN", "MANNED"),
      createDeployment("FL", "MANNED"),
      createDeployment("FL", "PENDING"),
      createDeployment("LIT", "PENDING"),
    ];
    expect(stationCoverage(requirements, { deployments })).toEqual({
      VAN: "covered",
      FL: "partial",
      LIT: "partial",
    });
  });

  it("is a gap everywhere before anyone reports", () => {
    expect(stationCoverage(requirements, { deployments: [] })).toEqual({
      VAN: "gap",
      FL: "gap",
      LIT: "gap",
    });
  });
});

// One rule for the cards and the maps (#310).
describe("coverageLevel", () => {
  it("is covered, partial or a gap by the stewards who have arrived", () => {
    expect(coverageLevel(2, 2)).toBe("covered");
    expect(coverageLevel(3, 2)).toBe("covered");
    expect(coverageLevel(1, 2)).toBe("partial");
    expect(coverageLevel(0, 2)).toBe("gap");
  });
});
