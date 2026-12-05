import test from "node:test";
import assert from "node:assert/strict";
import { parseIncidentListQuery } from "../../src/validation/incident-list-query.js";

test("accepts real calendar dates, a line group and no parameters", () => {
  assert.deepEqual(parseIncidentListQuery({}), {
    ok: true,
    filter: { from: undefined, to: undefined, lineGroup: undefined },
  });
  assert.deepEqual(
    parseIncidentListQuery({
      from: "2024-02-29",
      to: "2026-12-31",
      lineGroup: "M3_M4",
    }),
    {
      ok: true,
      filter: { from: "2024-02-29", to: "2026-12-31", lineGroup: "M3_M4" },
    },
  );
  assert.equal(
    parseIncidentListQuery({ from: "2026-01-15", to: "2026-01-15" }).ok,
    true,
  );
});

test("refuses malformed, impossible, repeated and inverted parameters", () => {
  for (const query of [
    { from: "2026-02-29" },
    { from: "2026-1-5" },
    { from: "2026-13-01" },
    { from: "2026-04-31" },
    { from: "0000-01-01" },
    { from: "0999-12-31" },
    { from: "" },
    { from: "not-a-date" },
    { from: ["2026-01-01", "2026-01-02"] },
    { to: "2026-02-29" },
    { to: ["2026-01-01", "2026-01-02"] },
    { from: "2026-05-10", to: "2026-05-09" },
    { lineGroup: "M1" },
    { lineGroup: ["M1_M2", "M3_M4"] },
  ]) {
    assert.equal(
      parseIncidentListQuery(query).ok,
      false,
      JSON.stringify(query),
    );
  }
});
