import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createDanishTokenize } from "../../../src/api/services/scenario-suggestion/danish-tokenize.ts";
import { StationFilterRanker } from "../../../src/api/services/scenario-suggestion/station-filter-ranker.ts";

const stations = JSON.parse(
  readFileSync(
    new URL("../../../docs/scenario-state/stations.json", import.meta.url),
  ),
);
const ranker = new StationFilterRanker(createDanishTokenize(stations));

const docs = [
  { scenarioId: "KN-KGN-1", text: "Enkeltsporsdrift KN KGN spor 1" },
  { scenarioId: "KGN-KHC-2", text: "Enkeltsporsdrift KGN KHC spor 2" },
  { scenarioId: "KGN-KHC-1", text: "Enkeltsporsdrift KGN KHC spor 1" },
  { scenarioId: "FB-FOR-1", text: "Enkeltsporsdrift FB FOR spor 1" },
];

test("returns an empty list when there are no documents", () => {
  assert.deepEqual(ranker.rank("Signalfejl ved KGN", []), []);
});

test("scores the share of the named stations a scenario covers", () => {
  assert.deepEqual(ranker.rank("Signalfejl mellem KN og KHC", docs), [
    { scenarioId: "KGN-KHC-1", score: 0.5 },
    { scenarioId: "KGN-KHC-2", score: 0.5 },
    { scenarioId: "KN-KGN-1", score: 0.5 },
    { scenarioId: "FB-FOR-1", score: 0 },
  ]);
});

test("gives 1 to a scenario that covers every named station", () => {
  const [top] = ranker.rank("Ingen strøm mellem KGN og KHC", docs);

  assert.deepEqual(top, { scenarioId: "KGN-KHC-1", score: 1 });
});

test("counts a station named by its name the same as by its code", () => {
  assert.deepEqual(
    ranker.rank("Signalfejl ved Kongens Nytorv", docs),
    ranker.rank("Signalfejl ved KGN", docs),
  );
});

test("ignores every word but the stations, the track included", () => {
  // Both tracks between KGN and KHC tie, ordered by scenarioId.
  assert.deepEqual(
    ranker.rank("Sporskiftefejl mellem KGN og KHC spor 2", docs).slice(0, 2),
    [
      { scenarioId: "KGN-KHC-1", score: 1 },
      { scenarioId: "KGN-KHC-2", score: 1 },
    ],
  );
});

test("gives every scenario 0 when the description names no station", () => {
  const results = ranker.rank("Spor 2 er lukket", docs);

  assert.equal(results.length, docs.length);
  assert.ok(results.every((r) => r.score === 0));
});

test("counts a station named twice once", () => {
  assert.deepEqual(
    ranker.rank("KGN, ved KGN mod Kongens Nytorv", docs),
    ranker.rank("KGN", docs),
  );
});
