import { byScoreThenId } from "./bm25ranker.js";
import { STATION_PREFIX } from "./danish-tokenize.js";
import type {
  RankedCandidate,
  ScenarioDocument,
  ScenarioRanker,
  Tokenize,
} from "./types.js";

// The baseline the evaluation (#421) compares BM25 with: only the stations
// count. A scenario scores the share of the stations named in the description
// that it covers, so every other word, the track included, is ignored. A
// description that names no station gives every scenario 0.
export class StationFilterRanker implements ScenarioRanker {
  private readonly tokenize: Tokenize;

  constructor(tokenize: Tokenize) {
    this.tokenize = tokenize;
  }

  rank(description: string, docs: ScenarioDocument[]): RankedCandidate[] {
    const named = this.stationsIn(description);

    return docs
      .map((doc) => {
        const covered = this.stationsIn(doc.text);
        const matched = [...named].filter((station) =>
          covered.has(station),
        ).length;
        return {
          scenarioId: doc.scenarioId,
          score: named.size === 0 ? 0 : matched / named.size,
        };
      })
      .sort(byScoreThenId);
  }

  private stationsIn(text: string): Set<string> {
    return new Set(
      this.tokenize(text).filter((token) => token.startsWith(STATION_PREFIX)),
    );
  }
}
