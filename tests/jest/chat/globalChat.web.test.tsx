import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, jest } from "@jest/globals";
import type { Announcement } from "../../../src/shared/types/v1/announcement";
import { GlobalChat } from "../../../src/web/chat/GlobalChat";
import { OperatorMessagePanel } from "../../../src/web/chat/OperatorMessagePanel";
import { scenarioStartDraft } from "../../../src/web/chat/scenario-start-message";

// A minimal socket: the tests call emit() to play the server.
const listeners = new Map<string, Set<(payload?: unknown) => void>>();
const socket = {
  on: (event: string, listener: (payload?: unknown) => void) => {
    if (!listeners.has(event)) listeners.set(event, new Set());
    listeners.get(event)!.add(listener);
  },
  off: (event: string, listener: (payload?: unknown) => void) => {
    listeners.get(event)?.delete(listener);
  },
  emit: (event: string, payload?: unknown) =>
    listeners.get(event)?.forEach((listener) => listener(payload)),
};

jest.mock("../../../src/web/local-settings", () => ({
  notificationTestShortcuts: false,
}));
// No active scenario: global chat must work without one.
jest.mock("../../../src/web/data/liveData", () => ({
  useLiveContext: () => ({ socket }),
  useLiveData: () => ({ activations: [], isConnected: true }),
}));

function announcement(id: number, text: string, minute: number): Announcement {
  const time = `2026-12-01T08:${String(minute).padStart(2, "0")}:00.000Z`;
  return {
    id,
    clientMessageId: `00000000-0000-4000-8000-${String(id).padStart(12, "0")}`,
    senderName: "operator",
    text,
    writtenAt: time,
    receivedAt: time,
  };
}

const fetchMock = jest.fn<typeof fetch>();
let stored: Announcement[];
let container: HTMLDivElement;
let root: ReturnType<typeof createRoot>;

function json(body: unknown, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as Response;
}

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  listeners.clear();
  // The server sends the newest first.
  stored = [
    announcement(2, "Savnet person: dreng i rød jakke.", 10),
    announcement(1, "Vi mangler en steward på Station C.", 5),
  ];
  fetchMock.mockReset();
  fetchMock.mockImplementation(async (_path, init) => {
    if ((init?.method ?? "GET") === "GET") return json(stored);
    const body = JSON.parse(String(init?.body));
    return json(
      { ...body, id: 3, senderName: "operator", receivedAt: body.writtenAt },
      201,
    );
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

const texts = () =>
  [...container.querySelectorAll("ol li p")].map((item) => item.textContent);

async function type(text: string) {
  await act(async () => {
    const field = container.querySelector("textarea")!;
    Object.getOwnPropertyDescriptor(
      HTMLTextAreaElement.prototype,
      "value",
    )!.set!.call(field, text);
    field.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

const sendButton = () =>
  [...container.querySelectorAll("button")].find(
    (button) => button.textContent === "Send til alle",
  )!;

it("shows the line group's announcements oldest first, with sender and time, as one-way", async () => {
  await act(async () => root.render(<GlobalChat token="t" canSend />));

  expect(texts()).toEqual([
    "Vi mangler en steward på Station C.",
    "Savnet person: dreng i rød jakke.",
  ]);
  expect(container.querySelector("ol li strong")?.textContent).toBe("operator");
  expect(container.querySelector("ol li time")?.getAttribute("dateTime")).toBe(
    "2026-12-01T08:05:00.000Z",
  );
  expect(container.textContent).toContain("Stewards kan ikke svare.");
});

it("sends an announcement to all stewards and shows it at once", async () => {
  await act(async () => root.render(<GlobalChat token="t" canSend />));
  expect(sendButton().disabled).toBe(true);

  await type("Husk pause kl. 14.");
  await act(async () => sendButton().click());

  const post = fetchMock.mock.calls.find(
    ([, init]) => init?.method === "POST",
  )!;
  expect(post[0]).toBe("/api/v1/announcements");
  const body = JSON.parse(String(post[1]?.body));
  expect(body.text).toBe("Husk pause kl. 14.");
  expect(body.clientMessageId).toMatch(/^[0-9a-f-]{36}$/);
  expect(texts().at(-1)).toBe("Husk pause kl. 14.");
  expect(container.querySelector("textarea")!.value).toBe("");
});

it("keeps the same id when a failed send is retried, so it is not sent twice", async () => {
  await act(async () => root.render(<GlobalChat token="t" canSend />));
  fetchMock.mockImplementationOnce(async () => {
    throw new TypeError("Failed to fetch");
  });

  await type("Ekstra hjælp på Station B.");
  await act(async () => sendButton().click());
  expect(container.querySelector("form [role=alert]")).not.toBeNull();
  await act(async () => sendButton().click());

  const posts = fetchMock.mock.calls
    .filter(([, init]) => init?.method === "POST")
    .map(([, init]) => JSON.parse(String(init?.body)).clientMessageId);
  expect(posts).toHaveLength(2);
  expect(posts[0]).toBe(posts[1]);
});

it("adds an announcement from another operator when it arrives live, once", async () => {
  await act(async () => root.render(<GlobalChat token="t" canSend />));
  const live = announcement(4, "Station A er lukket.", 20);

  await act(async () => {
    socket.emit("announcement", {
      announcement: live,
      sentAt: live.receivedAt,
    });
    socket.emit("announcement", {
      announcement: live,
      sentAt: live.receivedAt,
    });
  });

  expect(
    texts().filter((text) => text === "Station A er lukket."),
  ).toHaveLength(1);
});

it("cannot send while the connection is down", async () => {
  await act(async () => root.render(<GlobalChat token="t" canSend={false} />));
  await type("Hej");
  expect(sendButton().disabled).toBe(true);
});

it("offers global chat in the message panel without an active scenario", async () => {
  await act(async () =>
    root.render(<OperatorMessagePanel token="t" lineGroup="M1_M2" />),
  );
  const button = (label: string) =>
    [...container.querySelectorAll("button")].find((element) =>
      element.textContent?.includes(label),
    )!;

  await act(async () => button("Beskeder").click());
  expect(container.textContent).toContain("Intet aktivt scenarie.");
  await act(async () => button("Global chat").click());

  expect(container.querySelector("h3")?.textContent).toBe("Global chat");
  expect(texts()).toHaveLength(2);
  expect(sendButton()).toBeTruthy();
});

it("drafts a scenario start message that names the scenario", () => {
  expect(scenarioStartDraft("Signalfejl Nørreport")).toBe(
    "Scenariet “Signalfejl Nørreport” er aktiveret. Følg instruktionerne for jeres station.",
  );
});

it("puts a draft in the composer, and sends the text as the operator edited it", async () => {
  const onSent = jest.fn();
  await act(async () =>
    root.render(
      <GlobalChat
        token="t"
        canSend
        draft="Scenarie startet."
        onSent={onSent}
      />,
    ),
  );
  expect(container.querySelector("textarea")!.value).toBe("Scenarie startet.");

  await type("Scenarie startet. Mød op på jeres station.");
  await act(async () => sendButton().click());

  const post = fetchMock.mock.calls.find(
    ([, init]) => init?.method === "POST",
  )!;
  expect(JSON.parse(String(post[1]?.body)).text).toBe(
    "Scenarie startet. Mød op på jeres station.",
  );
  expect(onSent).toHaveBeenCalledTimes(1);
});

it("sends nothing until the operator presses send", async () => {
  await act(async () =>
    root.render(<GlobalChat token="t" canSend draft="Scenarie startet." />),
  );
  expect(
    fetchMock.mock.calls.filter(([, init]) => init?.method === "POST"),
  ).toHaveLength(0);
});

it("opens global chat in the message panel when a draft arrives", async () => {
  const draft = scenarioStartDraft("Signalfejl");
  function panel(chatDraft: string | null) {
    return (
      <OperatorMessagePanel
        token="t"
        lineGroup="M1_M2"
        open
        chatDraft={chatDraft}
      />
    );
  }
  await act(async () => root.render(panel(null)));
  expect(container.textContent).toContain("Intet aktivt scenarie.");

  await act(async () => root.render(panel(draft)));

  expect(container.querySelector("h3")?.textContent).toBe("Global chat");
  expect(container.querySelector("textarea")!.value).toBe(draft);
});

it("keeps the operator's edits to a draft when the panel closes and reopens", async () => {
  const draft = scenarioStartDraft("Signalfejl");
  function panel(open: boolean) {
    return (
      <OperatorMessagePanel
        token="t"
        lineGroup="M1_M2"
        open={open}
        chatDraft={draft}
      />
    );
  }
  await act(async () => root.render(panel(true)));
  await type(`${draft} Mød op senest kl. 14.`);

  await act(async () => root.render(panel(false)));
  await act(async () => root.render(panel(true)));

  expect(container.querySelector("h3")?.textContent).toBe("Global chat");
  expect(container.querySelector("textarea")!.value).toBe(
    `${draft} Mød op senest kl. 14.`,
  );
});
