// The internal evaluation of scenario suggestion (#421): an invented catalogue,
// descriptions labelled with the right answer, and the counting. Used by
// scripts/evaluation/evaluate-scenario-suggestion.ts and the calibration test.
import { readFileSync } from "node:fs";
import { applyThreshold } from "../../src/api/services/scenario-suggestion/confidence.js";
import type { Station } from "../../src/api/services/scenario-suggestion/danish-tokenize.js";
import { toDocument } from "../../src/api/services/scenario-suggestion/to-document.js";
import type {
  RankedCandidate,
  ScenarioDocument,
  ScenarioRanker,
} from "../../src/api/services/scenario-suggestion/types.js";

export const stations: Station[] = JSON.parse(
  readFileSync(
    new URL("../../docs/scenario-state/stations.json", import.meta.url),
    "utf8",
  ),
);

// Invented, not Metro's scenarios: one per M1/M2 segment and track (42), named
// "<scenario>-<track>" such as "KGN-KHC-1".
export function calibrationCatalogue(): ScenarioDocument[] {
  const name = new Map(stations.map((s) => [s.code, s.name]));
  const lines = [
    "VAN FL LIT SOT FB FOR KN KGN KHC AMB LGP ØSV AMS FEØ KSA CPH",
    "KHC ISB UNI KHS BC ØRE VEA",
  ].map((line) => line.split(" "));

  return lines.flatMap((line) =>
    line.slice(1).flatMap((b, i) => {
      const a = line[i];
      const names = [name.get(a) ?? a, name.get(b) ?? b];
      return [1, 2].map((trackNumber) =>
        toDocument(
          {
            scenarioId: `${a}-${b}-${trackNumber}`,
            name: `Enkeltsporsdrift ${names[0]} - ${names[1]}`,
            covers: [{ stationA: a, stationB: b, trackNumber }],
          },
          names,
        ),
      );
    }),
  );
}

export type LabelledDescription = {
  description: string;
  /** The scenarios that are a right first suggestion. Empty: the full list is right. */
  correct: readonly string[];
};

// The descriptions the threshold was chosen on (#374), each with the right
// answer. Where the description doesn't say the track, or names one station
// between two segments, every scenario it fits is right.
export const labelledDescriptions: LabelledDescription[] = [
  {
    description: "Sporskiftefejl ved Nørreport, spor 1 mod Kongens Nytorv",
    correct: ["KN-KGN-1"],
  },
  {
    description: "Signalfejl mellem Kongens Nytorv og Christianshavn spor 1",
    correct: ["KGN-KHC-1"],
  },
  {
    description: "Signalfejl mellem Kongens Nytrov og Christianshvan spor 1",
    correct: ["KGN-KHC-1"],
  },
  { description: "Problem ved KGN spor 1", correct: ["KN-KGN-1", "KGN-KHC-1"] },
  {
    description: "Defekt tog spor 2 Ørestad Vestamager",
    correct: ["ØRE-VEA-2"],
  },
  {
    description: "Strømsvigt på strækningen VAN FL spor 1",
    correct: ["VAN-FL-1"],
  },
  {
    description: "Ingen kørestrøm mellem Frederiksberg og Forum",
    correct: ["FB-FOR-1", "FB-FOR-2"],
  },
  {
    description: "Tog holder stille mellem FOR og KN på spor 2",
    correct: ["FOR-KN-2"],
  },
  {
    description:
      "Der er en person i sporet ved Amagerbro, spor 2 er spærret mod Lergravsparken",
    correct: ["AMB-LGP-2"],
  },
  {
    description: "tog holder stille mellem for og kn på spor 2",
    correct: ["FOR-KN-2"],
  },
  {
    description:
      "Hej, vi har lige fået en melding fra føreren om at toget er gået i stå og ikke kan køre videre, det er mellem Christianshavn og Amagerbro på spor 1",
    correct: ["KHC-AMB-1"],
  },
  {
    description:
      "Nødbremse aktiveret på Forum, toget holder ved perronen spor 1",
    correct: ["FB-FOR-1", "FOR-KN-1"],
  },
  { description: "Passager med akut sygdom i toget", correct: [] },
  { description: "Der er problemer med elevatoren", correct: [] },
  { description: "Elevatoren på Nørreport er i stykker", correct: [] },
  { description: "Spor 2 er lukket", correct: [] },
  { description: "Spor 1", correct: [] },
];

// The position of the best right answer, counting every wrong scenario that
// scores at least as high, so a tie with a wrong scenario is never won by the
// order of the ids. Undefined when no right answer is in the list.
export function rankOfCorrect(
  ranked: readonly RankedCandidate[],
  correct: readonly string[],
): number | undefined {
  const best = ranked.find((c) => correct.includes(c.scenarioId));
  if (best === undefined) return undefined;
  const wrongAtLeastAsHigh = ranked.filter(
    (c) => !correct.includes(c.scenarioId) && c.score >= best.score,
  ).length;
  return 1 + wrongAtLeastAsHigh;
}

export type Count = { hits: number; of: number };

export type Evaluation = {
  topOne: Count;
  topThree: Count;
  correctNone: Count;
  rows: { description: string; rank: number | "none" | "miss" }[];
};

// Runs one ranker on every description. Below the threshold the operator gets
// the full list, as with the endpoint (applyThreshold). A description with a
// right answer counts towards top-one and top-three, one without towards
// correct-"none".
export function evaluate(
  ranker: ScenarioRanker,
  threshold: number,
  docs: ScenarioDocument[],
  descriptions: readonly LabelledDescription[] = labelledDescriptions,
): Evaluation {
  const result: Evaluation = {
    topOne: { hits: 0, of: 0 },
    topThree: { hits: 0, of: 0 },
    correctNone: { hits: 0, of: 0 },
    rows: [],
  };

  for (const { description, correct } of descriptions) {
    const ranked = ranker.rank(description, docs);
    const suggested = applyThreshold(ranked, threshold).status === "CONFIDENT";

    if (correct.length === 0) {
      result.correctNone.of++;
      if (!suggested) result.correctNone.hits++;
      result.rows.push({ description, rank: suggested ? "miss" : "none" });
      continue;
    }

    const shown = ranked.filter((c) => c.score > threshold);
    const rank = suggested ? rankOfCorrect(shown, correct) : undefined;
    result.topOne.of++;
    result.topThree.of++;
    if (rank === 1) result.topOne.hits++;
    if (rank !== undefined && rank <= 3) result.topThree.hits++;
    result.rows.push({
      description,
      rank: rank ?? (suggested ? "miss" : "none"),
    });
  }

  return result;
}
