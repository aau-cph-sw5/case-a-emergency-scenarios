// Compares BM25 with the station filter on the invented calibration catalogue
// (#421). Run with: npm run eval:suggestion
import { BM25Ranker } from "../../src/api/services/scenario-suggestion/bm25ranker.js";
import { RANKER_THRESHOLD } from "../../src/api/services/scenario-suggestion/confidence.js";
import { createDanishTokenize } from "../../src/api/services/scenario-suggestion/danish-tokenize.js";
import { StationFilterRanker } from "../../src/api/services/scenario-suggestion/station-filter-ranker.js";
import {
  calibrationCatalogue,
  type Count,
  evaluate,
  stations,
} from "./scenario-suggestion-evaluation.js";

const tokenize = createDanishTokenize(stations);
const docs = calibrationCatalogue();
const bm25 = new BM25Ranker(tokenize);
const stationFilter = new StationFilterRanker(tokenize);

// The thresholds BM25's decision is shown for, on the ranker's own 0..1 score.
// The operator sees that score lifted (liftScore), with the same decisions.
// The station filter has no threshold of its own: it answers "none" when its
// top score is 0, that is, when the description names no station that a
// scenario covers.
const THRESHOLDS = [0, 0.05, 0.1, RANKER_THRESHOLD, 0.2, 0.25, 0.3];

const percent = ({ hits, of }: Count) =>
  `${hits}/${of} (${Math.round((hits / of) * 100)} %)`;

console.log(`${docs.length} invented scenarios\n`);

// 1. Ranking: both with threshold 0, so only a score of 0 gives the full list
// and the order alone is measured.
const ranking = {
  BM25: evaluate(bm25, 0, docs),
  "Station filter": evaluate(stationFilter, 0, docs),
};
console.log("Ranking (threshold 0 for both)");
console.table(
  Object.fromEntries(
    Object.entries(ranking).map(([name, r]) => [
      name,
      { "top-one": percent(r.topOne), "top-three": percent(r.topThree) },
    ]),
  ),
);

// 2. Decision: when to suggest and when to give the full list.
const decisions = [
  ...THRESHOLDS.map((threshold) => ({
    name: `BM25, threshold ${threshold}${threshold === RANKER_THRESHOLD ? " (current)" : ""}`,
    result: evaluate(bm25, threshold, docs),
  })),
  { name: "Station filter", result: ranking["Station filter"] },
];
console.log("Decision: suggest, or give the full list");
console.table(
  Object.fromEntries(
    decisions.map(({ name, result }) => [
      name,
      {
        "top-one": percent(result.topOne),
        "top-three": percent(result.topThree),
        'correct "none"': percent(result.correctNone),
      },
    ]),
  ),
);

// Per description: the rank of the right answer, "none" for the full list,
// or "miss" for a suggestion without the right answer.
const current = evaluate(bm25, RANKER_THRESHOLD, docs);
console.table(
  current.rows.map((row, i) => ({
    description: row.description.slice(0, 50),
    "BM25 ranking": ranking.BM25.rows[i].rank,
    "Station filter": ranking["Station filter"].rows[i].rank,
    [`BM25 at ${RANKER_THRESHOLD}`]: row.rank,
  })),
);
