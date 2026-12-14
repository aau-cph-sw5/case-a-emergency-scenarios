import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from "@jest/globals";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import type { Announcement } from "../../../src/shared/types/v1/announcement";
import { spacing } from "../../../src/shared/Theme";
import { dayAndClockTime } from "../../../src/mobile/ui/clock-time";
import {
  lastReadAnnouncementId,
  markGlobalChatRead,
} from "../../../src/mobile/chat/offline/global-chat-read";
import { GlobalChat } from "../../../src/mobile/chat/GlobalChat";

// The socket as a list of listeners, so a test can push an event.
const mockListeners = new Map<string, Set<(event: unknown) => void>>();
jest.mock("../../../src/mobile/socket", () => ({
  socket: {
    on: (name: string, listener: (event: unknown) => void) => {
      if (!mockListeners.has(name)) mockListeners.set(name, new Set());
      mockListeners.get(name)!.add(listener);
    },
    off: (name: string, listener: (event: unknown) => void) =>
      mockListeners.get(name)?.delete(listener),
  },
}));
jest.mock("@react-native-async-storage/async-storage", () =>
  require("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);

const today = new Date();
today.setHours(8, 20, 0, 0);
const t0820 = today.toISOString();

function announcement(
  id: number,
  text: string,
  writtenAt = t0820,
): Announcement {
  return {
    id,
    clientMessageId: `00000000-0000-4000-8000-${String(id).padStart(12, "0")}`,
    senderName: "operator1",
    text,
    writtenAt,
    receivedAt: writtenAt,
  };
}

function answer(status: number, body: unknown): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as Response;
}

function emit(name: string, event: unknown) {
  for (const listener of mockListeners.get(name) ?? []) listener(event);
}

// A token with a user id, so the read marker has an owner.
const payload = Buffer.from(JSON.stringify({ userId: 7 })).toString(
  "base64url",
);
const token = `header.${payload}.signature`;

async function renderGlobalChat() {
  render(<GlobalChat token={token} />);
  await waitFor(() => expect(fetchMock).toHaveBeenCalled());
}

async function openGlobalChat() {
  await act(async () => {
    fireEvent.press(screen.getByLabelText(/^Åbn global chat/));
  });
}

let fetchMock: jest.SpiedFunction<typeof fetch>;

beforeEach(async () => {
  await AsyncStorage.clear();
  mockListeners.clear();
  fetchMock = jest.spyOn(global, "fetch");
});

afterEach(() => fetchMock.mockRestore());

describe("Global chat in the steward app", () => {
  it("shows earlier announcements oldest first, each with sender and time", async () => {
    // The server sends them newest first.
    fetchMock.mockResolvedValue(
      answer(200, [
        announcement(2, "Togene kører igen."),
        announcement(1, "Signalfejl ved Nørreport."),
      ]),
    );
    await renderGlobalChat();
    await openGlobalChat();

    expect(await screen.findByText("Togene kører igen.")).toBeTruthy();
    const time = dayAndClockTime(t0820);
    expect(
      screen.getByLabelText(`operator1, ${time}: Signalfejl ved Nørreport.`),
    ).toBeTruthy();
    const texts = screen
      .getAllByText(/^(Togene kører igen\.|Signalfejl ved Nørreport\.)$/)
      .map((node) => node.props.children);
    expect(texts).toEqual(["Signalfejl ved Nørreport.", "Togene kører igen."]);
    expect(fetchMock.mock.calls[0][0]).toMatch(/\/api\/v1\/announcements$/);
  });

  it("is read-only: there is no field to write in and no send button", async () => {
    fetchMock.mockResolvedValue(answer(200, [announcement(1, "Hej alle.")]));
    await renderGlobalChat();
    await openGlobalChat();
    await screen.findByText("Hej alle.");

    expect(screen.getByText(/Kun til læsning\. Du kan ikke svare her\./));
    expect(screen.queryByLabelText(/Send/)).toBeNull();
    expect(screen.UNSAFE_queryAllByProps({ multiline: true })).toHaveLength(0);
  });

  it("looks different from the station chat: its own tab and heading", async () => {
    fetchMock.mockResolvedValue(answer(200, []));
    await renderGlobalChat();

    expect(screen.getByTestId("global-chat-tab")).toBeTruthy();
    expect(screen.getByText("ALLE")).toBeTruthy();
    expect(screen.queryByTestId("chat-tab")).toBeNull();
    await openGlobalChat();
    expect(screen.getByText("Global chat")).toBeTruthy();
    expect(
      screen.getByText("Fra kontrolrummet til alle stewards"),
    ).toBeTruthy();
    expect(await screen.findByText("Ingen meddelelser endnu.")).toBeTruthy();
  });

  it("notes a new announcement while closed, counts it, and clears both on opening", async () => {
    fetchMock.mockResolvedValue(answer(200, [announcement(1, "Gammel.")]));
    await markGlobalChatRead("7", 1);
    await renderGlobalChat();
    await waitFor(() =>
      expect(screen.queryByTestId("global-chat-unread")).toBeNull(),
    );

    await act(async () => {
      emit("announcement", {
        announcement: announcement(2, "Ny meddelelse."),
        sentAt: t0820,
      });
    });

    expect(screen.getByTestId("global-chat-notice")).toBeTruthy();
    expect(screen.getByText("GLOBAL CHAT · TIL ALLE STEWARDS")).toBeTruthy();
    expect(
      screen.getByLabelText("Åbn global chat, 1 ny meddelelse"),
    ).toBeTruthy();

    await openGlobalChat();
    expect(screen.queryByTestId("global-chat-notice")).toBeNull();
    await waitFor(async () =>
      expect(await lastReadAnnouncementId("7")).toBe(2),
    );
  });

  it("counts announcements sent since the last read when the app starts", async () => {
    fetchMock.mockResolvedValue(
      answer(200, [
        announcement(3, "Mens du holdt pause."),
        announcement(2, "Før."),
      ]),
    );
    await markGlobalChatRead("7", 1);
    await renderGlobalChat();

    expect(await screen.findByText("Mens du holdt pause.")).toBeTruthy();
    expect(
      screen.getByLabelText("Åbn global chat, 2 nye meddelelser"),
    ).toBeTruthy();
  });

  it("notes an announcement missed while disconnected when the socket reconnects", async () => {
    fetchMock.mockResolvedValue(answer(200, [announcement(1, "Gammel.")]));
    await markGlobalChatRead("7", 1);
    await renderGlobalChat();
    await screen.findByLabelText("Åbn global chat");

    // Sent while the phone had no connection, so no socket event came.
    fetchMock.mockResolvedValue(
      answer(200, [
        announcement(2, "Mens du var væk."),
        announcement(1, "Gammel."),
      ]),
    );
    await act(async () => {
      emit("connect", undefined);
    });

    expect(await screen.findByTestId("global-chat-notice")).toBeTruthy();
    expect(screen.getByText("Mens du var væk.")).toBeTruthy();
    expect(
      screen.getByLabelText("Åbn global chat, 1 ny meddelelse"),
    ).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("on a new phone, counts announcements from the last 12 hours as new and older ones as read", async () => {
    const hoursAgo = (hours: number) =>
      new Date(Date.now() - hours * 60 * 60 * 1000).toISOString();
    fetchMock.mockResolvedValue(
      answer(200, [
        announcement(3, "Lige før vagten.", hoursAgo(1)),
        announcement(2, "I går.", hoursAgo(13)),
      ]),
    );
    await renderGlobalChat();

    await waitFor(async () =>
      expect(await lastReadAnnouncementId("7")).toBe(2),
    );
    expect(
      screen.getByLabelText("Åbn global chat, 1 ny meddelelse"),
    ).toBeTruthy();
    expect(screen.getByTestId("global-chat-notice")).toBeTruthy();
    expect(screen.getByText("Lige før vagten.")).toBeTruthy();
  });

  it("on a new phone with nothing older than 12 hours, saves a marker so every announcement stays new", async () => {
    fetchMock.mockResolvedValue(
      answer(200, [announcement(1, "Nyt.", new Date().toISOString())]),
    );
    await renderGlobalChat();

    await waitFor(async () =>
      expect(await lastReadAnnouncementId("7")).toBe(0),
    );
    expect(
      screen.getByLabelText("Åbn global chat, 1 ny meddelelse"),
    ).toBeTruthy();
  });

  it("puts its note below the station chat's note when both show", async () => {
    fetchMock.mockResolvedValue(answer(200, []));
    await markGlobalChatRead("7", 1);
    render(<GlobalChat token={token} noticeOffset={80} />);
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());

    await act(async () => {
      emit("announcement", {
        announcement: announcement(2, "Samtidig."),
        sentAt: t0820,
      });
    });

    // The nearest element that places the note.
    let placed = screen.getByTestId("global-chat-notice").parent;
    while (placed && !JSON.stringify(placed.props.style ?? "").includes("top"))
      placed = placed.parent;
    // The note's own gap + the station note + a gap between them.
    expect(placed?.props.style).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ top: spacing.small + 80 + spacing.small }),
      ]),
    );
  });

  it("ignores a socket event that is not an announcement", async () => {
    fetchMock.mockResolvedValue(answer(200, []));
    await renderGlobalChat();

    await act(async () => {
      emit("announcement", { announcement: { id: "x" } });
    });

    expect(screen.queryByTestId("global-chat-notice")).toBeNull();
    expect(screen.queryByTestId("global-chat-unread")).toBeNull();
  });

  it("says when the announcements cannot be read, and tries again", async () => {
    fetchMock.mockRejectedValueOnce(new Error("offline"));
    await renderGlobalChat();
    await openGlobalChat();

    expect(
      await screen.findByText(/Meddelelserne kunne ikke hentes\./),
    ).toBeTruthy();
    fetchMock.mockResolvedValue(answer(200, [announcement(1, "Igen online.")]));
    await act(async () => {
      fireEvent.press(screen.getByText("Prøv igen"));
    });
    expect(await screen.findByText("Igen online.")).toBeTruthy();
    expect(screen.queryByText(/Meddelelserne kunne ikke hentes/)).toBeNull();
  });

  it("does not show an answer that does not match the contract", async () => {
    fetchMock.mockResolvedValue(
      answer(200, [{ id: 1, text: "uden afsender" }]),
    );
    await renderGlobalChat();
    await openGlobalChat();

    expect(
      await screen.findByText(/Meddelelserne kunne ikke hentes\./),
    ).toBeTruthy();
    expect(screen.queryByText("uden afsender")).toBeNull();
  });

  it("hides its tab while the station chat is open", async () => {
    fetchMock.mockResolvedValue(answer(200, []));
    render(<GlobalChat token={token} hideTab />);
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());

    expect(screen.queryByTestId("global-chat-tab")).toBeNull();
  });
});

describe("Global chat read marker", () => {
  it("only moves forward, and each steward on the phone has their own", async () => {
    await markGlobalChatRead("7", 5);
    await markGlobalChatRead("7", 3);
    await markGlobalChatRead("8", 2);

    expect(await lastReadAnnouncementId("7")).toBe(5);
    expect(await lastReadAnnouncementId("8")).toBe(2);
  });
});

describe("dayAndClockTime", () => {
  it("shows only the time today and the date before it on other days", () => {
    const now = new Date(2026, 11, 1, 12, 0);
    expect(
      dayAndClockTime(new Date(2026, 11, 1, 8, 5).toISOString(), now),
    ).toBe("08:05");
    expect(
      dayAndClockTime(new Date(2026, 10, 28, 14, 32).toISOString(), now),
    ).toBe("28.11. 14:32");
    expect(dayAndClockTime("not a date", now)).toBe("");
  });
});
