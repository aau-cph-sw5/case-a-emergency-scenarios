import { test } from "node:test";
import assert from "node:assert/strict";
import { findOwnAssignment } from "../../../src/mobile/positions/own-assignment.ts";

const deployments = [
  { status: "MANNED", staff: "steward-other", fulfills: "FOR" },
  { status: "PENDING", staff: "steward-test", fulfills: "KN" },
  { status: "UNMANNED", staff: null, fulfills: "KGN" },
];

test("finds the deployment whose staff is the logged-in user", () => {
  assert.deepEqual(findOwnAssignment(deployments, "steward-test"), {
    status: "PENDING",
    staff: "steward-test",
    fulfills: "KN",
  });
});

test("returns undefined when the steward has no deployment", () => {
  assert.equal(findOwnAssignment(deployments, "steward-unassigned"), undefined);
});

test("returns undefined without a user id, even if a deployment has no staff", () => {
  assert.equal(findOwnAssignment(deployments, null), undefined);
  assert.equal(findOwnAssignment(deployments, undefined), undefined);
  assert.equal(findOwnAssignment(deployments, ""), undefined);
});

test("returns undefined when there are no deployments", () => {
  assert.equal(findOwnAssignment([], "steward-test"), undefined);
});

// Since #193 the userId is a numeric database id, while staff is text.
test("matches a numeric user id against staff written as text", () => {
  const withNumericIds = [
    { status: "MANNED", staff: "2", fulfills: "FOR" },
    { status: "PENDING", staff: "1", fulfills: "KN" },
  ];
  assert.equal(findOwnAssignment(withNumericIds, 1)?.fulfills, "KN");
});

test("matches when staff arrives as a number", () => {
  const withNumberStaff = [{ status: "PENDING", staff: 1, fulfills: "KN" }];
  assert.equal(findOwnAssignment(withNumberStaff, "1")?.fulfills, "KN");
  assert.equal(findOwnAssignment(withNumberStaff, 2), undefined);
});

test("does not match 0 against a deployment without staff", () => {
  const unmanned = [{ status: "UNMANNED", staff: null, fulfills: "KGN" }];
  assert.equal(findOwnAssignment(unmanned, 0), undefined);
});

// A checked-out deployment keeps its staff (#289); the newer one wins (#310).
test("prefers a deployment that is not checked out", () => {
  const movedOn = [
    { status: "CHECKED_OUT", staff: "1", fulfills: "KN" },
    { status: "PENDING", staff: "1", fulfills: "KGN" },
  ];
  assert.equal(findOwnAssignment(movedOn, 1)?.fulfills, "KGN");
  const onlyCheckedOut = [
    { status: "CHECKED_OUT", staff: "1", fulfills: "KN" },
  ];
  assert.equal(findOwnAssignment(onlyCheckedOut, 1)?.status, "CHECKED_OUT");
});

test("picks the latest checkout when the steward has checked out of several stations", () => {
  const checkedOut = [
    {
      status: "CHECKED_OUT",
      staff: "1",
      fulfills: "FB",
      reportedAt: "2026-11-09T08:00:00Z",
    },
    {
      status: "CHECKED_OUT",
      staff: "1",
      fulfills: "KN",
      reportedAt: "2026-11-09T09:00:00Z",
    },
    {
      status: "CHECKED_OUT",
      staff: "1",
      fulfills: "FOR",
      reportedAt: "2026-11-09T08:30:00Z",
    },
  ];
  assert.equal(findOwnAssignment(checkedOut, 1)?.fulfills, "KN");
});
