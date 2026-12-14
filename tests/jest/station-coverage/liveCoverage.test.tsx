import {
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";
import { afterEach, describe, expect, it, jest } from "@jest/globals";
import type { Scenario } from "../../../src/shared/types/v1/scenario";
import type { ScenarioState } from "../../../src/shared/types/v1/scenario-state";
import { LiveCoverage } from "../../../src/web/station-coverage/LiveCoverage";
import { LiveDataContext, type LiveData } from "../../../src/web/data/liveData";

const scenario: Scenario = {
  scenarioId: "TEST-001",
  name: "Coverage test",
  currentVersion: "1",
  versions: [
    {
      version: "1",
      revision: "Test revision",
      operatingPlan: { name: "Test plan", patterns: [] },
      stationRequirements: [
        { station: "Station A", placement: "Platform", minimumStaffing: 2 },
      ],
    },
  ],
};

function activation(deployments: ScenarioState["deployments"]): ScenarioState {
  return {
    activationId: 1,
    scenarioId: "TEST-001",
    startedAt: "2026-10-29T12:00:00Z",
    status: "ACTIVE",
    actor: "operator-test",
    sequence: 1,
    deployments,
  };
}

// The data layer as LiveDataProvider would hand it out, without a server.
function withLive(live: Partial<LiveData>, token?: string) {
  const value = {
    live: {
      activations: [],
      scenarios: [],
      isConnected: true,
      isLoading: false,
      lastUpdatedAt: null,
      error: null,
      scenariosError: null,
      reloadScenarios: () => {},
      ...live,
    },
    loadScenario: async () => scenario,
  };
  return (
    <LiveDataContext value={value}>
      <LiveCoverage token={token} />
    </LiveDataContext>
  );
}

describe("LiveCoverage", () => {
  it("says so when no scenario is active", () => {
    render(withLive({ activations: [] }));

    expect(screen.getByText("Intet aktivt scenarie.")).toBeTruthy();
  });

  it("updates the station when the data layer receives new activations", async () => {
    const view = render(
      withLive({
        activations: [
          activation([{ fulfills: "Station A", status: "PENDING" }]),
        ],
      }),
    );
    // Two needed, one on the way: one yellow cell and one red.
    expect(await screen.findByText("af 1 stationer dækket")).toBeTruthy();
    expect(screen.getAllByTestId("station-slot-PENDING")).toHaveLength(1);
    expect(screen.getAllByTestId("station-slot-UNMANNED")).toHaveLength(1);

    view.rerender(
      withLive({
        activations: [
          activation([
            { fulfills: "Station A", status: "MANNED" },
            { fulfills: "Station A", status: "MANNED" },
          ]),
        ],
      }),
    );
    expect(await screen.findAllByTestId("station-slot-MANNED")).toHaveLength(2);
    expect(screen.getByTestId("coverage-cell-covered")).toBeTruthy();
  });

  it("says that coverage may be out of date while the socket is down", async () => {
    render(withLive({ activations: [activation([])], isConnected: false }));

    expect(
      await screen.findByText(
        "Forbindelsen er afbrudt. Informationen kan være forældet.",
      ),
    ).toBeTruthy();
  });

  it("says that coverage may be out of date when a reload fails while connected", async () => {
    render(
      withLive({
        activations: [activation([])],
        isConnected: true,
        error: "Serverfejl",
      }),
    );

    expect(
      await screen.findByText(
        "Kunne ikke opdatere: Serverfejl. Informationen kan være forældet.",
      ),
    ).toBeTruthy();
  });

  it("shows the error instead of no active scenario when the first load fails", () => {
    render(withLive({ activations: [], error: "Serverfejl" }));

    expect(
      screen.getByText("Kunne ikke hente dækning: Serverfejl"),
    ).toBeTruthy();
    expect(screen.queryByText("Intet aktivt scenarie.")).toBeNull();
  });

  describe("required staffing (#541)", () => {
    const originalFetch = globalThis.fetch;
    afterEach(() => {
      globalThis.fetch = originalFetch;
      jest.restoreAllMocks();
    });

    it("uses what the server says the station requires now", async () => {
      render(
        withLive({
          activations: [
            {
              ...activation([{ fulfills: "Station A", status: "MANNED" }]),
              staffing: [{ station: "Station A", required: 3 }],
            },
          ],
        }),
      );
      // Three required instead of the scenario's two: one green, two red.
      expect(
        await screen.findAllByTestId("station-slot-UNMANNED"),
      ).toHaveLength(2);
      expect(screen.getAllByTestId("station-slot-MANNED")).toHaveLength(1);
      // No token, no buttons.
      expect(screen.queryByTestId("staffing-stepper")).toBeNull();
    });

    it("sends the new number when the operator presses plus", async () => {
      const fetchMock = jest.fn<typeof fetch>(
        async () =>
          new Response(JSON.stringify(activation([])), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          }),
      );
      globalThis.fetch = fetchMock;
      render(
        withLive(
          {
            activations: [
              {
                ...activation([]),
                staffing: [{ station: "Station A", required: 2 }],
              },
            ],
          },
          "operator-token",
        ),
      );
      fireEvent.press(
        await screen.findByLabelText("Flere stewards på Station A"),
      );

      await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
      const [path, init] = fetchMock.mock.calls[0];
      expect(path).toBe("/api/v1/activations/1/staffing/Station%20A");
      expect(init?.method).toBe("PUT");
      expect(JSON.parse(String(init?.body))).toEqual({ required: 3 });
      expect((init?.headers as Record<string, string>).Authorization).toBe(
        "Bearer operator-token",
      );
    });

    it("says so when the server refuses the change", async () => {
      globalThis.fetch = jest.fn<typeof fetch>(
        async () =>
          new Response(
            JSON.stringify({ error: { code: "E1003", message: "stood down" } }),
            { status: 409, headers: { "Content-Type": "application/json" } },
          ),
      );
      jest.spyOn(console, "error").mockImplementation(() => {});
      render(withLive({ activations: [activation([])] }, "operator-token"));
      fireEvent.press(
        await screen.findByLabelText("Færre stewards på Station A"),
      );

      expect(
        await screen.findByText("Kunne ikke ændre bemandingen. Prøv igen."),
      ).toBeTruthy();
    });
  });
});
