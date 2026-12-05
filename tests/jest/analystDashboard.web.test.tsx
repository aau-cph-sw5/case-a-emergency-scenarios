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
import type { Incident } from "../../web/src/incidents";
import { fetchIncidents } from "../../web/src/incidents";
import { deferred } from "../helpers/deferred";

jest.mock("../../web/src/components/OperatorSections.css", () => ({}));
jest.mock("../../web/src/AnalystDashboard.css", () => ({}));
jest.mock("../../web/src/incidents", () => {
  const actual = jest.requireActual<typeof import("../../web/src/incidents")>(
    "../../web/src/incidents",
  );
  return {
    ...actual,
    fetchIncidents: jest.fn(),
  };
});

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

  it("renders populated incident rows and marks a selected row", async () => {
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
    expect(container.textContent).toContain("Vælg en hændelse");

    const firstRow = container.querySelector<HTMLButtonElement>(
      ".analyst-incident-option",
    )!;
    await act(async () => firstRow.click());
    expect(firstRow.getAttribute("aria-pressed")).toBe("true");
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
});
