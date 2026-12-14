import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, jest } from "@jest/globals";
import type { AdministrationLogEntry } from "../../../src/shared/types/v1/administration-log-entry";
import { AdministrationLog } from "../../../src/web/admin/AdministrationLog";

const fetchMock = jest.fn<typeof fetch>();
let originalFetch: typeof fetch;
let container: HTMLDivElement;
let root: Root;

const entry: AdministrationLogEntry = {
  id: 8,
  action: "SCENARIO_UPDATED",
  actorUserId: 7,
  actorUsername: "test-admin",
  occurredAt: "2026-03-29T22:15:00Z",
  targetId: "DEMO-SCENARIO",
};

function response(body: unknown, status = 200): Response {
  return { ok: status < 400, status, json: async () => body } as Response;
}

function requestParams() {
  return new URL(String(fetchMock.mock.lastCall?.[0]), "http://localhost")
    .searchParams;
}

function button(name: string) {
  return [...container.querySelectorAll("button")].find(
    (item) => item.textContent === name,
  );
}

async function showLog() {
  await act(async () => root.render(<AdministrationLog token="test-token" />));
}

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  originalFetch = globalThis.fetch;
  globalThis.fetch = fetchMock;
  fetchMock.mockReset();
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  globalThis.fetch = originalFetch;
});

it("shows a loading message followed by the audit fields in Copenhagen time", async () => {
  let resolve!: (value: Response) => void;
  fetchMock.mockImplementationOnce(
    () =>
      new Promise<Response>((done) => {
        resolve = done;
      }),
  );
  await showLog();
  expect(container.querySelector("[role=status]")?.textContent).toBe(
    "Henter aktivitetsloggen…",
  );
  expect(fetchMock.mock.lastCall?.[1]?.headers).toEqual({
    Authorization: "Bearer test-token",
  });

  await act(async () => resolve(response([entry])));
  const row = container.querySelector("tbody tr")!;
  expect(row.textContent).toContain("Scenarie redigeret");
  expect(row.textContent).toContain("test-admin");
  expect(row.textContent).toContain("Scenarie DEMO-SCENARIO");
  expect(row.querySelector("time")?.dateTime).toBe(entry.occurredAt);
  expect(row.querySelector("time")?.textContent).toMatch(/30\..*00[.:]15/);
  expect(button("Vis flere logposter")).toBeUndefined();
});

it.each([
  ["ACCOUNT_DELETED", "Bruger slettet", "12", "Bruger #12"],
  [
    "SCENARIO_DELETED",
    "Scenarie slettet",
    entry.targetId,
    "Scenarie DEMO-SCENARIO",
  ],
  [
    "SCENARIO_RESTORED",
    "Scenarie gendannet",
    entry.targetId,
    "Scenarie DEMO-SCENARIO",
  ],
] as const)("shows and filters %s", async (action, label, targetId, target) => {
  fetchMock.mockResolvedValue(response([{ ...entry, action, targetId }]));
  await showLog();
  const row = container.querySelector("tbody tr")!;
  expect(row.textContent).toContain(label);
  expect(row.textContent).toContain(target);
  await act(async () => {
    const select = container.querySelector("select")!;
    select.value = action;
    select.dispatchEvent(new Event("change", { bubbles: true }));
  });
  expect(requestParams().get("action")).toBe(action);
});

it("combines the filters, aborts stale requests, and clears both filters in one action", async () => {
  let resolveStale!: (value: Response) => void;
  fetchMock
    .mockResolvedValueOnce(response([]))
    .mockImplementationOnce(
      () =>
        new Promise<Response>((done) => {
          resolveStale = done;
        }),
    )
    .mockResolvedValue(response([]));
  await showLog();
  expect(container.textContent).toContain("Der er endnu ingen logposter.");
  await act(async () => {
    const select = container.querySelector("select")!;
    select.value = "ACCOUNT_UPDATED";
    select.dispatchEvent(new Event("change", { bubbles: true }));
  });
  const staleSignal = fetchMock.mock.lastCall?.[1]?.signal;
  expect(requestParams().get("action")).toBe("ACCOUNT_UPDATED");
  await act(async () => {
    const date = container.querySelector("input")!;
    Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value",
    )!.set!.call(date, "2026-03-29");
    date.dispatchEvent(new Event("input", { bubbles: true }));
  });
  expect(staleSignal?.aborted).toBe(true);
  expect(requestParams().get("action")).toBe("ACCOUNT_UPDATED");
  expect(requestParams().get("date")).toBe("2026-03-29");
  expect(container.textContent).toContain("Ingen logposter matcher filtrene.");
  await act(async () => resolveStale(response([entry])));
  expect(container.textContent).not.toContain("DEMO-SCENARIO");
  await act(async () => button("Nulstil filtre")!.click());
  expect([...requestParams()]).toEqual([["limit", "26"]]);
  expect(container.textContent).toContain("Der er endnu ingen logposter.");
});

it("retries a failed next page without clearing the current rows or its cursor", async () => {
  const firstPage = Array.from({ length: 26 }, (_, index) => ({
    ...entry,
    id: 60 - index,
    targetId: `scenario-${60 - index}`,
  }));
  fetchMock
    .mockResolvedValueOnce(response(firstPage))
    .mockResolvedValueOnce(response({ error: {} }, 500))
    .mockResolvedValueOnce(response([firstPage[25]]));
  await showLog();
  expect(container.querySelectorAll("tbody tr")).toHaveLength(25);
  await act(async () => button("Vis flere logposter")!.click());
  expect(requestParams().get("beforeId")).toBe("36");
  expect(container.querySelector("[role=alert]")?.textContent).toContain(
    "kunne ikke hentes",
  );
  expect(container.querySelectorAll("tbody tr")).toHaveLength(25);
  await act(async () => button("Prøv igen")!.click());
  expect(requestParams().get("beforeId")).toBe("36");
  expect(container.querySelectorAll("tbody tr")).toHaveLength(26);
  expect(button("Vis flere logposter")).toBeUndefined();
});

it("shows an access error without a retry button when the API denies access", async () => {
  fetchMock.mockResolvedValue(response({ error: {} }, 403));
  await showLog();
  expect(container.querySelector("[role=alert]")?.textContent).toContain(
    "Du har ikke adgang",
  );
  expect(button("Prøv igen")).toBeUndefined();
  expect(container.querySelector("table")).toBeNull();
});
