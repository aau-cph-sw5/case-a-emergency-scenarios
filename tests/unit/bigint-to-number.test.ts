import test from "node:test";
import assert from "node:assert/strict";
import { bigintToNumber } from "../../src/db/client.js";

test("converts a BIGINT string a number holds exactly", () => {
  assert.equal(bigintToNumber("42"), 42);
  assert.equal(bigintToNumber("9007199254740991"), Number.MAX_SAFE_INTEGER);
});

test("refuses a BIGINT a number would round", () => {
  assert.throws(() => bigintToNumber("9007199254740993"), RangeError);
});
