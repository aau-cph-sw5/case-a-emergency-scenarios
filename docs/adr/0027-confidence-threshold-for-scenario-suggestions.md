# ADR 0027. Use the BM25 Score as Confidence and Suggest Above 0.15

**Status.** Proposed
**Date.** 2026-11-18
**Revised.** 2026-12-16: renumbered from 0014, which ADR 0014 (steward notifications through FCM) also uses. Pull request #430 merged that ADR into `dev` after this one, but most references to ADR 0014 in the code are to it.
**Deciders.** Oskar Mortensen, Group 9
**Related backlog items.** MET-A-019 (#19, #354, #355, #356, #421)

## Context

MET-A-019 requires that the operator is told when no candidate is good enough,
and offered the full list instead of a poor ranking. That needs a confidence
that is deterministic and means the same for every description.

The ranker from #355 already divides each BM25 score by the best score the
description could get, so its scores are in 0..1 and are not relative to the
top candidate. The Danish tokenizer from #354 turns station names and codes
into one token each and removes stopwords. No labelled Danish descriptions
exist yet; the evaluation (#421) will measure on them.

## Decision

The confidence is the ranker's score. A second scorer, such as a re-scoring
model, can replace it behind `ConfidenceScorer` with its own threshold.

The caller builds the ranker and passes it to `suggestScenarios`, the same way
the ranker takes its tokenizer, so the confidence code needs no station list.

A candidate is suggested when its confidence exceeds 0.15, with the Danish
tokenizer and `includeUnknownTerms: true`. On an invented M1/M2 catalogue,
every description that names a segment scored at least 0.280 and every one
that only names a track scored at most 0.135, so 0.15 lies between them. The
measurements are in the reference doc and in a test.

The threshold leans towards the full list. A wrong fallback costs the operator
a search in the list; a wrong shortlist can lead to the wrong plan.

## Consequences

- Descriptions with many words that match no scenario fall back to the full
  list even when they name the right segment or station.
- A description that names a station but no incident on the track still gets
  that station's scenarios, and a very short one such as "Spor 1" scores 1
  although many scenarios tie. A lexical score cannot tell these apart.
- The calibration test fails when the ranker or the tokenizer changes the
  decisions, which is the signal to choose the threshold again.
- Rejected: `includeUnknownTerms: false`. Every description that matches any
  word then scores 1.0, so the threshold cannot separate good from vague
  matches.

## Amendment (#488)

The 0.15 above is a threshold on the raw BM25 score. The confidence shown to
the operator is now that score lifted by `liftScore(s) = 1 - (1 - s)^3`, so the
ranker's threshold on the shown scale is `liftScore(0.15)` = 0.3859. The
decisions and the order are unchanged. Each scorer carries its own threshold,
and `suggestScenarios` throws for a scorer without one. Only the first 3 unknown
terms count against the best possible score. The scales are described in
[scenario-suggestion-confidence.md](../reference/scenario-suggestion-confidence.md).
