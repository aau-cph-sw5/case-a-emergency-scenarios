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
import { IncidentTimeline } from "../../web/src/components/IncidentTimeline";
import type { IncidentEvents } from "../../shared/types/v1/incident-events";
import type { ScenarioState } from "../../shared/types/v1/scenario-state";

jest.mock("../../web/src/components/AnalystSections.css", () => ({}));

// Tests for the incident timeline on the analyst page (MET-A-024).
const incident: ScenarioState = {
  activationId: 1,
  scenarioId: "DEMO-001",
  startedAt: "2026-11-01T10:00:00Z",
  endedAt: "2026-11-01T10:30:00Z",
  status: "CLOSED",
  actor: "1",
  sequence: 1,
  deployments: [],
  lineGroup: "M1_M2",
};

// One event of the incident. The fields the timeline does not show are
// filled in with fixed values.
function event(
  sequence: number,
  type: string,
  actorRole: string | null,
  payload: Record<string, unknown>,
  serverTime: string,
): IncidentEvents[number] {
  return {
    id: String(sequence),
    sequence,
    type,
    schemaVersion: 1,
    actorType: actorRole === null ? "SYSTEM" : "USER",
    actorId: "1",
    actorRole,
    subjectType: "activation",
    subjectId: "1",
    activationId: "1",
    line: "M1_M2",
    payload,
    serverTime,
    clientTime: null,
  };
}

const fourEvents: IncidentEvents = [
  event(1, "SCENARIO_ACTIVATED", "OPERATOR", {}, "2026-11-01T10:00:00Z"),
  event(
    2,
    "POSITION_REPORTED",
    "STEWARD",
    { stationId: "Station A", event: "ARRIVED", taskDone: false },
    "2026-11-01T10:10:00Z",
  ),
  event(
    3,
    "ANNOUNCEMENT_SENT",
    "OPERATOR",
    { text: "Husk veste" },
    "2026-11-01T10:20:00Z",
  ),
  event(4, "SCENARIO_STOOD_DOWN", "OPERATOR", {}, "2026-11-01T10:30:00Z"),
];

const fetchMock = jest.fn<typeof fetch>();
let container: HTMLDivElement;
let root: Root;
let events: IncidentEvents;

function response(body: unknown) {
  return { ok: true, status: 200, json: async () => body } as Response;
}

function button(text: string) {
  return [...container.querySelectorAll("button")].find((element) =>
    element.textContent?.includes(text),
  )!;
}

// Shows the timeline and chooses the incident in the list.
async function showIncident() {
  await act(async () => root.render(<IncidentTimeline token="token" />));
  await act(async () => button("DEMO-001").click());
}

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  fetchMock.mockReset();
  fetchMock.mockImplementation(async (path) => {
    if (path === "/api/v1/activations") return response([incident]);
    if (path === "/api/v1/activations/1/events") return response(events);
    throw new Error(`Unexpected request: ${String(path)}`);
  });
  globalThis.fetch = fetchMock;
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
});

describe("incident timeline", () => {
  it("shows the events of the chosen incident in order", async () => {
    events = fourEvents;
    await showIncident();
    // .* means "anything in between", so the texts must come in this order.
    expect(container.textContent).toMatch(
      /Scenarie aktiveret.*Ankommet.*Station A.*Fælles meddelelse sendt.*Scenarie afsluttet/,
    );
  });

  it("keeps the events when the chosen incident is clicked again", async () => {
    events = fourEvents;
    await showIncident();
    await act(async () => button("DEMO-001").click());
    expect(container.textContent).toContain("Scenarie aktiveret");
    expect(button("DEMO-001").getAttribute("aria-pressed")).toBe("true");
  });

  it("shows who wrote a station message", async () => {
    events = [
      event(
        1,
        "STATION_MESSAGE_WRITTEN",
        null,
        { station: "Station A", sender: "STATION", text: "Vi mangler veste" },
        "2026-11-01T10:05:00Z",
      ),
      event(
        2,
        "STATION_MESSAGE_WRITTEN",
        null,
        { station: "Station A", sender: "CONTROL_ROOM", text: "De er på vej" },
        "2026-11-01T10:06:00Z",
      ),
    ];
    await showIncident();
    expect(container.textContent).toMatch(
      /Besked fra Station A.*Steward.*Besked til Station A.*Operatør/,
    );
  });

  it("shows the text of a chosen message under Detaljer", async () => {
    events = fourEvents;
    await showIncident();
    const details = container.querySelector('[aria-label="Detaljer"]')!;
    expect(details.textContent).not.toContain("Husk veste");
    await act(async () => button("Fælles meddelelse sendt").click());
    expect(details.textContent).toContain("Husk veste");
  });

  it("shows an incident without events as empty, not as an error", async () => {
    events = [];
    await showIncident();
    expect(container.textContent).toContain("Ingen hændelser registreret.");
  });
});
