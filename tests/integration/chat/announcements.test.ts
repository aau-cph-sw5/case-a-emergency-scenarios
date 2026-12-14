import "dotenv/config";
import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createServer, type Server as HttpServer } from "node:http";
import type { AddressInfo } from "node:net";
import { Server } from "socket.io";
import { io as connect, type Socket } from "socket.io-client";
import { app } from "../../../src/api/app.js";
import { getDatabase } from "../../../src/api/db/client.js";
import { attachSocketHandlers } from "../../../src/api/realtime/socket-server.js";
import { validate } from "../../../src/api/validation/contract-validator.js";
import { ERROR_CODES } from "../../../src/shared/error-codes.js";
import { seedTestUsers } from "../../../scripts/seeding/seed-test-users.js";
import { seedTestScenarios } from "../helpers.js";

// Global chat (MET-A-032): operators send one-way announcements to all stewards of
// their line group, with or without an active scenario.
const PREFIX = "announcement-";
const sql = getDatabase();

let server: HttpServer;
let baseUrl: string;
let operatorId: number;
const sockets: Socket[] = [];

before(async () => {
  const users = await seedTestUsers(PREFIX);
  // Also clears the activations, so no scenario is active in this file.
  await seedTestScenarios();
  operatorId = users.find(
    (user) => user.role === "OPERATOR" && user.lineGroup === "M1_M2",
  )!.id;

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
  await new Promise<void>((resolve) => server.close(() => resolve()));
  await sql.end();
});

async function login(
  username: string,
  password: string,
  client: "web" | "mobile",
): Promise<string> {
  const response = await fetch(`${baseUrl}/api/v1/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password, client }),
  });
  assert.equal(response.status, 200, `login as ${username}`);
  return ((await response.json()) as { token: string }).token;
}

const operator = () => login(`${PREFIX}operator`, "operator123", "web");
const steward = () => login(`${PREFIX}steward`, "steward123", "mobile");
const otherGroupSteward = () =>
  login(`${PREFIX}steward-m3m4`, "steward123", "mobile");

function api(path: string, token: string, body?: unknown) {
  return fetch(`${baseUrl}${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}

function announcement(text: string) {
  return {
    clientMessageId: randomUUID(),
    text,
    writtenAt: new Date().toISOString(),
  };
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

function record(socket: Socket, event: string) {
  const got: unknown[] = [];
  socket.on(event, (payload: unknown) => got.push(payload));
  return got;
}

test("an operator sends an announcement outside a scenario, and the line group's stewards can read it", async () => {
  const operatorToken = await operator();
  const body = announcement("Vi mangler en ekstra steward på Station C.");

  const response = await api("/api/v1/announcements", operatorToken, body);
  assert.equal(response.status, 201);
  const sent = await response.json();
  assert.deepEqual(validate(sent, "announcement.schema.json"), []);
  assert.equal(sent.text, body.text);
  assert.equal(sent.senderName, `${PREFIX}operator`);
  assert.equal(sent.clientMessageId, body.clientMessageId);

  // A steward of the same line group reads it, newest first.
  const newer = await api(
    "/api/v1/announcements",
    operatorToken,
    announcement("Savnet person: dreng på 8 år i rød jakke."),
  );
  const listed = (await (
    await api("/api/v1/announcements", await steward())
  ).json()) as { id: number }[];
  assert.deepEqual(
    listed.slice(0, 2).map((item) => item.id),
    [(await newer.json()).id, sent.id],
  );
  for (const item of listed) {
    assert.deepEqual(validate(item, "announcement.schema.json"), []);
  }

  // The other line group never sees it.
  const other = (await (
    await api("/api/v1/announcements", await otherGroupSteward())
  ).json()) as { id: number }[];
  assert.equal(
    other.some((item) => item.id === sent.id),
    false,
  );
});

test("a steward cannot send to global chat", async () => {
  const response = await api(
    "/api/v1/announcements",
    await steward(),
    announcement("Svar"),
  );
  assert.equal(response.status, 403);
  assert.equal(
    (await response.json()).error.code,
    ERROR_CODES.ROLE_NOT_PERMITTED,
  );
});

test("an invalid announcement is refused and nothing is stored", async () => {
  const operatorToken = await operator();
  const [{ count: before }] = await sql<{ count: number }[]>`
    SELECT count(*)::int AS count FROM announcements
  `;
  for (const body of [
    { ...announcement("x"), text: "   " },
    { ...announcement("x"), text: "x".repeat(1001) },
    { ...announcement("x"), clientMessageId: "not-a-uuid" },
    { text: "Mangler felter" },
  ]) {
    const response = await api("/api/v1/announcements", operatorToken, body);
    assert.equal(response.status, 400, JSON.stringify(body).slice(0, 60));
  }
  const [{ count: afterwards }] = await sql<{ count: number }[]>`
    SELECT count(*)::int AS count FROM announcements
  `;
  assert.equal(afterwards, before);
});

test("a repeat is stored, logged and sent once, and a reused id with other text is refused", async () => {
  const operatorToken = await operator();
  const stewardSocket = await open(await steward());
  const operatorSocket = await open(operatorToken);
  const otherSocket = await open(await otherGroupSteward());
  const stewardGot = record(stewardSocket, "announcement");
  const operatorGot = record(operatorSocket, "announcement");
  const otherGot = record(otherSocket, "announcement");

  const body = announcement("Husk pause ved skiftet kl. 14.");
  const first = await api("/api/v1/announcements", operatorToken, body);
  const repeat = await api("/api/v1/announcements", operatorToken, body);
  assert.equal(first.status, 201);
  assert.equal(repeat.status, 200);
  const stored = await first.json();
  assert.deepEqual(await repeat.json(), stored);

  const reused = await api("/api/v1/announcements", operatorToken, {
    ...body,
    text: "Noget andet",
  });
  assert.equal(reused.status, 409);
  assert.equal((await reused.json()).error.code, ERROR_CODES.CONFLICT);

  // One row and one log event, by the operator, for the line group.
  const rows = await sql`
    SELECT 1 FROM announcements WHERE client_message_id = ${body.clientMessageId}
  `;
  assert.equal(rows.length, 1);
  const events = await sql<
    {
      actorId: string;
      actorRole: string;
      line: string;
      activationId: string | null;
      payload: { text: string };
    }[]
  >`
    SELECT actor_id, actor_role, line, activation_id, payload
    FROM incident_events
    WHERE type = 'ANNOUNCEMENT_SENT' AND subject_id = ${String(stored.id)}
  `;
  assert.equal(events.length, 1);
  assert.deepEqual(
    {
      actorId: events[0].actorId,
      actorRole: events[0].actorRole,
      line: events[0].line,
      activationId: events[0].activationId,
      text: events[0].payload.text,
    },
    {
      actorId: String(operatorId),
      actorRole: "OPERATOR",
      line: "M1_M2",
      activationId: null,
      text: body.text,
    },
  );

  // Sent live once to the line group's stewards and operators, not further.
  await new Promise((resolve) => setTimeout(resolve, 200));
  for (const got of [stewardGot, operatorGot]) {
    assert.equal(got.length, 1);
    assert.equal(
      (got[0] as { announcement: { id: number } }).announcement.id,
      stored.id,
    );
  }
  assert.deepEqual(otherGot, []);
});
