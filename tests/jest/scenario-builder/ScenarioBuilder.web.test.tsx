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
import { ScenarioBuilder } from "../../../src/web/scenario-builder/ScenarioBuilder";
import { AdminDashboard } from "../../../src/web/admin/AdminDashboard";
import { useNetwork } from "../../../src/web/data/useNetwork";
import { postJson } from "../../../src/web/data/get-json";
import { routeColors } from "../../../src/web/scenario-builder/admin-line-colors";
import {
  fetchDeletedScenarios,
  fetchScenario,
  fetchScenarios,
} from "../../../src/web/data/scenarios";
import type { Scenario } from "../../../src/shared/types/v1/scenario";
import { getLines, getStation } from "../../../src/shared/map/default-geometry";
jest.mock("../../../src/web/ui/AdminDashboard.css", () => ({}));
jest.mock("../../../src/web/admin/AdministrationLog", () => ({
  AdministrationLog: () => <h1>Aktivitetslog</h1>,
}));
jest.mock("../../../src/web/admin/UserAdmin", () => ({
  UserAdmin: () => <div>Brugeradministration</div>,
}));
jest.mock("../../../src/web/scenario-builder/StationSelect.css", () => ({}));
jest.mock(
  "../../../src/web/scenario-builder/ScenarioStaffingControls.css",
  () => ({}),
);
jest.mock("../../../src/web/data/scenarios", () => ({
  fetchScenarios: jest.fn(),
  fetchDeletedScenarios: jest.fn(),
  fetchScenario: jest.fn(),
}));
jest.mock("../../../src/web/data/useNetwork", () => ({
  useNetwork: jest.fn(),
}));
jest.mock("../../../src/web/data/get-json", () => {
  const actual = jest.requireActual<
    typeof import("../../../src/web/data/get-json")
  >("../../../src/web/data/get-json");
  return { ...actual, postJson: jest.fn() };
});
jest.mock("../../../src/shared/map/MapRenderer", () => ({
  __esModule: true,
  default: ({
    lines,
    onStationPress,
  }: {
    lines: { connections: string[][] }[];
    onStationPress?: (s: string) => void;
  }) => (
    <div>
      {onStationPress &&
        [...new Set(lines.flatMap((line) => line.connections.flat()))].map(
          (station) => (
            <button
              key={station}
              aria-label={`Vælg station ${station}`}
              onClick={() => onStationPress(station)}
            />
          ),
        )}
    </div>
  ),
}));
describe("scenario builder integration", () => {
  let container: HTMLDivElement;
  let root: Root;
  const onLogout = jest.fn<() => void>(),
    onUsers = jest.fn<() => void>();
  const token = `header.${btoa(JSON.stringify({ userId: 123 }))}.signature`;
  const button = (text: string) =>
    [...container.querySelectorAll("button")].find((el) =>
      el.textContent?.includes(text),
    )!;
  async function input(label: string, value: string) {
    const el = [...container.querySelectorAll("label")]
      .find((item) => item.textContent?.trim().startsWith(label))!
      .querySelector("input")!;
    const setter = Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value",
    )!.set!;
    await act(async () => {
      setter.call(el, value);
      el.dispatchEvent(new Event("input", { bubbles: true }));
    });
  }
  beforeEach(() => {
    window.history.replaceState(null, "", "/");
    sessionStorage.clear();
    (
      globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    const lines = getLines().map((line) => ({ ...line, tracks: [1, 2] }));
    const names = [
      ...new Set(lines.flatMap((line) => line.connections.flat())),
    ];
    const edges = new Map<
      string,
      { id: number; trackNumber: 1 | 2; stationA: string; stationB: string }
    >();
    for (const line of lines)
      for (const [stationA, stationB] of line.connections)
        for (const trackNumber of [1, 2] as const) {
          const key = JSON.stringify([
            trackNumber,
            ...[stationA, stationB].sort(),
          ]);
          if (!edges.has(key))
            edges.set(key, {
              id: edges.size + 1,
              trackNumber,
              stationA,
              stationB,
            });
        }
    jest.mocked(useNetwork).mockReturnValue({
      network: {
        lines,
        positions: Object.fromEntries(
          names.map((name) => [name, getStation(name)]),
        ),
        stationNames: { VAN: "Vanløse" },
        segments: [...edges.values()],
        incomplete: false,
      },
      error: null,
      retry: jest.fn(),
    });
    jest.mocked(postJson).mockReset();
    jest.mocked(fetchScenarios).mockReset().mockResolvedValue([]);
    jest.mocked(fetchDeletedScenarios).mockReset().mockResolvedValue([]);
    jest.mocked(fetchScenario).mockReset();
    onUsers.mockClear();
    onLogout.mockClear();
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
  });
  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
  });
  it("shows deleted scenarios and restores them to the scenario list", async () => {
    jest
      .mocked(fetchDeletedScenarios)
      .mockResolvedValue([{ scenarioId: "OLD", name: "Old scenario" }]);
    const previousFetch = globalThis.fetch;
    const request = jest
      .fn<typeof fetch>()
      .mockResolvedValue({ ok: true } as Response);
    globalThis.fetch = request;
    await act(async () =>
      root.render(
        <ScenarioBuilder token={token} onUsers={onUsers} onLogout={onLogout} />,
      ),
    );
    await act(async () => button("Scenarier").click());
    await act(async () => button("Slettede scenarier").click());
    expect(container.textContent).toContain("Old scenario");
    expect(
      container.querySelector(
        'button[aria-label="Rediger scenarie Old scenario"]',
      ),
    ).toBeNull();
    await act(async () =>
      container
        .querySelector<HTMLButtonElement>(
          'button[aria-label="Gendan scenarie Old scenario"]',
        )!
        .click(),
    );
    expect(request).toHaveBeenCalledWith(
      "/api/v1/scenarios/OLD/restore",
      expect.objectContaining({ method: "POST" }),
    );
    expect(container.textContent).toContain("Ingen slettede scenarier.");
    jest
      .mocked(fetchScenarios)
      .mockResolvedValue([{ scenarioId: "OLD", name: "Old scenario" }]);
    await act(async () =>
      container
        .querySelector<HTMLButtonElement>(
          '.admin-scenario-tabs button[aria-pressed="false"]',
        )!
        .click(),
    );
    expect(
      container.querySelector(
        'button[aria-label="Rediger scenarie Old scenario"]',
      ),
    ).not.toBeNull();
    globalThis.fetch = previousFetch;
  });
  it("opens the scenario overview, searches and deletes a scenario", async () => {
    jest.mocked(fetchScenarios).mockResolvedValue([
      {
        scenarioId: "S10",
        name: "Zulu",
        lineGroup: "M3_M4",
        currentVersion: "2",
      },
      { scenarioId: "S2", name: "Alpha" },
    ]);
    const confirm = jest.spyOn(window, "confirm").mockReturnValue(true);
    const previousFetch = globalThis.fetch;
    const request = jest
      .fn<typeof fetch>()
      .mockResolvedValue({ ok: true } as Response);
    globalThis.fetch = request;
    await act(async () =>
      root.render(
        <ScenarioBuilder token={token} onUsers={onUsers} onLogout={onLogout} />,
      ),
    );
    expect(container.textContent).not.toContain("Opret scenarie");
    await act(async () => button("Scenarier").click());
    expect(window.location.pathname).toBe("/admin/scenarios");
    const names = () =>
      [...container.querySelectorAll(".admin-scenario-item-info strong")].map(
        (item) => item.textContent,
      );
    expect(names()).toEqual(["Alpha", "Zulu"]);
    expect(container.textContent).toContain("Linjegruppe: M3/M4");
    expect(container.textContent).toContain("Version: 2");
    await input("Søg efter navn eller ID", "S2");
    expect(names()).toEqual(["Alpha"]);
    await act(async () =>
      container
        .querySelector<HTMLButtonElement>(
          'button[aria-label="Slet scenarie Alpha"]',
        )!
        .click(),
    );
    expect(request).toHaveBeenCalledWith(
      "/api/v1/scenarios/S2",
      expect.objectContaining({ method: "DELETE" }),
    );
    expect(container.textContent).toContain(
      "Ingen scenarier matcher din søgning",
    );
    await input("Søg efter navn eller ID", "");
    expect(names()).toEqual(["Zulu"]);
    request.mockResolvedValue({ ok: false, status: 409 } as Response);
    await act(async () =>
      container
        .querySelector<HTMLButtonElement>(
          'button[aria-label="Slet scenarie Zulu"]',
        )!
        .click(),
    );
    expect(container.textContent).toContain(
      "Et aktivt scenarie kan ikke slettes.",
    );
    expect(names()).toEqual(["Zulu"]);
    globalThis.fetch = previousFetch;
    confirm.mockRestore();
  });
  it("edits a scenario in the builder while keeping routes and staffing structure fixed", async () => {
    jest
      .mocked(fetchScenarios)
      .mockResolvedValue([{ scenarioId: "EXISTING", name: "Original" }]);
    jest.mocked(fetchScenario).mockResolvedValue({
      scenarioId: "EXISTING",
      name: "Original",
      lineGroup: "M1_M2",
      currentVersion: "1",
      versions: [
        {
          version: "1",
          operatingPlan: {
            patterns: [
              {
                operationType: "PENDULUM",
                trackNumber: 1,
                did: "D",
                color: "#724fa3",
                maximumTrains: 2,
                route: [
                  { sequence: 1, station: "VAN" },
                  { sequence: 2, station: "LIT" },
                ],
              },
            ],
          },
          stationRequirements: [
            {
              station: "VAN",
              placement: "Platform",
              minimumStaffing: 2,
              activeDuring: [
                { dayPattern: "MON-THU", startTime: "07:00", endTime: "09:00" },
              ],
              actions: [{ instruction: "Help" }],
            },
          ],
        },
      ],
    } as Scenario);
    jest
      .mocked(postJson)
      .mockResolvedValue({ scenarioId: "EXISTING", version: "2" });
    await act(async () =>
      root.render(
        <ScenarioBuilder token={token} onUsers={onUsers} onLogout={onLogout} />,
      ),
    );
    await act(async () => button("Scenarier").click());
    await act(async () => button("Rediger").click());
    expect(container.textContent).toContain("Rediger scenarie");
    expect(
      [...container.querySelectorAll("button")].some((item) =>
        item.textContent?.includes("Opret linje"),
      ),
    ).toBe(false);
    expect(
      container.querySelector('button[aria-label="Fjern linje VAN til LIT"]'),
    ).toBeNull();
    expect(
      (container.querySelector("input") as HTMLInputElement).disabled,
    ).toBe(true);
    await act(async () =>
      container
        .querySelector<HTMLButtonElement>(
          'button[aria-label="Rediger linje VAN til LIT"]',
        )!
        .click(),
    );
    expect(
      container.querySelector<HTMLButtonElement>(
        'button[aria-label="Fra station"]',
      )!.disabled,
    ).toBe(true);
    expect(
      container
        .querySelector<HTMLButtonElement>('button[aria-label="Spor 1"]')!
        .closest("fieldset")!.disabled,
    ).toBe(true);
    await input("Scenarienavn", "Updated name");
    await input("DID", "NEW");
    await act(async () =>
      container
        .querySelector<HTMLButtonElement>('button[aria-label="Grøn"]')!
        .click(),
    );
    await act(async () => button("Gem ændringer").click());
    await act(async () => button("Næste: bemanding").click());
    const scenarioIdField = [...container.querySelectorAll("label")]
      .find((item) => item.textContent?.trim().startsWith("Scenarie-ID"))!
      .querySelector("input")!;
    expect(scenarioIdField.disabled).toBe(true);
    expect(
      container.querySelector<HTMLInputElement>('input[type="number"]')!
        .disabled,
    ).toBe(false);
    expect(button("Fjern bemanding").disabled).toBe(false);
    expect(button("Tilføj bemandingstid").disabled).toBe(false);
    const fromDay = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Fra dag for bemandingstid 1 på VAN"]',
    )!;
    const toDay = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Til dag for bemandingstid 1 på VAN"]',
    )!;
    expect(fromDay.textContent).toContain("Mandag");
    expect(toDay.textContent).toContain("Torsdag");
    await act(async () => fromDay.click());
    await act(async () => button("Tirsdag").click());
    await input("Antal medarbejdere", "3");
    await input("Placering", "Trappe");
    await act(async () =>
      container
        .querySelector<HTMLButtonElement>(
          '.admin-map-foreground [aria-label="Vælg station FL"]',
        )!
        .click(),
    );
    expect(container.textContent).toContain("Stationsdetaljer");
    await input("Placering", "Indgang");
    await act(async () => button("Fjern bemanding").click());
    await act(async () =>
      container
        .querySelector<HTMLButtonElement>(
          '.admin-map-foreground [aria-label="Vælg station FL"]',
        )!
        .click(),
    );
    await input("Placering", "Indgang");
    await act(async () => button("Gem ny version").click());
    expect(postJson).toHaveBeenCalledWith(
      "/api/v1/scenarios/EXISTING/versions",
      token,
      expect.any(Function),
      {
        expectedVersion: "1",
        name: "Updated name",
        patterns: [
          { index: 0, did: "NEW", color: routeColors[1], maximumTrains: 2 },
        ],
        stationRequirements: [
          {
            station: "VAN",
            placement: "Trappe",
            minimumStaffing: 3,
            activeDuring: [
              { dayPattern: "tir–tor", startTime: "07:00", endTime: "09:00" },
            ],
            actions: ["Help"],
          },
          {
            station: "FL",
            placement: "Indgang",
            minimumStaffing: 1,
            activeDuring: [],
            actions: [],
          },
        ],
      },
    );
    expect(container.textContent).toContain("Scenarie opdateret");
    expect(container.textContent).toContain("version 2");
  });
  it("allows editing without guessing the route when the saved tracks cannot be drawn", async () => {
    jest
      .mocked(fetchScenarios)
      .mockResolvedValue([{ scenarioId: "EXISTING", name: "Original" }]);
    jest.mocked(fetchScenario).mockResolvedValue({
      scenarioId: "EXISTING",
      name: "Original",
      lineGroup: "M1_M2",
      currentVersion: "1",
      versions: [
        {
          version: "1",
          operatingPlan: {
            patterns: [
              {
                operationType: "PENDULUM",
                trackNumber: 1,
                did: "D",
                color: routeColors[0],
                maximumTrains: 2,
                route: [
                  { sequence: 1, station: "VAN" },
                  { sequence: 2, station: "UNKNOWN" },
                ],
              },
            ],
          },
          stationRequirements: [],
        },
      ],
    } as Scenario);
    await act(async () =>
      root.render(
        <ScenarioBuilder token={token} onUsers={onUsers} onLogout={onLogout} />,
      ),
    );
    jest.mocked(postJson).mockResolvedValue({ scenarioId: "EXISTING" });
    await act(async () => button("Scenarier").click());
    await act(async () => button("Rediger").click());
    expect(container.textContent).toContain(
      "Linje 1 kan kun vises delvist eller slet ikke på kortet.",
    );
    expect(container.textContent).toContain("Den gemte rute forbliver uændret");
    await act(async () =>
      container
        .querySelector<HTMLButtonElement>(
          'button[aria-label="Rediger linje VAN til UNKNOWN"]',
        )!
        .click(),
    );
    await input("DID", "Updated");
    await act(async () => button("Gem ændringer").click());
    await act(async () => button("Næste: bemanding").click());
    expect(container.textContent).toContain(
      "Linje 1 kan kun vises delvist eller slet ikke på kortet",
    );
    await act(async () => button("Gem ny version").click());
    expect(postJson).toHaveBeenCalledWith(
      "/api/v1/scenarios/EXISTING/versions",
      token,
      expect.any(Function),
      {
        expectedVersion: "1",
        name: "Original",
        patterns: [
          { index: 0, did: "Updated", color: routeColors[0], maximumTrains: 2 },
        ],
        stationRequirements: [],
      },
    );
  });
  it("warns only for actual scenario changes, including after restoring a draft", async () => {
    jest
      .mocked(fetchScenarios)
      .mockResolvedValue([{ scenarioId: "EXISTING", name: "Original" }]);
    jest.mocked(fetchScenario).mockResolvedValue({
      scenarioId: "EXISTING",
      name: "Original",
      lineGroup: "M1_M2",
      currentVersion: "1",
      versions: [
        {
          version: "1",
          operatingPlan: {
            patterns: [
              {
                operationType: "PENDULUM",
                trackNumber: 1,
                did: "D",
                color: routeColors[0],
                maximumTrains: 2,
                route: [
                  { sequence: 1, station: "VAN" },
                  { sequence: 2, station: "LIT" },
                ],
              },
            ],
          },
          stationRequirements: [],
        },
      ],
    } as Scenario);
    await act(async () =>
      root.render(
        <ScenarioBuilder token={token} onUsers={onUsers} onLogout={onLogout} />,
      ),
    );
    await act(async () => button("Scenarier").click());
    await act(async () => button("Rediger").click());
    await act(async () => button("Tilbage").click());
    expect(container.querySelector('[role="alertdialog"]')).toBeNull();
    expect(container.textContent).toContain(
      "Opret, rediger og administrer scenarier.",
    );
    await act(async () => button("Rediger").click());
    await act(async () =>
      container
        .querySelector<HTMLButtonElement>(
          'button[aria-label="Rediger linje VAN til LIT"]',
        )!
        .click(),
    );
    await act(async () => button("Tilbage").click());
    expect(container.querySelector('[role="alertdialog"]')).toBeNull();
    await act(async () => button("Rediger").click());
    await input("Scenarienavn", "Changed");
    await act(async () => button("Tilbage").click());
    expect(container.querySelector('[role="alertdialog"]')).not.toBeNull();
    await act(async () =>
      container
        .querySelector<HTMLButtonElement>('[role="alertdialog"] button')!
        .click(),
    );
    expect(container.textContent).toContain("Rediger scenarie");
    await act(async () => root.unmount());
    root = createRoot(container);
    await act(async () =>
      root.render(
        <ScenarioBuilder token={token} onUsers={onUsers} onLogout={onLogout} />,
      ),
    );
    await act(async () => button("Tilbage").click());
    expect(container.querySelector('[role="alertdialog"]')).not.toBeNull();
    await act(async () =>
      container
        .querySelector<HTMLButtonElement>('[role="alertdialog"] button')!
        .click(),
    );
    await input("Scenarienavn", "Original");
    await act(async () => button("Tilbage").click());
    expect(container.querySelector('[role="alertdialog"]')).toBeNull();
    await act(async () => button("Rediger").click());
    await act(async () => root.unmount());
    root = createRoot(container);
    await act(async () =>
      root.render(
        <ScenarioBuilder token={token} onUsers={onUsers} onLogout={onLogout} />,
      ),
    );
    await act(async () => button("Tilbage").click());
    expect(container.querySelector('[role="alertdialog"]')).toBeNull();
    await act(async () => button("Rediger").click());
    await act(async () =>
      container
        .querySelector<HTMLButtonElement>(
          'button[aria-label="Rediger linje VAN til LIT"]',
        )!
        .click(),
    );
    await input("DID", "CHANGED");
    await act(async () => button("Tilbage").click());
    expect(container.querySelector('[role="alertdialog"]')).not.toBeNull();
    await act(async () =>
      container
        .querySelector<HTMLButtonElement>('[role="alertdialog"] button')!
        .click(),
    );
    await input("DID", "D");
    await act(async () => button("Tilbage").click());
    expect(container.querySelector('[role="alertdialog"]')).toBeNull();
  });
  it("switches between lines only when the open line has no unsaved changes", async () => {
    jest
      .mocked(fetchScenarios)
      .mockResolvedValue([{ scenarioId: "EXISTING", name: "Original" }]);
    jest.mocked(fetchScenario).mockResolvedValue({
      scenarioId: "EXISTING",
      name: "Original",
      lineGroup: "M1_M2",
      currentVersion: "1",
      versions: [
        {
          version: "1",
          operatingPlan: {
            patterns: [
              {
                operationType: "PENDULUM",
                trackNumber: 1,
                did: "First",
                color: routeColors[0],
                maximumTrains: 2,
                route: [
                  { sequence: 1, station: "VAN" },
                  { sequence: 2, station: "LIT" },
                ],
              },
              {
                operationType: "PENDULUM",
                trackNumber: 1,
                did: "Second",
                color: routeColors[1],
                maximumTrains: 3,
                route: [
                  { sequence: 1, station: "FL" },
                  { sequence: 2, station: "FB" },
                ],
              },
            ],
          },
          stationRequirements: [],
        },
      ],
    } as Scenario);
    await act(async () =>
      root.render(
        <ScenarioBuilder token={token} onUsers={onUsers} onLogout={onLogout} />,
      ),
    );
    await act(async () => button("Scenarier").click());
    await act(async () => button("Rediger").click());
    const first = () =>
      container.querySelector<HTMLButtonElement>(
        'button[aria-label="Rediger linje VAN til LIT"]',
      )!;
    const second = () =>
      container.querySelector<HTMLButtonElement>(
        'button[aria-label="Rediger linje FL til FB"]',
      )!;
    await act(async () => first().click());
    expect(button("Gem ændringer").disabled).toBe(true);
    expect(second().disabled).toBe(false);
    await act(async () => second().click());
    expect(
      [...container.querySelectorAll("input")].some(
        (item) => item.value === "Second",
      ),
    ).toBe(true);
    await input("DID", "Changed");
    expect(button("Gem ændringer").disabled).toBe(false);
    expect(first().disabled).toBe(true);
    await input("DID", "Second");
    expect(button("Gem ændringer").disabled).toBe(true);
    expect(first().disabled).toBe(false);
    await act(async () => first().click());
    expect(
      [...container.querySelectorAll("input")].some(
        (item) => item.value === "First",
      ),
    ).toBe(true);
    await act(async () =>
      container
        .querySelector<HTMLButtonElement>('button[aria-label="Grøn"]')!
        .click(),
    );
    expect(second().disabled).toBe(true);
    await act(async () =>
      container
        .querySelector<HTMLButtonElement>('button[aria-label="Rød"]')!
        .click(),
    );
    expect(second().disabled).toBe(false);
    await input("Maksimalt antal tog", "4");
    expect(second().disabled).toBe(true);
    await act(async () => button("Gem ændringer").click());
    expect(second().disabled).toBe(false);
  });
  it("creates and edits a line, adds staffing and saves the scenario", async () => {
    await act(async () =>
      root.render(
        <ScenarioBuilder token={token} onUsers={onUsers} onLogout={onLogout} />,
      ),
    );
    await act(async () => button("Scenarier").click());
    await act(async () => button("Opret scenarie").click());
    await act(async () => button("M1 / M2").click());
    await input("Scenarie-ID", "TEST");
    await input("Scenarienavn", "Test scenario");
    await act(async () =>
      container
        .querySelector<HTMLButtonElement>(
          '.admin-map-foreground [aria-label="Vælg station VAN"]',
        )!
        .click(),
    );
    await act(async () =>
      container
        .querySelector<HTMLButtonElement>(
          '.admin-map-foreground [aria-label="Vælg station LIT"]',
        )!
        .click(),
    );
    await act(async () => button("Pendul").click());
    await input("DID", "D");
    await input("Maksimalt antal tog", "2");
    await act(async () => button("Tilføj linje").click());
    await act(async () =>
      container
        .querySelector<HTMLButtonElement>(
          'button[aria-label="Rediger linje VAN til LIT"]',
        )!
        .click(),
    );
    await act(async () =>
      container
        .querySelector<HTMLButtonElement>(
          '.admin-map-foreground [aria-label="Vælg station FL"]',
        )!
        .click(),
    );
    await act(async () => button("Gem ændringer").click());
    expect(container.querySelectorAll(".admin-route-list li")).toHaveLength(1);
    await act(async () => button("Næste: bemanding").click());
    await act(async () =>
      container
        .querySelector<HTMLButtonElement>(
          '.admin-map-foreground [aria-label="Vælg station VAN"]',
        )!
        .click(),
    );
    expect(container.textContent).toContain("Antal medarbejdere");
    jest.mocked(postJson).mockResolvedValue({ scenarioId: "TEST" });
    await act(async () => button("Gem scenarie").click());
    expect(postJson).toHaveBeenCalledWith(
      "/api/v1/scenarios",
      token,
      expect.any(Function),
      expect.objectContaining({
        scenarioId: "TEST",
        patterns: [expect.objectContaining({ stops: ["VAN", "FL", "LIT"] })],
        stationRequirements: [expect.objectContaining({ station: "VAN" })],
      }),
    );
    expect(container.textContent).toContain("Scenarie oprettet");
  });
  it("handles missing and incomplete network data", async () => {
    const current = jest.mocked(useNetwork)();
    const retry = jest.fn();
    jest
      .mocked(useNetwork)
      .mockReturnValue({ network: null, error: "Ingen forbindelse", retry });
    await act(async () =>
      root.render(
        <ScenarioBuilder token={token} onUsers={onUsers} onLogout={onLogout} />,
      ),
    );
    await act(async () => button("Scenarier").click());
    await act(async () => button("Opret scenarie").click());
    await act(async () => button("M1 / M2").click());
    expect(container.textContent).toContain("Ingen forbindelse");
    await act(async () => button("Prøv igen").click());
    expect(retry).toHaveBeenCalled();
    await act(async () => button("Vælg linjegruppe").click());
    jest.mocked(useNetwork).mockReturnValue({
      ...current,
      network: { ...current.network, incomplete: true },
      error: null,
      retry,
    });
    await act(async () => button("M1 / M2").click());
    expect(container.textContent).toContain("Metronetværket er ufuldstændigt");
    await act(async () => button("Prøv igen").click());
    await act(async () => button("Vælg linjegruppe").click());
    expect(retry).toHaveBeenCalledTimes(2);
  });
  it("selects every stop, clears a selection, cancels and removes a line", async () => {
    await act(async () =>
      root.render(
        <ScenarioBuilder token={token} onUsers={onUsers} onLogout={onLogout} />,
      ),
    );
    await act(async () => button("Scenarier").click());
    await act(async () => button("Opret scenarie").click());
    await act(async () => button("M1 / M2").click());
    await input("Scenarie-ID", "TEST");
    await input("Scenarienavn", "Test");
    await act(async () => button("Opret linje").click());
    await act(async () =>
      container
        .querySelector<HTMLButtonElement>(
          '.admin-map-foreground [aria-label="Vælg station VAN"]',
        )!
        .click(),
    );
    await act(async () =>
      container
        .querySelector<HTMLButtonElement>(
          '.admin-map-foreground [aria-label="Vælg station LIT"]',
        )!
        .click(),
    );
    await act(async () => button("Vælg alle").click());
    expect(container.textContent).toContain("3 stationer valgt");
    await act(async () => button("Ryd valg").click());
    expect(container.textContent).toContain("Vælg linjens startstation");
    await act(async () => button("Annuller").click());
    await act(async () => button("Opret linje").click());
    await act(async () =>
      container
        .querySelector<HTMLButtonElement>(
          '.admin-map-foreground [aria-label="Vælg station VAN"]',
        )!
        .click(),
    );
    await act(async () =>
      container
        .querySelector<HTMLButtonElement>(
          '.admin-map-foreground [aria-label="Vælg station FL"]',
        )!
        .click(),
    );
    await input("DID", "D");
    await input("Maksimalt antal tog", "2");
    await act(async () => button("Tilføj linje").click());
    await act(async () => button("Fjern").click());
    expect(container.textContent).toContain("Ingen linjer oprettet endnu");
    await act(async () => button("Vælg linjegruppe").click());
    expect(container.textContent).toContain(
      "Vil du forlade scenariet? Dine ændringer bliver slettet.",
    );
    await act(async () => button("Annuller").click());
    expect(container.textContent).not.toContain("Vil du forlade scenariet?");
    expect(container.textContent).toContain("Linjegruppe: M1/M2");
    expect(
      [...container.querySelectorAll("label")]
        .find((label) => label.textContent?.includes("Scenarienavn"))
        ?.querySelector("input")?.value,
    ).toBe("Test");
    await act(async () => button("Vælg linjegruppe").click());
    await act(async () => button("Forlad scenariet").click());
    expect(container.textContent).toContain("Vælg linjegruppe");
    await act(async () => button("M1 / M2").click());
    expect(
      [...container.querySelectorAll("label")]
        .find((label) => label.textContent?.includes("Scenarienavn"))
        ?.querySelector("input")?.value,
    ).toBe("");
  });
  it("closes the M3 ring from the map controls", async () => {
    await act(async () =>
      root.render(
        <ScenarioBuilder token={token} onUsers={onUsers} onLogout={onLogout} />,
      ),
    );
    await act(async () => button("Scenarier").click());
    await act(async () => button("Opret scenarie").click());
    await act(async () => button("M3 / M4").click());
    const ring = getLines()
      .find((line) => line.name === "M3")!
      .connections.map(([station]) => station);
    for (const station of ring)
      await act(async () =>
        container
          .querySelector<HTMLButtonElement>(
            `.admin-map-foreground [aria-label="Vælg station ${station}"]`,
          )!
          .click(),
      );
    await act(async () => button("Luk M3-ringen").click());
    expect(container.textContent).toContain(`${ring.length} stationer valgt`);
  });
  it("closes the M3 ring from a few stations spread around it", async () => {
    await act(async () =>
      root.render(
        <ScenarioBuilder token={token} onUsers={onUsers} onLogout={onLogout} />,
      ),
    );
    await act(async () => button("Scenarier").click());
    await act(async () => button("Opret scenarie").click());
    await act(async () => button("M3 / M4").click());
    const ring = getLines()
      .find((line) => line.name === "M3")!
      .connections.map(([station]) => station);
    const pick = [0, 4, 9, 13].map((index) => ring[index]);
    for (const station of pick.slice(0, 2))
      await act(async () =>
        container
          .querySelector<HTMLButtonElement>(
            `.admin-map-foreground [aria-label="Vælg station ${station}"]`,
          )!
          .click(),
      );
    expect(container.textContent).not.toContain("Luk M3-ringen");
    for (const station of pick.slice(2))
      await act(async () =>
        container
          .querySelector<HTMLButtonElement>(
            `.admin-map-foreground [aria-label="Vælg station ${station}"]`,
          )!
          .click(),
      );
    await act(async () => button("Luk M3-ringen").click());
    expect(container.textContent).toContain("4 stationer valgt");
    expect(container.textContent).not.toContain("Luk M3-ringen");
  });
  it("opens user administration from the integrated admin dashboard and returns", async () => {
    await act(async () =>
      root.render(<AdminDashboard token={token} onLogout={onLogout} />),
    );
    await act(async () => button("Brugere").click());
    expect(container.textContent).toContain("Brugeradministration");
    await act(async () => button("Tilbage").click());
    expect(container.textContent).toContain("Scenarier");
  });
  it("opens the activity log from the integrated admin dashboard and returns", async () => {
    await act(async () =>
      root.render(<AdminDashboard token={token} onLogout={onLogout} />),
    );
    await act(async () => button("Aktivitetslog").click());
    expect(container.querySelector("h1")?.textContent).toBe("Aktivitetslog");
    await act(async () => button("Tilbage").click());
    expect(container.querySelector("h1")?.textContent).toBe("Admin");
  });
  it("asks before signing out with an unfinished scenario", async () => {
    await act(async () =>
      root.render(
        <ScenarioBuilder token={token} onUsers={onUsers} onLogout={onLogout} />,
      ),
    );
    await act(async () => button("Scenarier").click());
    await act(async () => button("Opret scenarie").click());
    await act(async () => button("M1 / M2").click());
    await input("Scenarienavn", "Udkast");
    await act(async () => button("Log ud").click());
    await act(async () => button("Annuller").click());
    expect(onLogout).not.toHaveBeenCalled();
    expect(container.textContent).toContain("Linjegruppe: M1/M2");
    await act(async () => button("Log ud").click());
    await act(async () => button("Forlad scenariet").click());
    expect(onLogout).toHaveBeenCalledTimes(1);
  });
  it("keeps access to user management and sign out", async () => {
    await act(async () =>
      root.render(
        <ScenarioBuilder token={token} onUsers={onUsers} onLogout={onLogout} />,
      ),
    );
    await act(async () => button("Brugere").click());
    await act(async () => button("Log ud").click());
    expect(onUsers).toHaveBeenCalledTimes(1);
    expect(onLogout).toHaveBeenCalledTimes(1);
  });
});
