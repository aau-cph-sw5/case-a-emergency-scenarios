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
import { AnalystDashboard } from "../../web/src/AnalystDashboard";
import { ApiError } from "../../web/src/get-json";
import type { Incident, IncidentEvent } from "../../web/src/incidents";
import { fetchIncidentEvents, fetchIncidents } from "../../web/src/incidents";
import { useNetwork } from "../../web/src/data/useNetwork";
import { deferred } from "../helpers/deferred";
import { makeIncidentEvent } from "../helpers/incident-events";

jest.mock("../../web/src/components/OperatorSections.css", () => ({}));
jest.mock("../../web/src/AnalystDashboard.css", () => ({}));
jest.mock("../../web/src/incidents", () => {
  const actual = jest.requireActual<typeof import("../../web/src/incidents")>(
    "../../web/src/incidents",
  );
  return {
    ...actual,
    fetchIncidents: jest.fn(),
    fetchIncidentEvents: jest.fn(),
  };
});
jest.mock("../../web/src/data/useNetwork", () => ({
  useNetwork: jest.fn(),
}));

const onLogout = jest.fn<() => void>();
let container: HTMLDivElement;
let root: Root;

const closedIncident: Incident = {
  activationId: 11,
  scenarioId: "DEMO-001",
  scenarioName: "Signalfejl ved Kongens Nytorv",
  scenarioVersionId: 2,
  lineGroup: "M1_M2",
  startedAt: "2026-07-14T22:30:00.000Z",
  endedAt: "2026-07-14T23:15:00.000Z",
  status: "CLOSED",
};

const activeIncident: Incident = {
  activationId: 12,
  scenarioId: "DEMO-002",
  scenarioName: "Strømsvigt Cityringen",
  scenarioVersionId: 1,
  lineGroup: "M3_M4",
  startedAt: "2026-01-15T22:30:00.000Z",
  endedAt: null,
  status: "ACTIVE",
};

async function renderDashboard() {
  await act(async () => {
    root.render(<AnalystDashboard token="analyst-token" onLogout={onLogout} />);
  });
}

async function setInputValue(
  element: HTMLInputElement | HTMLSelectElement,
  value: string,
) {
  const proto =
    element instanceof HTMLSelectElement
      ? HTMLSelectElement.prototype
      : HTMLInputElement.prototype;
  await act(async () => {
    Object.getOwnPropertyDescriptor(proto, "value")!.set!.call(element, value);
    element.dispatchEvent(new Event("input", { bubbles: true }));
    element.dispatchEvent(new Event("change", { bubbles: true }));
  });
}

function buttonWithText(text: string): HTMLButtonElement {
  const button = [...container.querySelectorAll("button")].find(
    (item) => item.textContent === text,
  );
  if (!button) throw new Error(`Button "${text}" not found`);
  return button;
}

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  jest.resetAllMocks();
  jest.mocked(useNetwork).mockReturnValue({
    network: {
      stationNames: { KGS: "Kongens Nytorv", NOR: "Nørreport" },
      positions: {},
      lines: [],
      segments: [],
      incomplete: false,
      ringStations: [],
    },
    error: null,
    retry: jest.fn(),
  });
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  jest.restoreAllMocks();
});

describe("AnalystDashboard", () => {
  it("shows a loading status notice while fetching incidents", async () => {
    const pending = deferred<Incident[]>();
    jest.mocked(fetchIncidents).mockReturnValueOnce(pending.promise);

    await renderDashboard();
    const status = container.querySelector("[role=status]");
    expect(status?.textContent).toContain("Henter hændelser");
  });

  it("shows an error alert, retries loading incidents, and moves focus to the picker heading", async () => {
    const retryPending = deferred<Incident[]>();
    jest
      .mocked(fetchIncidents)
      .mockRejectedValueOnce(new ApiError("boom", 500))
      .mockReturnValueOnce(retryPending.promise);

    await renderDashboard();
    expect(container.querySelector("[role=alert]")?.textContent).toContain(
      "Serveren har et problem",
    );

    const retryButton = buttonWithText("Prøv igen");
    retryButton.focus();
    await act(async () => retryButton.click());
    expect(document.activeElement).toBe(
      container.querySelector("#analyst-picker-heading"),
    );

    await act(async () => retryPending.resolve([closedIncident]));
    expect(container.querySelector("[role=alert]")).toBeNull();
    expect(container.textContent).toContain("Signalfejl ved Kongens Nytorv");
    expect(document.activeElement).toBe(
      container.querySelector("#analyst-picker-heading"),
    );
  });

  it("shows an empty state when no incidents are returned", async () => {
    jest.mocked(fetchIncidents).mockResolvedValue([]);

    await renderDashboard();
    expect(container.textContent).toContain("Ingen hændelser registreret.");
    expect(container.querySelector("[role=alert]")).toBeNull();
  });

  it("renders populated incident rows with line group, Copenhagen timestamps, duration and active badge", async () => {
    jest
      .mocked(fetchIncidents)
      .mockResolvedValue([closedIncident, activeIncident]);

    await renderDashboard();
    expect(container.textContent).toContain("2 hændelser");
    expect(container.textContent).toContain("Signalfejl ved Kongens Nytorv");
    expect(container.textContent).toContain("M1/M2");
    expect(container.textContent).toContain("15.07.2026 00:30:00");
    expect(container.textContent).toContain("15.07.2026 01:15:00");
    expect(container.textContent).toContain("Varighed: 45 min.");
    expect(container.textContent).toContain("Strømsvigt Cityringen");
    expect(container.textContent).toContain("M3/M4");
    expect(container.textContent).toContain("I gang");
  });

  it("filters by line group and date range, blocks inverted dates, and resets filters", async () => {
    jest.mocked(fetchIncidents).mockResolvedValue([closedIncident]);
    await renderDashboard();

    await setInputValue(
      container.querySelector<HTMLSelectElement>("#analyst-line-group")!,
      "M1_M2",
    );
    expect(fetchIncidents).toHaveBeenLastCalledWith(
      "analyst-token",
      { lineGroup: "M1_M2" },
      expect.any(AbortSignal),
    );

    const fromInput =
      container.querySelector<HTMLInputElement>("#analyst-from")!;
    const toInput = container.querySelector<HTMLInputElement>("#analyst-to")!;
    await setInputValue(fromInput, "2026-07-15");
    await setInputValue(toInput, "2026-07-16");
    expect(fetchIncidents).toHaveBeenLastCalledWith(
      "analyst-token",
      { from: "2026-07-15", to: "2026-07-16", lineGroup: "M1_M2" },
      expect.any(AbortSignal),
    );

    const callsBeforeInvalid = jest.mocked(fetchIncidents).mock.calls.length;
    await setInputValue(toInput, "2026-07-10");
    expect(container.querySelector("[role=alert]")?.textContent).toContain(
      "Fra-dato må ikke ligge efter til-dato.",
    );
    expect(jest.mocked(fetchIncidents).mock.calls.length).toBe(
      callsBeforeInvalid,
    );

    await act(async () => buttonWithText("Nulstil filtre").click());
    expect(fromInput.value).toBe("");
    expect(toInput.value).toBe("");
    expect(fetchIncidents).toHaveBeenLastCalledWith(
      "analyst-token",
      {},
      expect.any(AbortSignal),
    );
  });

  it("renders timeline events with station names, device time, message text and steward privacy", async () => {
    jest.mocked(fetchIncidents).mockResolvedValue([closedIncident]);
    const events: IncidentEvent[] = [
      makeIncidentEvent({
        id: "e-1",
        sequence: 1,
        type: "POSITION_REPORTED",
        schemaVersion: 3,
        actorId: "steward-hidden-103",
        actorRole: "STEWARD",
        serverTime: "2026-07-14T22:35:00.000Z",
        clientTime: "2026-07-14T22:33:12.000Z",
        payload: { stationId: "NOR", taskDone: false, event: "EN_ROUTE" },
      }),
      makeIncidentEvent({
        id: "e-2",
        sequence: 2,
        type: "STATION_MESSAGE_WRITTEN",
        schemaVersion: 2,
        actorType: "SYSTEM",
        actorId: "station-thread",
        actorRole: null,
        serverTime: "2026-07-14T22:38:00.000Z",
        payload: {
          station: "KGS",
          sender: "STATION",
          text: "Alt roligt på perronen",
        },
      }),
    ];
    jest.mocked(fetchIncidentEvents).mockResolvedValue(events);

    await renderDashboard();
    const incidentButton = container.querySelector<HTMLButtonElement>(
      ".analyst-incident-option",
    )!;
    await act(async () => incidentButton.click());

    expect(fetchIncidentEvents).toHaveBeenCalledWith(
      "analyst-token",
      11,
      expect.any(AbortSignal),
    );
    expect(incidentButton.getAttribute("aria-pressed")).toBe("true");

    const rows = [...container.querySelectorAll(".analyst-event")];
    expect(rows).toHaveLength(2);
    expect(rows[0].textContent).toContain("På vej til Nørreport");
    // Same Copenhagen day as the incident start, so the rows show the clock only.
    expect(rows[0].querySelector(".analyst-server-time")?.textContent).toBe(
      "00:35:00",
    );
    expect(rows[0].querySelector(".analyst-client-time")?.textContent).toBe(
      "Enhedstid: 00:33:12",
    );
    expect(rows[1].textContent).toContain("Besked fra Kongens Nytorv");
    expect(rows[1].textContent).toContain("Alt roligt på perronen");
    expect(container.innerHTML).not.toContain("steward-hidden-103");
  });

  it("shows the date in a row only where the Copenhagen day changes", async () => {
    // Starts at 23:50 on 14 July, Copenhagen time, and runs past midnight.
    jest
      .mocked(fetchIncidents)
      .mockResolvedValue([
        { ...closedIncident, startedAt: "2026-07-14T21:50:00.000Z" },
      ]);
    const position = (
      id: string,
      sequence: number,
      serverTime: string,
      clientTime: string,
    ) =>
      makeIncidentEvent({
        id,
        sequence,
        type: "POSITION_REPORTED",
        schemaVersion: 3,
        actorRole: "STEWARD",
        serverTime,
        clientTime,
        payload: { stationId: "NOR", taskDone: false, event: "EN_ROUTE" },
      });
    jest
      .mocked(fetchIncidentEvents)
      .mockResolvedValue([
        position(
          "e-1",
          1,
          "2026-07-14T21:55:00.000Z",
          "2026-07-14T21:54:00.000Z",
        ),
        position(
          "e-2",
          2,
          "2026-07-14T22:05:00.000Z",
          "2026-07-14T21:59:30.000Z",
        ),
        position(
          "e-3",
          3,
          "2026-07-14T22:10:00.000Z",
          "2026-07-14T22:09:00.000Z",
        ),
      ]);

    await renderDashboard();
    await act(async () =>
      container
        .querySelector<HTMLButtonElement>(".analyst-incident-option")!
        .click(),
    );

    const times = [...container.querySelectorAll(".analyst-event")].map(
      (row) => [
        row.querySelector(".analyst-server-time")?.textContent,
        row.querySelector(".analyst-client-time time")?.textContent,
      ],
    );
    expect(times).toEqual([
      ["23:55:00", "23:54:00"],
      // Past midnight: a new day for the server time, and the device time is
      // still on the day before.
      ["15.07.2026 00:05:00", "14.07.2026 23:59:30"],
      ["00:10:00", "00:09:00"],
    ]);
  });

  it("renders an empty timeline as an empty state rather than an error", async () => {
    jest.mocked(fetchIncidents).mockResolvedValue([closedIncident]);
    jest.mocked(fetchIncidentEvents).mockResolvedValue([]);

    await renderDashboard();
    await act(async () =>
      container
        .querySelector<HTMLButtonElement>(".analyst-incident-option")!
        .click(),
    );

    expect(container.textContent).toContain(
      "Ingen hændelser registreret for denne hændelse.",
    );
    expect(container.querySelector("[role=alert]")).toBeNull();
  });

  it("shows timeline loading status, incident-specific 404 message, and keeps focus on the timeline heading on retry", async () => {
    const firstLoad = deferred<IncidentEvent[]>();
    const retryLoad = deferred<IncidentEvent[]>();
    jest.mocked(fetchIncidents).mockResolvedValue([closedIncident]);
    jest
      .mocked(fetchIncidentEvents)
      .mockReturnValueOnce(firstLoad.promise)
      .mockReturnValueOnce(retryLoad.promise);

    await renderDashboard();
    await act(async () =>
      container
        .querySelector<HTMLButtonElement>(".analyst-incident-option")!
        .click(),
    );

    expect(container.querySelector("[role=status]")?.textContent).toContain(
      "Henter tidslinje",
    );

    await act(async () => {
      firstLoad.reject(new ApiError("not found", 404));
    });
    expect(container.querySelector("[role=alert]")?.textContent).toContain(
      "Hændelsen findes ikke længere.",
    );

    const retryButton = buttonWithText("Prøv igen");
    retryButton.focus();
    await act(async () => retryButton.click());
    expect(document.activeElement).toBe(
      container.querySelector("#analyst-timeline-heading"),
    );

    await act(async () => retryLoad.resolve([]));
    expect(container.textContent).toContain(
      "Ingen hændelser registreret for denne hændelse.",
    );
    expect(document.activeElement).toBe(
      container.querySelector("#analyst-timeline-heading"),
    );
  });

  it("keeps the selected timeline open without refetching when filters change", async () => {
    jest
      .mocked(fetchIncidents)
      .mockResolvedValueOnce([closedIncident, activeIncident])
      .mockResolvedValueOnce([activeIncident]);
    jest
      .mocked(fetchIncidentEvents)
      .mockResolvedValue([makeIncidentEvent({ id: "e-closed" })]);

    await renderDashboard();
    const firstOption = container.querySelectorAll<HTMLButtonElement>(
      ".analyst-incident-option",
    )[0];
    await act(async () => firstOption.click());
    expect(fetchIncidentEvents).toHaveBeenCalledTimes(1);
    expect(
      container.querySelector("#analyst-timeline-heading")?.textContent,
    ).toBe("Signalfejl ved Kongens Nytorv");

    await setInputValue(
      container.querySelector<HTMLSelectElement>("#analyst-line-group")!,
      "M3_M4",
    );

    expect(fetchIncidentEvents).toHaveBeenCalledTimes(1);
    expect(
      container.querySelector("#analyst-timeline-heading")?.textContent,
    ).toBe("Signalfejl ved Kongens Nytorv");
    expect(container.querySelectorAll(".analyst-event")).toHaveLength(1);
  });

  it("shows a static snapshot note for active incidents and keeps focus on the reload button while reloading", async () => {
    const reloadPending = deferred<IncidentEvent[]>();
    jest
      .mocked(fetchIncidents)
      .mockResolvedValue([closedIncident, activeIncident]);
    jest
      .mocked(fetchIncidentEvents)
      .mockResolvedValueOnce([
        makeIncidentEvent({ id: "e-closed", type: "SCENARIO_ACTIVATED" }),
      ])
      .mockResolvedValueOnce([
        makeIncidentEvent({ id: "e-active-1", type: "SCENARIO_ACTIVATED" }),
      ])
      .mockReturnValueOnce(reloadPending.promise);

    await renderDashboard();
    const options = container.querySelectorAll<HTMLButtonElement>(
      ".analyst-incident-option",
    );

    await act(async () => options[0].click());
    expect(container.textContent).not.toContain("Opdatér tidslinje");

    await act(async () => options[1].click());
    expect(container.textContent).toContain("Hændelsen er stadig i gang.");
    expect(container.querySelectorAll("[role=status]")).toHaveLength(0);
    expect(container.querySelectorAll(".analyst-event")).toHaveLength(1);

    const reloadButton = buttonWithText("Opdatér tidslinje");
    reloadButton.focus();
    await act(async () => reloadButton.click());

    // Focus stays on the reload button during loading and repeat clicks are ignored.
    expect(document.activeElement).toBe(reloadButton);
    expect(reloadButton.disabled).toBe(false);
    expect(reloadButton.getAttribute("aria-disabled")).toBe("true");
    const statusRegions = [...container.querySelectorAll("[role=status]")];
    expect(statusRegions).toHaveLength(1);
    expect(statusRegions[0].textContent).toContain("Henter tidslinje");

    await act(async () => reloadButton.click());
    expect(fetchIncidentEvents).toHaveBeenCalledTimes(3);

    await act(async () =>
      reloadPending.resolve([
        makeIncidentEvent({ id: "e-active-1", type: "SCENARIO_ACTIVATED" }),
        makeIncidentEvent({
          id: "e-active-2",
          sequence: 2,
          type: "ANNOUNCEMENT_SENT",
          payload: { text: "Ny opdatering" },
        }),
      ]),
    );
    expect(document.activeElement).toBe(reloadButton);
    expect(reloadButton.getAttribute("aria-disabled")).toBeNull();
    expect(container.querySelectorAll(".analyst-event")).toHaveLength(2);
    expect(container.textContent).toContain("Ny opdatering");
  });

  it("reloads the timeline and removes the snapshot note when an active incident ends", async () => {
    const endedIncident: Incident = {
      ...activeIncident,
      endedAt: "2026-01-15T23:00:00.000Z",
      status: "CLOSED",
    };
    jest
      .mocked(fetchIncidents)
      .mockResolvedValueOnce([activeIncident])
      .mockResolvedValueOnce([endedIncident]);
    jest
      .mocked(fetchIncidentEvents)
      .mockResolvedValueOnce([
        makeIncidentEvent({ id: "e-1", type: "SCENARIO_ACTIVATED" }),
      ])
      .mockResolvedValueOnce([
        makeIncidentEvent({ id: "e-1", type: "SCENARIO_ACTIVATED" }),
        makeIncidentEvent({
          id: "e-2",
          sequence: 2,
          type: "SCENARIO_STOOD_DOWN",
          serverTime: "2026-01-15T23:00:00.000Z",
        }),
      ]);

    await renderDashboard();
    await act(async () =>
      container
        .querySelector<HTMLButtonElement>(".analyst-incident-option")!
        .click(),
    );
    expect(container.textContent).toContain("Opdatér tidslinje");
    expect(container.querySelectorAll(".analyst-event")).toHaveLength(1);

    // Filtering reloads the incident list with the incident now CLOSED.
    await setInputValue(
      container.querySelector<HTMLSelectElement>("#analyst-line-group")!,
      "M3_M4",
    );

    expect(fetchIncidentEvents).toHaveBeenCalledTimes(2);
    expect(container.textContent).not.toContain("Opdatér tidslinje");
    expect(container.textContent).toContain("Scenarie deaktiveret");
    expect(container.querySelectorAll(".analyst-event")).toHaveLength(2);
  });

  it("scrolls the timeline heading into view on narrow screens, including when tapping the selected row again", async () => {
    const scrollIntoView = jest.fn();
    const originalScrollIntoView = Element.prototype.scrollIntoView;
    const originalMatchMedia = window.matchMedia;
    Element.prototype.scrollIntoView = scrollIntoView;
    let narrow = true;
    window.matchMedia = jest.fn((query: string) => ({
      matches: narrow && query === "(max-width: 960px)",
      media: query,
      onchange: null,
      addListener: jest.fn(),
      removeListener: jest.fn(),
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
      dispatchEvent: jest.fn(() => false),
    })) as typeof window.matchMedia;

    try {
      jest
        .mocked(fetchIncidents)
        .mockResolvedValue([closedIncident, activeIncident]);
      jest.mocked(fetchIncidentEvents).mockResolvedValue([]);

      await renderDashboard();
      expect(scrollIntoView).not.toHaveBeenCalled();

      const options = container.querySelectorAll<HTMLButtonElement>(
        ".analyst-incident-option",
      );
      await act(async () => options[0].click());
      expect(scrollIntoView).toHaveBeenCalledTimes(1);
      expect(scrollIntoView.mock.contexts[0]).toBe(
        container.querySelector("#analyst-timeline-heading"),
      );

      // Tapping the already selected row scrolls again without refetching.
      await act(async () => options[0].click());
      expect(scrollIntoView).toHaveBeenCalledTimes(2);
      expect(fetchIncidentEvents).toHaveBeenCalledTimes(1);

      narrow = false;
      await act(async () => options[1].click());
      expect(scrollIntoView).toHaveBeenCalledTimes(2);
    } finally {
      Element.prototype.scrollIntoView = originalScrollIntoView;
      window.matchMedia = originalMatchMedia;
    }
  });
});
