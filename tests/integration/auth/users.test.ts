import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { createServer, type Server as HttpServer } from "node:http";
import type { AddressInfo } from "node:net";
import { Server } from "socket.io";
import { io as connect, type Socket } from "socket.io-client";
import { app } from "../../../src/api/app.js";
import { getDatabase } from "../../../src/api/db/client.js";
import { attachSocketHandlers } from "../../../src/api/realtime/socket-server.js";
import { validate } from "../../../src/api/validation/contract-validator.js";
import { ERROR_CODES } from "../../../src/shared/error-codes.js";
import type { AdministrationLogEntry } from "../../../src/shared/types/v1/administration-log-entry.js";
import { seedTestUsers } from "../../../scripts/seeding/seed-test-users.js";
import { closeOwnerDatabase, getOwnerDatabase } from "../helpers.js";

// Admins create and edit accounts (MET-A-030).
const owner = getOwnerDatabase();
const PREFIX = "users-";
const CREATED = `${PREFIX}created`;

let server: HttpServer;
let baseUrl: string;
let adminId: number;
const sockets: Socket[] = [];

before(async () => {
  await owner`DELETE FROM users WHERE username LIKE ${`${CREATED}%`}`;
  const users = await seedTestUsers(PREFIX);
  adminId = users.find((user) => user.role === "ADMIN")!.id;

  server = createServer(app);
  const io = new Server(server);
  app.locals.io = io;
  attachSocketHandlers(io);
  await new Promise<void>((resolve) =>
    server.listen(0, "127.0.0.1", () => resolve()),
  );
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

after(async () => {
  sockets.forEach((socket) => socket.disconnect());
  const io = app.locals.io as Server;
  delete app.locals.io;
  await new Promise<void>((resolve) => io.close(() => resolve()));
  await owner`DELETE FROM users WHERE username LIKE ${`${CREATED}%`}`;
  await new Promise<void>((resolve) => server.close(() => resolve()));
  await getDatabase().end();
  await closeOwnerDatabase();
});

async function login(
  username: string,
  password: string,
  client: "web" | "mobile" = "web",
) {
  const response = await fetch(`${baseUrl}/api/v1/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password, client }),
  });
  return {
    status: response.status,
    token: ((await response.json()) as { token?: string }).token ?? "",
  };
}

async function tokenFor(
  username: string,
  password: string,
  client?: "web" | "mobile",
) {
  const { status, token } = await login(username, password, client);
  assert.equal(status, 200, `login as ${username}`);
  return token;
}

const adminToken = () => tokenFor(`${PREFIX}admin`, "admin123");

function request(
  method: "GET" | "POST" | "PATCH" | "DELETE",
  path: string,
  token: string,
  body?: unknown,
) {
  return fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

function me(token: string) {
  return fetch(`${baseUrl}/api/v1/me`, {
    headers: { Authorization: `Bearer ${token}` },
  });
}

// Resolves with the connected socket, or rejects with connect_error.
function open(token: string) {
  const socket = connect(baseUrl, {
    auth: { token },
    transports: ["websocket"],
    reconnection: false,
  });
  sockets.push(socket);
  return new Promise<Socket>((resolve, reject) => {
    socket.once("welcome", () => resolve(socket));
    socket.once("connect_error", reject);
  });
}

async function createAccount(
  token: string,
  username: string,
  role = "OPERATOR",
  lineGroup = "M1_M2",
) {
  const response = await request("POST", "/api/v1/users", token, {
    username,
    password: "first-password-1",
    role,
    lineGroup,
  });
  assert.equal(response.status, 201);
  return (await response.json()) as { userId: number; username: string };
}

test("only an admin may list, create, edit or delete users", async () => {
  const tokens = [
    await tokenFor(`${PREFIX}operator`, "operator123"),
    await tokenFor(`${PREFIX}steward`, "steward123", "mobile"),
  ];
  for (const token of tokens) {
    for (const response of [
      await request("GET", "/api/v1/users", token),
      await request("POST", "/api/v1/users", token, {
        username: `${CREATED}-refused`,
        password: "a-long-password-1",
        role: "ADMIN",
        lineGroup: "M1_M2",
      }),
      // An invalid body is refused for the role first, so it reveals nothing.
      await request("PATCH", `/api/v1/users/${adminId}`, token, {}),
      await request("DELETE", `/api/v1/users/${adminId}`, token),
    ]) {
      assert.equal(response.status, 403);
      assert.equal(
        (await response.json()).error.code,
        ERROR_CODES.ROLE_NOT_PERMITTED,
      );
    }
  }
  const [refused] = await owner`
    SELECT 1 FROM users WHERE username = ${`${CREATED}-refused`}
  `;
  assert.equal(refused, undefined);
});

test("the list has every account in the contract's shape, without passwords", async () => {
  const response = await request("GET", "/api/v1/users", await adminToken());
  assert.equal(response.status, 200);
  const users = (await response.json()) as Record<string, unknown>[];

  const ours = users.filter((user) => String(user.username).startsWith(PREFIX));
  assert.deepEqual(
    ours.map((user) => user.username),
    [
      `${PREFIX}admin`,
      `${PREFIX}analyst`,
      `${PREFIX}analyst-m3m4`,
      `${PREFIX}operator`,
      `${PREFIX}operator-m3m4`,
      `${PREFIX}steward`,
      `${PREFIX}steward-m3m4`,
    ],
  );
  for (const user of users) {
    // user.schema.json allows no other fields, so a password hash fails it.
    assert.deepEqual(validate(user, "user.schema.json"), []);
  }
});

test("administration logs are admin-only and record successful account changes", async () => {
  const path = "/api/v1/admin/logs";
  assert.equal((await fetch(`${baseUrl}${path}`)).status, 401);
  for (const token of [
    await tokenFor(`${PREFIX}operator`, "operator123"),
    await tokenFor(`${PREFIX}steward`, "steward123", "mobile"),
    await tokenFor(`${PREFIX}analyst`, "analyst123"),
  ]) {
    assert.equal((await request("GET", path, token)).status, 403);
  }

  const token = await adminToken();
  for (const query of [
    "limit=101",
    "limit=1&limit=2",
    "beforeId=0",
    "beforeId=2147483648",
    "action=UNKNOWN",
    "action=ACCOUNT_UPDATED&action=ACCOUNT_CREATED",
    "date=2026-02-29",
    "date=2026-03-29&date=2026-03-30",
    "date=0000-03-29",
  ]) {
    assert.equal((await request("GET", `${path}?${query}`, token)).status, 400);
  }
  assert.deepEqual(
    await (await request("GET", `${path}?beforeId=1`, token)).json(),
    [],
  );
  const { userId } = await createAccount(token, `${CREATED}-audit`);
  const password = "audit-password-1";
  assert.equal(
    (await request("PATCH", `/api/v1/users/${userId}`, token, { password }))
      .status,
    200,
  );
  assert.equal(
    (
      await request("PATCH", `/api/v1/users/${adminId}`, token, {
        role: "OPERATOR",
      })
    ).status,
    409,
  );

  async function entry(
    query: string,
    action: AdministrationLogEntry["action"],
  ) {
    const response = await request("GET", `${path}?limit=1${query}`, token);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("cache-control"), "no-store");
    const body = await response.text();
    assert.ok(!body.includes(password));
    const logs = JSON.parse(body) as AdministrationLogEntry[];
    assert.equal(logs.length, 1);
    const [log] = logs;
    assert.deepEqual(validate(log, "administration-log-entry.schema.json"), []);
    assert.equal(log.action, action);
    assert.equal(log.actorUserId, adminId);
    assert.equal(log.actorUsername, `${PREFIX}admin`);
    assert.equal(log.targetId, String(userId));
    return log;
  }

  const accountPath = `/api/v1/users/${userId}`;
  assert.equal((await request("DELETE", accountPath, token)).status, 204);
  assert.equal((await request("DELETE", accountPath, token)).status, 404);
  assert.equal(
    (await request("DELETE", `/api/v1/users/${adminId}`, token)).status,
    409,
  );
  const deletion = await entry("", "ACCOUNT_DELETED");
  const filteredDeletion = await entry(
    "&action=ACCOUNT_DELETED",
    "ACCOUNT_DELETED",
  );
  assert.equal(filteredDeletion.id, deletion.id);
  const edit = await entry(`&beforeId=${deletion.id}`, "ACCOUNT_UPDATED");
  await entry(`&beforeId=${edit.id}`, "ACCOUNT_CREATED");
});

test("administration log filters apply before pagination using Copenhagen calendar days", async () => {
  const token = await adminToken();
  const before = "view351-before-midnight";
  const first = "view351-first-minute";
  const last = "view351-last-minute";
  const otherAction = "view351-other-action";
  const after = "view351-next-midnight";
  try {
    // On 29 March the offset changes from +01:00 to +02:00.
    await owner`
      INSERT INTO administration_logs (action, actor_user_id, occurred_at, target_id)
      VALUES
        ('SCENARIO_UPDATED', ${adminId}, '2026-03-28T22:59:59Z', ${before}),
        ('SCENARIO_UPDATED', ${adminId}, '2026-03-28T23:00:00Z', ${first}),
        ('SCENARIO_UPDATED', ${adminId}, '2026-03-29T21:59:59Z', ${last}),
        ('ACCOUNT_UPDATED', ${adminId}, '2026-03-29T21:59:59Z', ${otherAction}),
        ('SCENARIO_UPDATED', ${adminId}, '2026-03-29T22:00:00Z', ${after})
    `;
    const query =
      "/api/v1/admin/logs?action=SCENARIO_UPDATED&date=2026-03-29&limit=1";
    const ids: string[] = [];
    let cursor = "";
    for (let count = 0; count < 3; count++) {
      const response = await request("GET", query + cursor, token);
      assert.equal(response.status, 200);
      const [log] = (await response.json()) as AdministrationLogEntry[];
      if (!log) break;
      ids.push(log.targetId);
      cursor = `&beforeId=${log.id}`;
    }
    assert.deepEqual(ids, [last, first]);
  } finally {
    await owner`DELETE FROM administration_logs WHERE target_id LIKE 'view351-%'`;
  }
});

test("an admin creates a user who can then sign in", async () => {
  const response = await request("POST", "/api/v1/users", await adminToken(), {
    username: CREATED,
    password: "first-password-1",
    role: "OPERATOR",
    lineGroup: "M3_M4",
  });
  assert.equal(response.status, 201);
  const created = await response.json();
  assert.deepEqual(validate(created, "user.schema.json"), []);
  assert.equal(created.username, CREATED);
  assert.equal(created.lineGroup, "M3_M4");

  const session = await login(CREATED, "first-password-1");
  assert.equal(session.status, 200);
  const signedIn = await (await me(session.token)).json();
  assert.deepEqual(signedIn, {
    userId: created.userId,
    role: "OPERATOR",
    lineGroup: "M3_M4",
  });
});

test("a taken username is refused regardless of casing", async () => {
  const response = await request("POST", "/api/v1/users", await adminToken(), {
    username: `${PREFIX}OPERATOR`,
    password: "a-long-password-1",
    role: "OPERATOR",
    lineGroup: "M1_M2",
  });
  assert.equal(response.status, 409);
  assert.equal((await response.json()).error.code, ERROR_CODES.CONFLICT);
});

test("a body that does not match the contract is refused", async () => {
  const token = await adminToken();
  for (const [method, path, body] of [
    [
      "POST",
      "/api/v1/users",
      {
        username: `${CREATED}-short`,
        password: "short",
        role: "OPERATOR",
        lineGroup: "M1_M2",
      },
    ],
    [
      "POST",
      "/api/v1/users",
      {
        // 7 characters with a digit: one short of the minimum.
        username: `${CREATED}-seven`,
        password: "abcdef1",
        role: "OPERATOR",
        lineGroup: "M1_M2",
      },
    ],
    [
      "POST",
      "/api/v1/users",
      {
        username: `${CREATED}-no-digit`,
        password: "a-long-password",
        role: "OPERATOR",
        lineGroup: "M1_M2",
      },
    ],
    [
      "POST",
      "/api/v1/users",
      {
        username: `${CREATED}-role`,
        password: "a-long-password-1",
        role: "ROOT",
        lineGroup: "M1_M2",
      },
    ],
    ["PATCH", `/api/v1/users/${adminId}`, {}],
    ["PATCH", `/api/v1/users/${adminId}`, { username: "renamed" }],
    // An edit may not set a weaker password than creating an account.
    ["PATCH", `/api/v1/users/${adminId}`, { password: "abcdef1" }],
    ["PATCH", `/api/v1/users/${adminId}`, { password: "a-long-password" }],
  ] as const) {
    const response = await request(method, path, token, body);
    assert.equal(response.status, 400, `${method} ${JSON.stringify(body)}`);
  }
});

test("an edit takes effect and the new password signs in", async () => {
  const admin = await adminToken();
  const user = await createAccount(admin, `${CREATED}-edited`);

  const response = await request(
    "PATCH",
    `/api/v1/users/${user.userId}`,
    admin,
    { lineGroup: "M3_M4", password: "second-password-2" },
  );
  assert.equal(response.status, 200);
  const edited = await response.json();
  assert.deepEqual(validate(edited, "user.schema.json"), []);
  assert.equal(edited.lineGroup, "M3_M4");
  assert.equal(edited.role, "OPERATOR");

  // The old password no longer works; the new one signs in with the new values.
  assert.equal((await login(user.username, "first-password-1")).status, 401);
  const fresh = await tokenFor(user.username, "second-password-2");
  assert.equal((await (await me(fresh)).json()).lineGroup, "M3_M4");
});

test("an edit that changes only the role keeps the password", async () => {
  const admin = await adminToken();
  const user = await createAccount(admin, `${CREATED}-promoted`);

  const response = await request(
    "PATCH",
    `/api/v1/users/${user.userId}`,
    admin,
    { role: "ADMIN" },
  );
  assert.equal(response.status, 200);
  assert.equal((await response.json()).role, "ADMIN");
  assert.equal((await login(user.username, "first-password-1")).status, 200);
});

test("an edit signs the user out and closes their sockets, but no one else's", async () => {
  const admin = await adminToken();
  const user = await createAccount(admin, `${CREATED}-signed-out`);
  const userToken = await tokenFor(user.username, "first-password-1");
  const userSocket = await open(userToken);
  const adminSocket = await open(admin);
  const disconnected = new Promise<string>((resolve) =>
    userSocket.once("disconnect", resolve),
  );

  const response = await request(
    "PATCH",
    `/api/v1/users/${user.userId}`,
    admin,
    { lineGroup: "M3_M4" },
  );
  assert.equal(response.status, 200);

  // The old token is refused, and the open socket is closed by the server.
  assert.equal((await me(userToken)).status, 401);
  assert.equal(await disconnected, "io server disconnect");
  await assert.rejects(open(userToken), { message: "E0001" });
  // The admin who made the edit is not affected.
  assert.equal((await me(admin)).status, 200);
  assert.equal(adminSocket.connected, true);

  // Signing in again gives the new line group.
  const fresh = await tokenFor(user.username, "first-password-1");
  assert.equal((await (await me(fresh)).json()).lineGroup, "M3_M4");
});

test("an admin who edits their own account is signed out", async () => {
  const token = await adminToken();
  const [before] = await owner<{ lineGroup: string }[]>`
    SELECT line_group AS "lineGroup" FROM users WHERE id = ${adminId}
  `;
  const other = before.lineGroup === "M1_M2" ? "M3_M4" : "M1_M2";

  const response = await request("PATCH", `/api/v1/users/${adminId}`, token, {
    lineGroup: other,
  });
  assert.equal(response.status, 200);
  assert.equal((await me(token)).status, 401);

  // Put the line group back for the other tests.
  await owner`UPDATE users SET line_group = ${before.lineGroup} WHERE id = ${adminId}`;
});

test("a disabled user cannot sign in until an admin enables them again", async () => {
  const admin = await adminToken();
  const user = await createAccount(admin, `${CREATED}-disabled`);
  const userToken = await tokenFor(user.username, "first-password-1");
  const userSocket = await open(userToken);
  const disconnected = new Promise<string>((resolve) =>
    userSocket.once("disconnect", resolve),
  );

  const response = await request(
    "PATCH",
    `/api/v1/users/${user.userId}`,
    admin,
    { disabled: true },
  );
  assert.equal(response.status, 200);
  const disabled = await response.json();
  assert.deepEqual(validate(disabled, "user.schema.json"), []);
  assert.equal(disabled.disabled, true);

  // Signed out at once, and the right password no longer signs in.
  assert.equal((await me(userToken)).status, 401);
  assert.equal(await disconnected, "io server disconnect");
  assert.equal((await login(user.username, "first-password-1")).status, 401);

  // Still in the list, marked as disabled.
  const listed = (await (
    await request("GET", "/api/v1/users", admin)
  ).json()) as { userId: number; disabled: boolean }[];
  assert.equal(
    listed.find((entry) => entry.userId === user.userId)?.disabled,
    true,
  );

  const enabled = await request(
    "PATCH",
    `/api/v1/users/${user.userId}`,
    admin,
    { disabled: false },
  );
  assert.equal((await enabled.json()).disabled, false);
  assert.equal((await login(user.username, "first-password-1")).status, 200);
});

test("a deleted user cannot sign in, leaves the list and keeps their row", async () => {
  const admin = await adminToken();
  const user = await createAccount(admin, `${CREATED}-deleted`);
  const userToken = await tokenFor(user.username, "first-password-1");
  const userSocket = await open(userToken);
  const disconnected = new Promise<string>((resolve) =>
    userSocket.once("disconnect", resolve),
  );

  const response = await request(
    "DELETE",
    `/api/v1/users/${user.userId}`,
    admin,
  );
  assert.equal(response.status, 204);

  assert.equal((await me(userToken)).status, 401);
  assert.equal(await disconnected, "io server disconnect");
  assert.equal((await login(user.username, "first-password-1")).status, 401);

  const listed = (await (
    await request("GET", "/api/v1/users", admin)
  ).json()) as { userId: number }[];
  assert.equal(
    listed.some((entry) => entry.userId === user.userId),
    false,
  );

  // A deleted account cannot be edited or deleted again.
  for (const again of [
    await request("PATCH", `/api/v1/users/${user.userId}`, admin, {
      disabled: false,
    }),
    await request("DELETE", `/api/v1/users/${user.userId}`, admin),
  ]) {
    assert.equal(again.status, 404);
  }

  // The row stays, so whatever points to the user keeps pointing to it.
  const [stored] = await owner<{ deleted: boolean }[]>`
    SELECT deleted_at IS NOT NULL AS deleted FROM users WHERE id = ${user.userId}
  `;
  assert.equal(stored.deleted, true);
});

test("an admin cannot disable or delete their own account", async () => {
  const token = await adminToken();
  for (const response of [
    await request("PATCH", `/api/v1/users/${adminId}`, token, {
      disabled: true,
    }),
    await request("DELETE", `/api/v1/users/${adminId}`, token),
  ]) {
    assert.equal(response.status, 409);
    assert.equal((await response.json()).error.code, ERROR_CODES.CONFLICT);
  }

  // Refused before anything was written, so the admin is still signed in.
  assert.equal((await me(token)).status, 200);
  const [stored] = await owner<{ disabled: boolean; deleted: boolean }[]>`
    SELECT is_disabled AS disabled, deleted_at IS NOT NULL AS deleted
    FROM users WHERE id = ${adminId}
  `;
  assert.deepEqual({ ...stored }, { disabled: false, deleted: false });
});

test("an unknown user cannot be deleted", async () => {
  const token = await adminToken();
  for (const id of ["2147483647", "not-a-number", "0"]) {
    const response = await request("DELETE", `/api/v1/users/${id}`, token);
    assert.equal(response.status, 404, id);
  }
});

test("an unknown user cannot be edited", async () => {
  const token = await adminToken();
  for (const id of ["2147483647", "not-a-number", "0"]) {
    const response = await request("PATCH", `/api/v1/users/${id}`, token, {
      lineGroup: "M1_M2",
    });
    assert.equal(response.status, 404, id);
    assert.equal((await response.json()).error.code, ERROR_CODES.NOT_FOUND);
  }
});

test("an admin cannot change their own role, and nothing is changed", async () => {
  const token = await adminToken();
  const response = await request("PATCH", `/api/v1/users/${adminId}`, token, {
    role: "OPERATOR",
  });
  assert.equal(response.status, 409);
  assert.equal((await response.json()).error.code, ERROR_CODES.CONFLICT);

  // Refused before anything was written, so the admin is still signed in.
  assert.equal((await me(token)).status, 200);
  const [stored] = await owner<{ role: string }[]>`
    SELECT role FROM users WHERE id = ${adminId}
  `;
  assert.equal(stored.role, "ADMIN");
});
