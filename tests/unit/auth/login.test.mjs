import test from "node:test";
import assert from "node:assert/strict";
import {
  InvalidCredentialsError,
  lineGroupFromToken,
  login,
  userIdFromToken,
} from "../../../src/shared/auth/login.ts";

const API = "http://localhost:4010";

function mockFetch(status, body) {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ url, init });
    return {
      status,
      ok: status >= 200 && status < 300,
      json: async () => body,
    };
  };
  return { fetchImpl, calls };
}

test("returns the token, role, and expiry from a valid response", async () => {
  const { fetchImpl, calls } = mockFetch(200, {
    token: "abc",
    role: "STEWARD",
    expiresAt: "2026-11-20T12:00:00.000Z",
  });

  const session = await login(API, "steward-test", "pw", "mobile", fetchImpl);

  assert.deepEqual(session, {
    token: "abc",
    role: "STEWARD",
    expiresAt: "2026-11-20T12:00:00.000Z",
  });
  assert.equal(calls[0].url, `${API}/api/v1/auth/login`);
  assert.equal(calls[0].init.method, "POST");
  assert.deepEqual(JSON.parse(calls[0].init.body), {
    username: "steward-test",
    password: "pw",
    client: "mobile",
  });
});

test("throws InvalidCredentialsError on 401", async () => {
  const { fetchImpl } = mockFetch(401, {
    error: { code: "E0102", message: "Invalid credentials" },
  });

  await assert.rejects(
    login(API, "steward-test", "wrong", "mobile", fetchImpl),
    InvalidCredentialsError,
  );
});

test("throws an error with the status on other failures", async () => {
  const { fetchImpl } = mockFetch(500, {});

  await assert.rejects(login(API, "u", "p", "mobile", fetchImpl), /500/);
});

test("rejects a response with an unknown role or no token", async () => {
  for (const body of [
    { token: "abc", role: "UNKNOWN" },
    { role: "OPERATOR" },
    [],
  ]) {
    const { fetchImpl } = mockFetch(200, body);
    await assert.rejects(
      login(API, "u", "p", "mobile", fetchImpl),
      /unexpected format/,
    );
  }
});

// An unsigned token with the payload the server signs ({ userId, role }).
const tokenWith = (payload) =>
  [
    Buffer.from('{"alg":"HS256"}').toString("base64url"),
    Buffer.from(JSON.stringify(payload)).toString("base64url"),
    "signature",
  ].join(".");

test("userIdFromToken reads the user id without a request", () => {
  assert.equal(
    userIdFromToken(tokenWith({ userId: "steward-test", role: "STEWARD" })),
    "steward-test",
  );
});

test("userIdFromToken returns the database id as a string", () => {
  assert.equal(userIdFromToken(tokenWith({ userId: 7, role: "STEWARD" })), "7");
});

test("lineGroupFromToken reads the line group, or null without a valid one", () => {
  assert.equal(
    lineGroupFromToken(tokenWith({ userId: 7, lineGroup: "M3_M4" })),
    "M3_M4",
  );
  for (const token of [
    "not-a-jwt",
    tokenWith({ userId: 7 }),
    tokenWith({ userId: 7, lineGroup: "M5" }),
  ]) {
    assert.equal(lineGroupFromToken(token), null);
  }
});

test("userIdFromToken returns null for a token it cannot read", () => {
  for (const token of ["", "not-a-jwt", tokenWith({ role: "STEWARD" })]) {
    assert.equal(userIdFromToken(token), null);
  }
});
