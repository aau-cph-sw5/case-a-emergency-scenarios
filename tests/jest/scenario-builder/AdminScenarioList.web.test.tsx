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
import { AdminScenarioList } from "../../../src/web/scenario-builder/AdminScenarioList";

jest.mock("../../../src/shared/map/MapRenderer", () => ({
  __esModule: true,
  default: () => null,
}));

const active = [
  { scenarioId: "S10", name: "Zulu", lineGroup: "M3_M4", currentVersion: "2" },
  { scenarioId: "S2", name: "Alpha" },
  { scenarioId: "S1", name: "Alpha" },
];
const deleted = [{ scenarioId: "OLD", name: "Old scenario" }];
const response = (body: unknown, status = 200) =>
  ({
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  }) as Response;

describe("admin scenario list", () => {
  let container: HTMLDivElement;
  let root: Root;
  let requests: jest.Mock<typeof fetch>;
  const onCreate = jest.fn();
  const props = {
    token: "admin-token",
    onCreate,
    onEdit: jest.fn(),
    loadingEdit: false,
    network: null,
  };
  const button = (text: string) =>
    [...container.querySelectorAll("button")].find(
      (item) => item.textContent?.trim() === text,
    )!;
  const action = (label: string) =>
    container.querySelector<HTMLButtonElement>(
      `button[aria-label="${label}"]`,
    )!;
  const names = () =>
    [...container.querySelectorAll(".admin-scenario-item-info strong")].map(
      (item) => item.textContent,
    );
  async function mount() {
    await act(async () => root.render(<AdminScenarioList {...props} />));
  }
  async function search(value: string) {
    const input = container.querySelector<HTMLInputElement>(
      'input[type="search"]',
    )!;
    const setter = Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value",
    )!.set!;
    await act(async () => {
      setter.call(input, value);
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
  }
  beforeEach(() => {
    (
      globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    requests = jest
      .fn<typeof fetch>()
      .mockImplementation(async (url) =>
        response(String(url).includes("deleted-scenarios") ? deleted : active),
      );
    globalThis.fetch = requests;
    onCreate.mockReset();
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
  });
  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
    jest.restoreAllMocks();
  });

  it("loads, sorts and searches scenarios, and opens creation", async () => {
    await mount();
    expect(requests).toHaveBeenCalledWith(
      "/api/v1/scenarios",
      expect.objectContaining({
        headers: { Authorization: "Bearer admin-token" },
      }),
    );
    expect(names()).toEqual(["Alpha", "Alpha", "Zulu"]);
    expect(container.textContent).toContain("Linjegruppe: M3/M4");
    expect(container.textContent).toContain("Version: 2");
    await search(" s10 ");
    expect(names()).toEqual(["Zulu"]);
    expect(container.textContent).toContain("1 af 3 scenarier");
    await search("missing");
    expect(container.textContent).toContain(
      "Ingen scenarier matcher din søgning.",
    );
    await act(async () => button("Opret scenarie").click());
    expect(onCreate).toHaveBeenCalledTimes(1);
  });

  it("cancels deletion and removes a confirmed scenario", async () => {
    const confirm = jest
      .spyOn(window, "confirm")
      .mockReturnValueOnce(false)
      .mockReturnValue(true);
    await mount();
    await act(async () => action("Slet scenarie Zulu").click());
    expect(requests).toHaveBeenCalledTimes(1);
    await act(async () => action("Slet scenarie Zulu").click());
    expect(confirm).toHaveBeenCalledWith("Vil du slette scenariet Zulu?");
    expect(requests).toHaveBeenCalledWith("/api/v1/scenarios/S10", {
      method: "DELETE",
      headers: { Authorization: "Bearer admin-token" },
    });
    expect(names()).toEqual(["Alpha", "Alpha"]);
  });

  it("reports active and failed deletion without removing the scenario", async () => {
    jest.spyOn(window, "confirm").mockReturnValue(true);
    await mount();
    requests
      .mockResolvedValueOnce(response({}, 409))
      .mockRejectedValueOnce(new Error("offline"));
    await act(async () => action("Slet scenarie Zulu").click());
    expect(container.textContent).toContain(
      "Et aktivt scenarie kan ikke slettes.",
    );
    expect(names()).toContain("Zulu");
    await act(async () => action("Slet scenarie Zulu").click());
    expect(container.textContent).toContain(
      "Scenariet kunne ikke slettes. Prøv igen.",
    );
    expect(names()).toContain("Zulu");
  });

  it("shows deleted scenarios and restores one", async () => {
    await mount();
    await act(async () => button("Slettede scenarier").click());
    expect(names()).toEqual(["Old scenario"]);
    requests.mockResolvedValueOnce(response({}));
    await act(async () => action("Gendan scenarie Old scenario").click());
    expect(requests).toHaveBeenCalledWith("/api/v1/scenarios/OLD/restore", {
      method: "POST",
      headers: { Authorization: "Bearer admin-token" },
    });
    expect(container.textContent).toContain("Ingen slettede scenarier.");
    await act(async () => button("Scenarier").click());
    expect(names()).toEqual(["Alpha", "Alpha", "Zulu"]);
  });

  it("reports restore errors and retains the deleted scenario", async () => {
    await mount();
    await act(async () => button("Slettede scenarier").click());
    requests.mockResolvedValueOnce(response({}, 500));
    await act(async () => action("Gendan scenarie Old scenario").click());
    expect(container.textContent).toContain(
      "Scenariet kunne ikke gendannes. Prøv igen.",
    );
    expect(names()).toEqual(["Old scenario"]);
  });

  it("shows an error if the scenario list cannot be loaded", async () => {
    requests.mockRejectedValueOnce(new Error("offline"));
    await mount();
    expect(container.textContent).toContain(
      "Ingen forbindelse til serveren. Prøv igen.",
    );
  });
});
