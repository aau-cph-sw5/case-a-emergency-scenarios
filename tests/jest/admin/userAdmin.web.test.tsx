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
import { AdminDashboard } from "../../../src/web/admin/AdminDashboard";
import type { User } from "../../../src/shared/types/v1/user";

jest.mock("../../../src/web/admin/UserAdmin.css", () => ({}));
jest.mock("../../../src/web/scenario-builder/ScenarioBuilder", () => ({
  ScenarioBuilder: ({ onUsers }: { onUsers: () => void }) => (
    <main>
      <h1>Admin</h1>
      <button onClick={onUsers}>Brugere</button>
    </main>
  ),
}));

// The admin is user 1; the token only needs its claims for the page.
const token = `header.${btoa(JSON.stringify({ userId: 1, role: "ADMIN" }))}.signature`;
const admin: User = {
  userId: 1,
  username: "admin",
  role: "ADMIN",
  lineGroup: "M1_M2",
  disabled: false,
};
const operator: User = {
  userId: 2,
  username: "operator",
  role: "OPERATOR",
  lineGroup: "M1_M2",
  disabled: false,
};

const fetchMock = jest.fn<typeof fetch>();
let originalFetch: typeof fetch;
let container: HTMLDivElement;
let root: Root;
let users: User[];

function response(body: unknown, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as Response;
}

function requests(method: string) {
  return fetchMock.mock.calls.filter(
    ([, init]) => (init?.method ?? "GET") === method,
  );
}

function sentBody(method: string) {
  const [, init] = requests(method).at(-1)!;
  return JSON.parse(String(init?.body));
}

// Opens the Brugere page from the admin's front page.
async function mount(onLogout: () => void = () => {}) {
  await act(async () =>
    root.render(<AdminDashboard token={token} onLogout={onLogout} />),
  );
  await click("Brugere");
}

// React tracks input values itself, so the value is set through the native
// setter before the event, as a browser would.
async function type(label: string, value: string) {
  await act(async () => {
    const input = field<HTMLInputElement>(label);
    Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value",
    )!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

async function choose(label: string, value: string) {
  await act(async () => {
    const select = field<HTMLSelectElement>(label);
    select.value = value;
    select.dispatchEvent(new Event("change", { bubbles: true }));
  });
}

function field<T extends HTMLElement>(label: string): T {
  const found = [...container.querySelectorAll("label")].find((element) =>
    element.textContent?.startsWith(label),
  );
  return found!.querySelector("input, select") as T;
}

function button(text: string) {
  return [...container.querySelectorAll("button")].find(
    (element) => element.textContent === text,
  )!;
}

async function click(text: string) {
  await act(async () => button(text).click());
}

function status() {
  return container.querySelector("[role=status]")?.textContent;
}

function formAlert() {
  return container.querySelector(".user-form [role=alert]")?.textContent;
}

function formHeading() {
  return container.querySelector("h3")?.textContent;
}

async function editRow(index: number) {
  const row = container.querySelectorAll("tbody tr")[index];
  await act(async () => row.querySelector("button")!.click());
}

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  users = [admin, operator];
  originalFetch = globalThis.fetch;
  globalThis.fetch = fetchMock;
  fetchMock.mockReset();
  fetchMock.mockImplementation(async (path, init) => {
    const method = init?.method ?? "GET";
    if (path === "/api/v1/users" && method === "GET") return response(users);
    if (path === "/api/v1/users" && method === "POST") {
      const created = { userId: 3, ...JSON.parse(String(init?.body)) };
      delete created.password;
      users = [...users, created];
      return response(created, 201);
    }
    const match = String(path).match(/^\/api\/v1\/users\/(\d+)$/);
    if (match && method === "PATCH") {
      const changes = JSON.parse(String(init?.body));
      delete changes.password;
      users = users.map((user) =>
        user.userId === Number(match[1]) ? { ...user, ...changes } : user,
      );
      return response(users.find((user) => user.userId === Number(match[1])));
    }
    if (match && method === "DELETE") {
      users = users.filter((user) => user.userId !== Number(match[1]));
      // 204 has no body, so reading it as JSON fails, as in a browser.
      return {
        ok: true,
        status: 204,
        json: async () => {
          throw new SyntaxError("Unexpected end of JSON input");
        },
      } as unknown as Response;
    }
    throw new Error(`Unexpected request: ${method} ${path}`);
  });
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  globalThis.fetch = originalFetch;
  jest.restoreAllMocks();
});

describe("the Brugere page (MET-A-030)", () => {
  it("starts on the front page and goes back to it", async () => {
    await act(async () =>
      root.render(<AdminDashboard token={token} onLogout={() => {}} />),
    );
    expect(container.querySelector("h1")?.textContent).toBe("Admin");
    expect(container.querySelector("table")).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();

    await click("Brugere");
    expect(container.querySelector("h2")?.textContent).toBe("Brugere");
    await click("Tilbage");
    expect(container.querySelector("h2")).toBeNull();
    expect(button("Brugere")).toBeTruthy();
  });

  it("lists every account with its role and line group", async () => {
    await mount();
    const rows = [...container.querySelectorAll("tbody tr")].map((row) =>
      [...row.querySelectorAll("td")]
        .slice(0, 3)
        .map((cell) => cell.textContent),
    );
    expect(rows).toEqual([
      ["admin", "Administrator", "M1/M2"],
      ["operator", "Operatør", "M1/M2"],
    ]);
    expect(requests("GET")[0][1]?.headers).toEqual({
      Authorization: `Bearer ${token}`,
    });
  });

  it("opens the create form from a button and closes it on cancel", async () => {
    await mount();
    expect(container.querySelector("form")).toBeNull();
    await click("Ny bruger");
    expect(formHeading()).toBe("Opret bruger");
    await click("Annullér");
    expect(container.querySelector("form")).toBeNull();
  });

  it("asks in Danish for a username and a password of 8 characters with a digit", async () => {
    await mount();
    await click("Ny bruger");
    await click("Opret bruger");
    expect(formAlert()).toBe("Udfyld brugernavnet.");

    await type("Brugernavn", "new-steward");
    await click("Opret bruger");
    expect(formAlert()).toBe("Udfyld adgangskoden.");

    await type("Adgangskode", "abcdef1");
    await click("Opret bruger");
    expect(formAlert()).toBe("Adgangskoden skal være mindst 8 tegn.");

    await type("Adgangskode", "a-long-password");
    await click("Opret bruger");
    expect(formAlert()).toBe("Adgangskoden skal indeholde mindst ét tal.");
    // Nothing is sent until the fields are valid.
    expect(requests("POST")).toHaveLength(0);
  });
  it("shows the updated password requirements when the server rejects a user", async () => {
    const normalFetch = fetchMock.getMockImplementation()!;

    fetchMock.mockImplementation(async (path, init) =>
      init?.method === "POST"
        ? response(
            {
              error: {
                code: "E0006",
                message: "Invalid request body",
              },
            },
            400,
          )
        : normalFetch(path, init),
    );

    await mount();
    await click("Ny bruger");
    await type("Brugernavn", "new-steward");
    await type("Adgangskode", "abcdefg1");
    await click("Opret bruger");

    expect(requests("POST")).toHaveLength(1);
    expect(formAlert()).toBe(
      "Udfyld alle felter. Adgangskoden skal være mindst 8 tegn og indeholde mindst ét tal.",
    );
    expect(formHeading()).toBe("Opret bruger");
    expect(field<HTMLInputElement>("Brugernavn").value).toBe("new-steward");
  });

  it("creates a user, closes the form and shows the user in the list", async () => {
    await mount();
    await click("Ny bruger");
    await type("Brugernavn", "new-steward");
    await type("Adgangskode", "abcdefg1");
    await choose("Rolle", "STEWARD");
    await choose("Linjegruppe", "M3_M4");
    await click("Opret bruger");

    expect(sentBody("POST")).toEqual({
      username: "new-steward",
      password: "abcdefg1",
      role: "STEWARD",
      lineGroup: "M3_M4",
    });
    expect(status()).toBe("new-steward er oprettet.");
    expect(container.querySelector("tbody")?.textContent).toContain(
      "new-steward",
    );
    expect(container.querySelector("form")).toBeNull();
    expect(button("Ny bruger")).toBeTruthy();
  });

  it("says in Danish in the open form when the username is taken", async () => {
    const normalFetch = fetchMock.getMockImplementation()!;
    fetchMock.mockImplementation(async (path, init) =>
      init?.method === "POST"
        ? response(
            {
              error: {
                code: "E0007",
                message: "The username is already taken",
              },
            },
            409,
          )
        : normalFetch(path, init),
    );
    await mount();
    await click("Ny bruger");
    await type("Brugernavn", "operator");
    await type("Adgangskode", "a-long-password-1");
    await click("Opret bruger");

    expect(formAlert()).toBe("Brugernavnet findes allerede.");
    // The form stays open with the values, so the admin can pick another name.
    expect(field<HTMLInputElement>("Brugernavn").value).toBe("operator");
  });

  it("shows an account's current values, without the password, when editing", async () => {
    await mount();
    await editRow(1);

    expect(formHeading()).toBe("Rediger operator");
    const username = field<HTMLInputElement>("Brugernavn");
    expect(username.value).toBe("operator");
    expect(username.disabled).toBe(true);
    expect(field<HTMLInputElement>("Adgangskode").value).toBe("");
    // An empty password keeps the current one.
    expect(field<HTMLInputElement>("Adgangskode").required).toBe(false);
    expect(field<HTMLSelectElement>("Rolle").value).toBe("OPERATOR");
    expect(field<HTMLSelectElement>("Linjegruppe").value).toBe("M1_M2");
  });

  it("refuses a new password that is too short or has no digit when editing", async () => {
    await mount();
    await editRow(1);
    await type("Adgangskode", "short1");
    await click("Gem ændringer");
    expect(formAlert()).toBe("Adgangskoden skal være mindst 8 tegn.");

    await type("Adgangskode", "a-new-password");
    await click("Gem ændringer");
    expect(formAlert()).toBe("Adgangskoden skal indeholde mindst ét tal.");
    expect(requests("PATCH")).toHaveLength(0);
  });

  it("allows an admin to change a password to exactly 8 characters", async () => {
    await mount();
    await editRow(1);

    await type("Adgangskode", "abcdefg1");
    await click("Gem ændringer");

    expect(requests("PATCH")).toHaveLength(1);
    expect(requests("PATCH")[0][0]).toBe("/api/v1/users/2");
    expect(sentBody("PATCH")).toEqual({
      password: "abcdefg1",
    });
    expect(status()).toBe("operator er gemt.");
    expect(container.querySelector("form")).toBeNull();
  });

  it("uses the same minimum password length when creating and editing users", async () => {
    await mount();
    await click("Ny bruger");

    expect(field<HTMLInputElement>("Adgangskode").minLength).toBe(8);
    expect(field<HTMLInputElement>("Adgangskode").required).toBe(true);

    await click("Annullér");
    await editRow(1);

    expect(field<HTMLInputElement>("Adgangskode").minLength).toBe(8);
    expect(field<HTMLInputElement>("Adgangskode").required).toBe(false);
  });
  it("sends only the changed fields, closes the form and shows the saved values", async () => {
    await mount();
    await editRow(1);
    await choose("Rolle", "STEWARD");
    await click("Gem ændringer");

    const [path] = requests("PATCH")[0];
    expect(path).toBe("/api/v1/users/2");
    expect(sentBody("PATCH")).toEqual({ role: "STEWARD" });
    expect(status()).toBe("operator er gemt.");
    expect(container.querySelector("form")).toBeNull();
    expect(container.querySelector("tbody")?.textContent).toContain("Steward");
  });

  it("locks the admin's own role", async () => {
    await mount();
    await editRow(0);
    expect(field<HTMLSelectElement>("Rolle").disabled).toBe(true);
  });

  it("warns only the admin editing their own account about being signed out", async () => {
    const warning =
      "Når du gemmer, bliver du logget ud og skal logge ind igen.";
    await mount();
    await editRow(1);
    expect(container.textContent).not.toContain(warning);
    await click("Annullér");
    await editRow(0);
    expect(container.querySelector(".user-form-note")?.textContent).toBe(
      warning,
    );
  });

  it("signs the admin out after saving their own account", async () => {
    const onLogout = jest.fn();
    await mount(onLogout);
    await editRow(0);
    await choose("Linjegruppe", "M3_M4");
    await click("Gem ændringer");

    expect(sentBody("PATCH")).toEqual({ lineGroup: "M3_M4" });
    expect(onLogout).toHaveBeenCalledTimes(1);
  });

  it("does not sign the admin out after saving another account", async () => {
    const onLogout = jest.fn();
    await mount(onLogout);
    await editRow(1);
    await choose("Linjegruppe", "M3_M4");
    await click("Gem ændringer");

    expect(status()).toBe("operator er gemt.");
    expect(onLogout).not.toHaveBeenCalled();
  });

  it("disables an account, fades its row and enables it again", async () => {
    await mount();
    const row = () => container.querySelectorAll("tbody tr")[1];
    expect(row().className).toBe("");
    expect(row().textContent).toContain("Aktiv");

    await click("Deaktivér");
    expect(sentBody("PATCH")).toEqual({ disabled: true });
    expect(status()).toBe("operator er deaktiveret.");
    expect(row().className).toBe("user-disabled");
    expect(row().textContent).toContain("Deaktiveret");

    await click("Aktivér");
    expect(sentBody("PATCH")).toEqual({ disabled: false });
    expect(status()).toBe("operator er aktiveret igen.");
    expect(row().className).toBe("");
  });

  it("deletes an account only after the admin confirms", async () => {
    const confirm = jest.spyOn(window, "confirm").mockReturnValue(false);
    await mount();
    await click("Slet");
    expect(confirm).toHaveBeenCalledTimes(1);
    expect(requests("DELETE")).toHaveLength(0);

    confirm.mockReturnValue(true);
    await click("Slet");
    const [path] = requests("DELETE")[0];
    expect(path).toBe("/api/v1/users/2");
    expect(status()).toBe("operator er slettet.");
    expect(container.querySelector("tbody")?.textContent).not.toContain(
      "operator",
    );
  });

  it("offers no disable or delete on the admin's own account", async () => {
    await mount();
    const ownRow = container.querySelectorAll("tbody tr")[0];
    const labels = [...ownRow.querySelectorAll("button")].map(
      (element) => element.textContent,
    );
    expect(labels).toEqual(["Rediger"]);
  });

  it("shows a message when the list cannot be fetched", async () => {
    fetchMock.mockImplementation(async () => response({}, 503));
    await mount();
    expect(status()).toBeTruthy();
    expect(container.querySelector("table")).toBeNull();
  });
});
