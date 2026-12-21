import { test } from "node:test";
import assert from "node:assert/strict";
import {
  calibrationCatalogue,
  evaluate,
  labelledDescriptions,
  rankOfCorrect,
} from "../../../scripts/evaluation/scenario-suggestion-evaluation.ts";

test("ranks a right answer first when it scores highest", () => {
  const ranked = [
    { scenarioId: "KGN-KHC-1", score: 1 },
    { scenarioId: "KGN-KHC-2", score: 0.5 },
  ];

  assert.equal(rankOfCorrect(ranked, ["KGN-KHC-1"]), 1);
});

test("counts a tie with a wrong scenario against the right answer", () => {
  // KGN-KHC-1 is first only because of its id.
  const ranked = [
    { scenarioId: "KGN-KHC-1", score: 1 },
    { scenarioId: "KGN-KHC-2", score: 1 },
  ];

  assert.equal(rankOfCorrect(ranked, ["KGN-KHC-1"]), 2);
  assert.equal(rankOfCorrect(ranked, ["KGN-KHC-2"]), 2);
});

test("does not count a tie between two right answers", () => {
  const ranked = [
    { scenarioId: "KGN-KHC-1", score: 1 },
    { scenarioId: "KN-KGN-1", score: 1 },
    { scenarioId: "KGN-KHC-2", score: 0.5 },
  ];

  assert.equal(rankOfCorrect(ranked, ["KN-KGN-1", "KGN-KHC-1"]), 1);
});

test("gives undefined when no right answer is in the list", () => {
  assert.equal(
    rankOfCorrect([{ scenarioId: "FB-FOR-1", score: 1 }], ["KGN-KHC-1"]),
    undefined,
  );
});

test("counts top-one, top-three and correct none", () => {
  // A fake ranker with fixed scores per description.
  const scores = {
    right: [
      { scenarioId: "A", score: 0.9 },
      { scenarioId: "B", score: 0.1 },
    ],
    second: [
      { scenarioId: "B", score: 0.9 },
      { scenarioId: "A", score: 0.5 },
    ],
    vague: [
      { scenarioId: "A", score: 0.1 },
      { scenarioId: "B", score: 0.1 },
    ],
    wrong: [
      { scenarioId: "B", score: 0.9 },
      { scenarioId: "A", score: 0.1 },
    ],
  };
  const ranker = { rank: (description) => scores[description] };

  const result = evaluate(
    ranker,
    0.15,
    [],
    [
      { description: "right", correct: ["A"] },
      { description: "second", correct: ["A"] },
      { description: "vague", correct: [] },
      { description: "wrong", correct: [] },
    ],
  );

  assert.deepEqual(result.topOne, { hits: 1, of: 2 });
  assert.deepEqual(result.topThree, { hits: 2, of: 2 });
  assert.deepEqual(result.correctNone, { hits: 1, of: 2 });
  assert.deepEqual(
    result.rows.map((r) => r.rank),
    [1, 2, "none", "miss"],
  );
});

test("does not count a right answer below the threshold", () => {
  const ranker = {
    rank: () => [
      { scenarioId: "B", score: 0.9 },
      { scenarioId: "A", score: 0.1 },
    ],
  };

  const result = evaluate(
    ranker,
    0.15,
    [],
    [{ description: "x", correct: ["A"] }],
  );

  assert.deepEqual(result.topThree, { hits: 0, of: 1 });
  assert.equal(result.rows[0].rank, "miss");
});

test("every label names a scenario in the catalogue", () => {
  const ids = new Set(calibrationCatalogue().map((doc) => doc.scenarioId));

  for (const { description, correct } of labelledDescriptions) {
    for (const id of correct) assert.ok(ids.has(id), `${description}: ${id}`);
  }
});
