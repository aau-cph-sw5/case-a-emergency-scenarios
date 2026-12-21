import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from "@jest/globals";
import { ScenarioVersionHistory } from "../../../src/web/scenario-builder/ScenarioVersionHistory";
import { getJson, postJson, ApiError } from "../../../src/web/data/get-json";
jest.mock("../../../src/shared/map/MapRenderer", () => ({
  __esModule: true,
  default: () => <div>Map</div>,
}));

jest.mock("../../../src/web/data/get-json", () => {
  const actual = jest.requireActual<
    typeof import("../../../src/web/data/get-json")
  >("../../../src/web/data/get-json");
  return { ...actual, getJson: jest.fn(), postJson: jest.fn() };
});

describe("scenario version history", () => {
  let container: HTMLDivElement;
  let root: Root;
  const onVersionSelected = jest.fn<(version: string) => void>();
  const history = [
    { id: 2, version: "2", revision: "Edited", isCurrent: true },
    { id: 1, version: "1", revision: "First", isCurrent: false },
  ];
  const preview = {
    scenarioId: "TEST",
    name: "Test",
    lineGroup: "M1_M2",
    currentVersion: "1",
    versions: [
      {
        version: "1",
        operatingPlan: {
          patterns: [
            {
              routeCode: "A-B",
              operationType: "PENDULUM",
              trackNumber: 1,
              maximumTrains: 2,
              did: "D",
              route: [{ station: "A" }, { station: "B" }],
            },
          ],
        },
        stationRequirements: [
          {
            station: "A",
            placement: "P",
            minimumStaffing: 2,
            activeDuring: [
              { dayPattern: "man–fre", startTime: "08:00", endTime: "10:00" },
            ],
            actions: [{ sequence: 1, instruction: "Hjælp" }],
          },
        ],
      },
    ],
  };
  beforeEach(() => {
    (
      globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
    jest
      .mocked(getJson)
      .mockReset()
      .mockResolvedValueOnce(history)
      .mockResolvedValue(preview);
    jest.mocked(postJson).mockReset();
    onVersionSelected.mockClear();
  });
  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
    jest.restoreAllMocks();
  });
  it("previews an older version and selects it", async () => {
    jest
      .mocked(postJson)
      .mockResolvedValue({ scenarioId: "TEST", version: "1" });
    jest.spyOn(window, "confirm").mockReturnValue(true);
    await act(async () =>
      root.render(
        <ScenarioVersionHistory
          token="token"
          scenarioId="TEST"
          onVersionSelected={onVersionSelected}
          network={null}
          onEditVersion={jest.fn()}
        />,
      ),
    );
    expect(container.textContent).toContain("Version 2");
    expect(container.textContent).toContain("Anvendes");
    await act(async () =>
      container
        .querySelector<HTMLButtonElement>('button[aria-label="Vis version 1"]')!
        .click(),
    );
    expect(getJson).toHaveBeenCalledWith(
      "/api/v1/scenarios/TEST/versions/1",
      "token",
      expect.any(Function),
    );
    expect(container.textContent).not.toContain("DID D");
    expect(container.textContent).not.toContain("Hjælp");
    await act(async () =>
      container
        .querySelector<HTMLButtonElement>(
          'button[aria-label="Brug version 1"]',
        )!
        .click(),
    );
    expect(postJson).toHaveBeenCalledWith(
      "/api/v1/scenarios/TEST/versions/1/select",
      "token",
      expect.any(Function),
      { expectedVersion: "2" },
    );
    expect(onVersionSelected).toHaveBeenCalledWith("1");
  });
  it("renders a map and edits the selected version", async () => {
    const onEditVersion = jest.fn<(versionId: number) => void>();
    const network = {
      positions: {
        A: [0, 0] as [number, number],
        B: [1, 1] as [number, number],
      },
      lines: [
        {
          name: "M1",
          tracks: [1, 2],
          connections: [["A", "B"] as [string, string]],
        },
      ],
      segments: [
        { id: 1, trackNumber: 1 as const, stationA: "A", stationB: "B" },
      ],
      ringStations: [],
      incomplete: false,
    };
    await act(async () =>
      root.render(
        <ScenarioVersionHistory
          token="token"
          scenarioId="TEST"
          onVersionSelected={onVersionSelected}
          onEditVersion={onEditVersion}
          network={network}
        />,
      ),
    );
    expect(container.textContent).toContain("Map");
    await act(async () =>
      container
        .querySelector<HTMLButtonElement>(
          'button[aria-label="Rediger version 2"]',
        )!
        .click(),
    );
    expect(onEditVersion).toHaveBeenCalledWith(2);
    await act(async () =>
      container
        .querySelector<HTMLButtonElement>('button[aria-label="Vis version 1"]')!
        .click(),
    );
    const edit = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Rediger version 1"]',
    )!;
    await act(async () => edit.click());
    expect(onEditVersion).toHaveBeenCalledWith(1);
  });
  it("explains a version conflict", async () => {
    jest.mocked(postJson).mockRejectedValue(new ApiError("conflict", 409));
    jest.spyOn(window, "confirm").mockReturnValue(true);
    await act(async () =>
      root.render(
        <ScenarioVersionHistory
          token="token"
          scenarioId="TEST"
          onVersionSelected={onVersionSelected}
          network={null}
          onEditVersion={jest.fn()}
        />,
      ),
    );
    await act(async () =>
      container
        .querySelector<HTMLButtonElement>('button[aria-label="Vis version 1"]')!
        .click(),
    );
    await act(async () =>
      container
        .querySelector<HTMLButtonElement>(
          'button[aria-label="Brug version 1"]',
        )!
        .click(),
    );
    expect(container.textContent).toContain("Scenariet kan være ændret");
    expect(onVersionSelected).not.toHaveBeenCalled();
  });
  it("reports a failure to load the current version", async () => {
    jest
      .mocked(getJson)
      .mockReset()
      .mockResolvedValueOnce(history)
      .mockRejectedValueOnce(new Error("offline"));
    await act(async () =>
      root.render(
        <ScenarioVersionHistory
          token="token"
          scenarioId="TEST"
          onVersionSelected={onVersionSelected}
          network={null}
          onEditVersion={jest.fn()}
        />,
      ),
    );
    expect(container.textContent).toContain(
      "Ingen forbindelse til serveren. Prøv igen.",
    );
  });

  it("reports preview errors and allows cancelling version selection", async () => {
    const confirm = jest.spyOn(window, "confirm").mockReturnValue(false);
    await act(async () =>
      root.render(
        <ScenarioVersionHistory
          token="token"
          scenarioId="TEST"
          onVersionSelected={onVersionSelected}
          network={null}
          onEditVersion={jest.fn()}
        />,
      ),
    );
    jest.mocked(getJson).mockRejectedValueOnce(new Error("offline"));
    await act(async () =>
      container
        .querySelector<HTMLButtonElement>('button[aria-label="Vis version 1"]')!
        .click(),
    );
    expect(container.textContent).toContain(
      "Ingen forbindelse til serveren. Prøv igen.",
    );
    await act(async () =>
      container
        .querySelector<HTMLButtonElement>(
          'button[aria-label="Brug version 1"]',
        )!
        .click(),
    );
    expect(confirm).toHaveBeenCalled();
    expect(postJson).not.toHaveBeenCalled();
    expect(onVersionSelected).not.toHaveBeenCalled();
  });
});
