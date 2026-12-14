import test from "node:test";
import assert from "node:assert/strict";
import {
  FormatError,
  HttpError,
  apiUrl,
  getJson,
} from "../../../src/shared/http/client.ts";

const API = "http://localhost:4010";
const isList = (data) => Array.isArray(data);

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

test("getJson sends the token and returns a valid answer", async () => {
  const { fetchImpl, calls } = mockFetch(200, [1, 2]);

  assert.deepEqual(
    await getJson(API, "/api/v1/scenarios", "abc", isList, fetchImpl),
    [1, 2],
  );
  assert.equal(calls[0].url, `${API}/api/v1/scenarios`);
  assert.equal(calls[0].init.headers.Authorization, "Bearer abc");
});

test("getJson throws an HttpError with the status", async () => {
  const { fetchImpl } = mockFetch(503, {});

  await assert.rejects(
    getJson(API, "/api/v1/scenarios", "abc", isList, fetchImpl),
    (error) =>
      error instanceof HttpError &&
      error.status === 503 &&
      error.message === "GET /api/v1/scenarios failed with 503",
  );
});

test("getJson throws a FormatError for an answer that fails the check", async () => {
  const { fetchImpl } = mockFetch(200, { not: "a list" });

  await assert.rejects(
    getJson(API, "/api/v1/scenarios", "abc", isList, fetchImpl),
    FormatError,
  );
});

test("apiUrl joins the base URL and an API path", () => {
  assert.equal(
    apiUrl(API, "/api/v1/scenarios/DEMO-001?activationId=3"),
    `${API}/api/v1/scenarios/DEMO-001?activationId=3`,
  );
});

test("apiUrl keeps the path relative without a base URL", () => {
  assert.equal(apiUrl("", "/api/v1/scenario-state"), "/api/v1/scenario-state");
  assert.throws(() => apiUrl("", "/api/v1/scenarios/.."), /refusing/);
});

for (const path of [
  "/api/v1/scenarios/..?activationId=1",
  "/api/v1/scenarios/.",
  "/api/v1/scenarios/%2E%2e/users",
  "//evil.example/api",
  "@evil.example/api",
]) {
  test(`apiUrl refuses the path ${path}`, () => {
    assert.throws(() => apiUrl(API, path), /refusing to request/);
  });
}

test("getJson does not send the token to a path with a dot segment", async () => {
  const { fetchImpl, calls } = mockFetch(200, []);

  await assert.rejects(
    getJson(API, "/api/v1/scenarios/../users", "abc", isList, fetchImpl),
    /refusing to request/,
  );
  assert.equal(calls.length, 0);
});
