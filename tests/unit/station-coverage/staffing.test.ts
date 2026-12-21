import test from "node:test";
import assert from "node:assert/strict";
import { requiredStaffing } from "../../../src/shared/scenario/staffing.ts";

// The required staffing the apps show (#507, #542).
test("the server's staffing is the required staffing", () => {
  const state = { staffing: [{ station: "A", required: 3 }] };
  assert.equal(requiredStaffing(state, "A", 1), 3);
});

test("a copy without staffing falls back to minimumStaffing", () => {
  assert.equal(requiredStaffing({}, "A", 1), 1);
});

test("a station the server does not list falls back too", () => {
  const state = { staffing: [{ station: "B", required: 2 }] };
  assert.equal(requiredStaffing(state, "A", 1), 1);
});

test("a station that requires nobody stays at 0", () => {
  const state = { staffing: [{ station: "A", required: 0 }] };
  assert.equal(requiredStaffing(state, "A", 1), 0);
});
