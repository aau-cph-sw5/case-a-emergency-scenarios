import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { AppState } from "react-native";
import activeState from "../../../fixtures/v1/scenario-state.json";
import scenario from "../../../fixtures/v1/scenarios/DEMO-001.json";
import {
  StewardView,
  fullMessage,
  supersededMessage,
} from "../../../src/mobile/steward/StewardView";
import { RETRY_DELAYS_MS } from "../../../src/mobile/offline/queue-delivery";
import { queuePositionReport } from "../../../src/mobile/positions/offline/queue-position-report";
import { positionReportDelivery } from "../../../src/mobile/positions/offline/position-report-delivery-instance";
import {
  lastReadMessageId,
  markStationChatRead,
} from "../../../src/mobile/chat/offline/station-chat-read";
import {
  notifyStationMessagesChanged,
  stationMessageDelivery,
  stationMessageQueueStore,
} from "../../../src/mobile/chat/offline/station-message-store";
import { buildSnapshot } from "../../../src/mobile/offline/scenario-snapshot";
import type { Scenario } from "../../../src/shared/types/v1/scenario";
import type { ScenarioState } from "../../../src/shared/types/v1/scenario-state";

// Choosing a station is a tap on its row and the yellow BEKRÆFT slide (#376).
// Each step is its own act, so the screen has the new state before the next.
async function chooseStation(station: string) {
  await act(async () => {
    fireEvent.press(screen.getByLabelText(`Vælg ${station}`));
  });
  await act(async () => {
    fireEvent(screen.getByTestId("slide-to-confirm"), "accessibilityAction", {
      nativeEvent: { actionName: "activate" },
    });
  });
}

jest.mock("@react-native-async-storage/async-storage", () =>
  require("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);
jest.mock(
  "react-native-safe-area-context",
  () => require("react-native-safe-area-context/jest/mock").default,
);
jest.mock("../../../src/mobile/socket", () => ({
  socket: { connected: false, on: jest.fn(), off: jest.fn() },
}));
jest.mock("../../../src/shared/socket/useSocketState", () => ({
  useSocketState: () => ({ isConnected: false, messages: [] }),
}));
jest.mock(
  "../../../src/mobile/positions/offline/position-report-delivery-instance",
  () => ({
    positionReportDelivery: { flush: jest.fn() },
  }),
);
const mockMessageListeners = new Set<(result: unknown) => void>();
jest.mock("../../../src/mobile/chat/offline/station-message-store", () => ({
  stationMessageDelivery: { flush: jest.fn() },
  stationMessageQueueStore: {
    discardEndedRejections: jest.fn(),
    getPending: jest.fn(async () => []),
    getRejected: jest.fn(async () => []),
  },
  onStationMessagesChanged: (listener: (result: unknown) => void) => {
    mockMessageListeners.add(listener);
    return () => {
      mockMessageListeners.delete(listener);
    };
  },
  notifyStationMessagesChanged: jest.fn((result: unknown = null) => {
    for (const listener of mockMessageListeners) listener(result);
  }),
}));
jest.mock(
  "../../../src/mobile/positions/offline/queue-position-report",
  () => ({
    queuePositionReport: jest.fn(),
  }),
);
jest.mock("../../../src/mobile/offline/use-active-scenario", () => ({
  useActiveScenario: jest.fn(),
}));

const { useActiveScenario } = jest.requireMock(
  "../../../src/mobile/offline/use-active-scenario",
) as { useActiveScenario: jest.Mock };
const flush = jest.mocked(positionReportDelivery.flush);
const flushMessages = jest.mocked(stationMessageDelivery.flush);
const discardEnded = jest.mocked(
  stationMessageQueueStore.discardEndedRejections,
);
const noMessagesSent = {
  delivered: [],
  rejected: 0,
  pending: 0,
  blocked: false,
};
const queue = jest.mocked(queuePositionReport);
const nothingSent = {
  acknowledged: 0,
  rejected: 0,
  pending: 0,
  superseded: [],
  full: [],
};

const queued = {
  id: "report-1",
  userId: "7",
  station: "Station B",
  reportedAt: "2026-11-06T08:00:00Z",
  scenarioId: "DEMO-001",
  activationId: 1,
};

beforeEach(async () => {
  await AsyncStorage.clear();
  jest.clearAllMocks();
  mockMessageListeners.clear();
  flush.mockResolvedValue(nothingSent);
  flushMessages.mockResolvedValue(noMessagesSent);
  discardEnded.mockResolvedValue(undefined);
});

// Shows the live view and reports going on the way to Station B.
async function reportStationB() {
  showView({ status: "live", notices: [], snapshot: noStatus });
  render(stewardView(true));
  await act(async () => {});
  await chooseStation("Station B");
}

const snapshot = buildSnapshot(
  {
    active: true,
    state: activeState as ScenarioState,
    scenario: scenario as Scenario,
  },
  "7",
  new Date("2026-11-06T07:00:00Z"),
);
// Steward 7 without a status, so Station B can be chosen.
const noStatus = buildSnapshot(
  {
    active: true,
    state: {
      ...(activeState as ScenarioState),
      deployments: (activeState as ScenarioState).deployments.filter(
        (deployment) => deployment.staff !== "7",
      ),
    },
    scenario: scenario as Scenario,
  },
  "7",
  new Date("2026-11-06T07:00:00Z"),
);
const payload = Buffer.from(JSON.stringify({ userId: 7 })).toString(
  "base64url",
);
const token = `header.${payload}.signature`;

function showView(view: unknown) {
  useActiveScenario.mockReturnValue({
    view,
    refresh: jest.fn(),
    dismissNotice: jest.fn(),
  });
}

function stewardView(online: boolean) {
  return (
    <StewardView
      token={token}
      online={online}
      onLogout={() => undefined}
      onUnauthorized={() => undefined}
    />
  );
}

describe("StewardView station messages written offline (MET-A-029)", () => {
  it("sends the queued station messages when the phone is back online", async () => {
    showView({ status: "copy", reason: "offline", snapshot });
    const { rerender } = render(stewardView(false));
    expect(flushMessages).not.toHaveBeenCalled();

    showView({ status: "live", notices: [], snapshot });
    rerender(stewardView(true));
    await act(async () => {});

    expect(flushMessages).toHaveBeenCalledWith("7", token);
  });

  it("still shows how the reports went when sending the messages fails", async () => {
    // A report that went through says nothing since #376, so the answer that
    // must still show is a refused one.
    flush.mockResolvedValue({ ...nothingSent, rejected: 1 });
    flushMessages.mockRejectedValue(new Error("storage failed"));
    showView({ status: "copy", reason: "offline", snapshot });
    const { rerender } = render(stewardView(false));

    showView({ status: "live", notices: [], snapshot });
    rerender(stewardView(true));

    expect(
      await screen.findByText("Positionen blev ikke modtaget."),
    ).toBeTruthy();
  });

  it("forgets refused messages of other activations while a scenario is live", async () => {
    showView({ status: "live", notices: [], snapshot });
    render(stewardView(true));
    await act(async () => {});

    expect(discardEnded).toHaveBeenCalledWith(
      "7",
      (activeState as ScenarioState).activationId,
    );
  });

  it("forgets all refused messages once no scenario is live", async () => {
    showView({ status: "none" });
    render(stewardView(true));
    await act(async () => {});

    expect(discardEnded).toHaveBeenCalledWith("7", null);
  });

  it("keeps refused messages while offline, since it cannot tell what ended", async () => {
    showView({ status: "copy", reason: "offline", snapshot });
    render(stewardView(false));
    await act(async () => {});

    expect(discardEnded).not.toHaveBeenCalled();
  });

  it("forgets chat read markers on stand-down and activation change, but keeps them while offline (#446)", async () => {
    const liveId = (activeState as ScenarioState).activationId;
    await markStationChatRead("7", liveId, "Station B", 4);

    // Offline copy keeps the marker.
    showView({ status: "copy", reason: "offline", snapshot });
    const { rerender } = render(stewardView(false));
    await act(async () => {});
    expect(await lastReadMessageId("7", liveId, "Station B")).toBe(4);

    // Live activation keeps its own marker.
    showView({ status: "live", notices: [], snapshot });
    rerender(stewardView(true));
    await act(async () => {});
    expect(await lastReadMessageId("7", liveId, "Station B")).toBe(4);

    // Stand-down forgets the marker.
    showView({ status: "stood-down", scenarioName: "Demo" });
    rerender(stewardView(true));
    await act(async () => {});
    expect(await lastReadMessageId("7", liveId, "Station B")).toBeNull();
  });

  it("tries again later while messages are waiting for the connection", async () => {
    jest.useFakeTimers();
    try {
      const blocked = {
        ...noMessagesSent,
        pending: 1,
        blocked: true,
        blockedBy: { status: "retry" as const },
      };
      flushMessages.mockImplementation(async () => {
        notifyStationMessagesChanged(blocked);
        return blocked;
      });
      showView({ status: "live", notices: [], snapshot });
      render(stewardView(true));
      await act(async () => {});
      const sends = flushMessages.mock.calls.length;

      await act(async () => {
        jest.advanceTimersByTime(RETRY_DELAYS_MS[0]);
      });

      expect(flushMessages.mock.calls.length).toBeGreaterThan(sends);
    } finally {
      jest.useRealTimers();
    }
  });

  it("pauses retries while the app is in the background and resumes when active (MET-A-029, #445)", async () => {
    jest.useFakeTimers();
    // The preset's AppState.addEventListener is a mock already, so its
    // listeners are read from its calls instead of replacing it.
    const handlers = () =>
      jest
        .mocked(AppState.addEventListener)
        .mock.calls.map(([, listener]) => listener);
    try {
      const blockedMsg = {
        ...noMessagesSent,
        pending: 1,
        blocked: true,
        blockedBy: { status: "retry" as const },
      };
      flushMessages.mockImplementation(async () => {
        notifyStationMessagesChanged(blockedMsg);
        return blockedMsg;
      });
      flush.mockResolvedValue({
        ...nothingSent,
        pending: 1,
        blockedBy: { status: "retry" },
      });
      showView({ status: "live", notices: [], snapshot });
      render(stewardView(true));
      await act(async () => {});
      const messageSends = flushMessages.mock.calls.length;
      const reportSends = flush.mock.calls.length;

      act(() => {
        for (const handler of handlers()) handler("background");
      });
      await act(async () => {
        jest.advanceTimersByTime(60_000);
      });
      expect(flushMessages.mock.calls.length).toBe(messageSends);
      expect(flush.mock.calls.length).toBe(reportSends);

      act(() => {
        for (const handler of handlers()) handler("active");
      });
      await act(async () => {});
      expect(flushMessages.mock.calls.length).toBeGreaterThan(messageSends);
      expect(flush.mock.calls.length).toBeGreaterThan(reportSends);
    } finally {
      jest.useRealTimers();
    }
  });
});

describe("StewardView superseded reports", () => {
  it("tells the steward on reconnect, without user action, why a queued report was rejected", async () => {
    flush.mockResolvedValue({
      acknowledged: 0,
      rejected: 1,
      pending: 0,
      superseded: [queued],
      full: [],
    });
    showView({ status: "copy", reason: "offline", snapshot });
    const { rerender } = render(stewardView(false));
    expect(flush).not.toHaveBeenCalled();

    showView({ status: "live", notices: [], snapshot });
    rerender(stewardView(true));

    expect(
      await screen.findByText(
        "Din position ved Station B blev afvist, fordi scenariet blev stoppet eller skiftet, efter du sendte den.",
      ),
    ).toBeTruthy();
    expect(flush).toHaveBeenCalledWith("7", token);
  });

  // #507: other stewards filled the station while the phone was offline.
  it("tells the steward on reconnect that a queued report found the station full", async () => {
    flush.mockResolvedValue({
      acknowledged: 0,
      rejected: 1,
      pending: 0,
      superseded: [],
      full: [queued],
    });
    showView({ status: "copy", reason: "offline", snapshot });
    const { rerender } = render(stewardView(false));

    showView({ status: "live", notices: [], snapshot });
    rerender(stewardView(true));

    expect(
      await screen.findByText(
        "Din position ved Station B blev afvist, fordi Station B allerede havde nok stewards. Vælg en anden station.",
      ),
    ).toBeTruthy();
    expect(screen.queryByText("Positionen blev ikke modtaget.")).toBeNull();
  });

  it("fetches the server's copy once a report saved offline is delivered", async () => {
    flush.mockResolvedValue({ ...nothingSent, acknowledged: 1 });
    showView({ status: "copy", reason: "offline", snapshot });
    const { rerender } = render(stewardView(false));

    showView({ status: "live", notices: [], snapshot });
    rerender(stewardView(true));

    // A delivered report says nothing (#376); the copy is fetched again.
    await act(async () => {});
    expect(screen.queryByText("Position sendt.")).toBeNull();
    const { results } = useActiveScenario.mock;
    const { refresh } = results[results.length - 1].value as {
      refresh: jest.Mock;
    };
    expect(refresh).toHaveBeenCalled();
  });

  it("tells the steward why a queued report was rejected when the scenario was stopped while offline", async () => {
    flush.mockResolvedValue({
      acknowledged: 0,
      rejected: 1,
      pending: 0,
      superseded: [queued],
      full: [],
    });
    showView({ status: "copy", reason: "offline", snapshot });
    const { rerender } = render(stewardView(false));
    expect(flush).not.toHaveBeenCalled();

    // Back online, no scenario is active any more.
    showView({ status: "stood-down", scenarioName: "Demo" });
    rerender(stewardView(true));

    expect(
      await screen.findByText(
        "Din position ved Station B blev afvist, fordi scenariet blev stoppet eller skiftet, efter du sendte den.",
      ),
    ).toBeTruthy();
    expect(flush).toHaveBeenCalledWith("7", token);
  });

  it("queues the chosen station with its activation and sends it", async () => {
    queue.mockResolvedValue(queued);
    flush.mockResolvedValueOnce(nothingSent);
    flush.mockResolvedValueOnce({ ...nothingSent, acknowledged: 1 });

    await reportStationB();

    expect(queue).toHaveBeenCalledWith({
      userId: "7",
      station: "Station B",
      scenarioId: noStatus.state.scenarioId,
      activationId: noStatus.state.activationId,
      event: "EN_ROUTE",
    });
    expect(flush).toHaveBeenCalledTimes(2);
    expect(screen.queryByText("Position sendt.")).toBeNull();
  });

  it("says a refused report was not received and others are waiting", async () => {
    queue.mockResolvedValue(queued);
    flush.mockResolvedValueOnce(nothingSent);
    flush.mockResolvedValueOnce({ ...nothingSent, rejected: 1, pending: 1 });

    await reportStationB();

    expect(screen.getByText("Positionen blev ikke modtaget.")).toBeTruthy();
  });

  it("fetches the server's status when a report was refused", async () => {
    queue.mockResolvedValue(queued);
    flush.mockResolvedValueOnce(nothingSent);
    flush.mockResolvedValueOnce({ ...nothingSent, rejected: 1 });

    await reportStationB();

    const { refresh } = useActiveScenario.mock.results[0].value as {
      refresh: jest.Mock;
    };
    expect(screen.getByText("Positionen blev ikke modtaget.")).toBeTruthy();
    expect(refresh).toHaveBeenCalled();
  });

  it("keeps the report on the phone when it cannot be sent", async () => {
    queue.mockResolvedValue(queued);
    flush.mockResolvedValueOnce(nothingSent);
    flush.mockRejectedValueOnce(new Error("offline"));

    await reportStationB();

    expect(
      screen.getByText(
        "Position gemt på telefonen, men kunne ikke sendes endnu.",
      ),
    ).toBeTruthy();
  });

  it("says so when the report cannot be saved on the phone", async () => {
    queue.mockRejectedValue(new Error("storage full"));

    await reportStationB();

    expect(
      screen.getByText("Positionen kunne ikke gemmes på telefonen."),
    ).toBeTruthy();
    expect(flush).toHaveBeenCalledTimes(1);
  });

  it("names every station when several reports were rejected", () => {
    expect(supersededMessage([])).toBeNull();
    expect(
      supersededMessage([
        queued,
        { ...queued, id: "report-2", station: "Station C" },
      ]),
    ).toBe(
      "2 positioner (Station B, Station C) blev afvist, fordi scenariet blev stoppet eller skiftet, efter du sendte dem.",
    );
  });

  it("names every full station when several reports were refused", () => {
    expect(fullMessage([])).toBeNull();
    expect(
      fullMessage([
        queued,
        { ...queued, id: "report-2", station: "Station C" },
      ]),
    ).toBe(
      "2 positioner (Station B, Station C) blev afvist, fordi stationerne allerede havde nok stewards. Vælg en anden station.",
    );
  });

  it("tries again while live when a send fails, without user action", async () => {
    jest.useFakeTimers();
    try {
      const blocked = {
        ...nothingSent,
        pending: 1,
        blockedBy: { status: "retry" as const },
      };
      flush.mockResolvedValueOnce(blocked);
      flush.mockResolvedValueOnce(blocked);
      flush.mockResolvedValueOnce({ ...nothingSent, acknowledged: 1 });
      showView({ status: "live", notices: [], snapshot });
      render(stewardView(true));
      await act(async () => {});
      expect(flush).toHaveBeenCalledTimes(1);

      await act(async () => {
        jest.advanceTimersByTime(RETRY_DELAYS_MS[0]);
      });
      expect(flush).toHaveBeenCalledTimes(2);

      // The second try waits longer than the first.
      await act(async () => {
        jest.advanceTimersByTime(RETRY_DELAYS_MS[0]);
      });
      expect(flush).toHaveBeenCalledTimes(2);
      await act(async () => {
        jest.advanceTimersByTime(RETRY_DELAYS_MS[1] - RETRY_DELAYS_MS[0]);
      });
      expect(flush).toHaveBeenCalledTimes(3);
      // Delivered at last: the earlier warning goes, and nothing replaces it.
      expect(
        screen.queryByText(
          "Position gemt på telefonen, men kunne ikke sendes endnu.",
        ),
      ).toBeNull();
    } finally {
      jest.useRealTimers();
    }
  });
  it("tries a report again later when it could not be sent at once", async () => {
    jest.useFakeTimers();
    try {
      queue.mockResolvedValue(queued);
      flush.mockResolvedValueOnce(nothingSent);
      flush.mockRejectedValueOnce(new Error("offline"));
      flush.mockResolvedValueOnce({ ...nothingSent, acknowledged: 1 });

      await reportStationB();
      expect(flush).toHaveBeenCalledTimes(2);

      await act(async () => {
        jest.advanceTimersByTime(RETRY_DELAYS_MS[0]);
      });
      expect(flush).toHaveBeenCalledTimes(3);
      // Delivered at last: the earlier warning goes, and nothing replaces it.
      expect(
        screen.queryByText(
          "Position gemt på telefonen, men kunne ikke sendes endnu.",
        ),
      ).toBeNull();
    } finally {
      jest.useRealTimers();
    }
  });
});
