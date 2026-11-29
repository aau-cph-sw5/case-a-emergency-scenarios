// Compares BM25 with the station filter on the invented calibration catalogue
// (#421). Run with: npm run eval:suggestion
import { BM25Ranker } from "../src/services/scenario-suggestion/bm25ranker.js";
import { DEFAULT_CONFIDENCE_THRESHOLD } from "../src/services/scenario-suggestion/confidence.js";
import { createDanishTokenize } from "../src/services/scenario-suggestion/danish-tokenize.js";
import { StationFilterRanker } from "../src/services/scenario-suggestion/station-filter-ranker.js";
import {
  calibrationCatalogue,
  type Count,
  evaluate,
  stations,
} from "./lib/scenario-suggestion-evaluation.js";

const tokenize = createDanishTokenize(stations);
const docs = calibrationCatalogue();

// The station filter answers "none" when its top score is 0: the description
// names no station, or none that a scenario covers.
const rankers = [
  {
    name: "BM25",
    ranker: new BM25Ranker(tokenize),
    threshold: DEFAULT_CONFIDENCE_THRESHOLD,
  },
  {
    name: "Station filter",
    ranker: new StationFilterRanker(tokenize),
    threshold: 0,
  },
];

const results = rankers.map(({ name, ranker, threshold }) => ({
  name,
  ...evaluate(ranker, threshold, docs),
}));

const percent = ({ hits, of }: Count) =>
  `${hits}/${of} (${Math.round((hits / of) * 100)} %)`;

console.log(`${docs.length} invented scenarios\n`);
console.table(
  Object.fromEntries(
    results.map((r) => [
      r.name,
      {
        "top-one": percent(r.topOne),
        "top-three": percent(r.topThree),
        'correct "none"': percent(r.correctNone),
      },
    ]),
  ),
);

// Per description: the rank of the right answer, "none" for the full list,
// or "miss" for a suggestion without the right answer.
console.table(
  results[0].rows.map((row, i) =>
    Object.fromEntries([
      ["description", row.description.slice(0, 50)],
      ...results.map((r) => [r.name, r.rows[i].rank]),
    ]),
  ),
);
