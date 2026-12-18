# Case A glossary

This file holds the names Case A made up for its own model, the steward flow and the code. Metro's own terms, such as scenario, steward, pendulum and crossover, are in [the semester glossary](https://github.com/aau-cph-sw5/semester-docs/blob/main/docs/12-glossary.md). Where a word appears in both, the semester glossary gives Metro's meaning and this file gives the meaning in our code.

Each entry links to the file that defines or decides it. If the code and this file disagree, the code wins: fix this file.

## Scenario and network model

| Term | Meaning in Case A | Source |
|---|---|---|
| **Line group** | The unit that separates data and access: `M1_M2` or `M3_M4`. Every scenario, activation and user belongs to exactly one line group, and a user only sees their own. Based on Metro's answer at the sprint 3 review. | [ADR 0019](../adr/0019-separate-data-and-access-by-line-group.md), [domain model](domain-model.md) |
| **Scenario ID** | The stable identifier of a scenario, kept apart from its display name so activations and history survive a rename. | [domain model](domain-model.md) |
| **Scenario version** | An immutable snapshot of a scenario's operating patterns, station requirements and passenger information. Editing a scenario creates a new version. The scenario points to its current version. | [ADR 0020](../adr/0020-version-scenarios-and-pin-activations.md), [domain model](domain-model.md) |
| **Operating pattern** | One train pattern in a scenario version: line, operation type (pendulum or roundtrip), route code, track number (1, 2, or 12 for both), maximum trains and headway. | [ADR 0012](../adr/0012-metro-network-and-operating-patterns.md), [domain model](domain-model.md) |
| **Roundtrip** | Our name for the operation type that is not a pendulum. Not confirmed as a Metro term. | [domain model](domain-model.md) (`OperationType`) |
| **Operating plan name** | An optional display label on a scenario version. There is no separate operating plan entity since migration V016. | [domain model](domain-model.md), [V016](../../src/api/db/migrations/V016__remove_operating_plans.sql) |
| **Track segment** | One rail stretch on track 1 or 2 between two neighbouring stations. | [domain model](domain-model.md) |
| **Crossover (model entity)** | A switch between two track segments, modelled so a scenario can mark it as unavailable. For Metro's meaning, see the semester glossary. | [ADR 0012](../adr/0012-metro-network-and-operating-patterns.md), [V017](../../src/api/db/migrations/V017__add_crossovers_and_coverage.sql) |
| **Covered infrastructure** | The track segments and crossovers a scenario says are affected (`coversSegment`, `coversCrossover`). | [domain model](domain-model.md) |
| **Map position** | Schematic x and y coordinates for drawing a station or crossover on the shared map. Not geographic. | [domain model](domain-model.md), [V019](../../src/api/db/migrations/V019__add_schematic_map_geometry.sql) |
| **Station requirement** | What a scenario version needs at one station: a placement description and a minimum staffing headcount. | [domain model](domain-model.md) |
| **Minimum staffing** | The number of stewards a station requirement asks for. Summed per station, it gives the station's required staffing. | [domain model](domain-model.md) |

## Live operation and the steward flow

| Term | Meaning in Case A | Source |
|---|---|---|
| **Activation (incident activation)** | One live or closed run of a pinned scenario version for one line group. Status is `ACTIVE` or `CLOSED`. At most one activation can be active per line group. | [domain model](domain-model.md), [ADR 0019](../adr/0019-separate-data-and-access-by-line-group.md), [ADR 0020](../adr/0020-version-scenarios-and-pin-activations.md) |
| **Scenario switch** | Replacing the active scenario with another in one atomic step, without a stand-down in between. | [activation sequence](scenario-activation-sequence.md) |
| **Stand down** | An operator ends the active activation, which closes it. | [activation sequence](scenario-activation-sequence.md) |
| **Position report** | An immutable status event a steward sends during an activation: `EN_ROUTE`, `ARRIVED`, `CANCELLED` or `CHECKED_OUT`, plus a task-done flag. No GPS location is stored. | [domain model](domain-model.md), [ADR 0015](../adr/0015-steward-flow-as-position-report-events.md), [ADR 0025](../adr/0025-do-not-track-steward-location.md) |
| **Steward flow (check-in flow)** | The sequence a steward goes through at a station: on the way, arrived (checked in), task done, checked out. A cancel frees the station. | [deployment state](steward-deployment-state.md), [ADR 0015](../adr/0015-steward-flow-as-position-report-events.md) |
| **Station deployment** | A derived, not stored, slot per required steward at a station. The server rebuilds it by replaying the position reports. | [domain model](domain-model.md), [deployment state](steward-deployment-state.md) |
| **Deployment status** | The state of a station deployment: `UNMANNED`, `PENDING` (steward on the way), `MANNED` (arrived), `TASK_DONE` or `CHECKED_OUT`. Not the same as Manning in the semester glossary. | [deployment state](steward-deployment-state.md) |
| **Free place** | A station still has room for another steward. A steward can only head for a station with a free place, otherwise the report is refused (error `E1008`). | [deployment state](steward-deployment-state.md) |
| **Coverage level** | A station's overall state on the operator map: `covered` (enough stewards have arrived), `gap` (no one arrived or on the way) or `partial` (anything in between). | [`stationState.ts`](../../src/shared/scenario/stationState.ts) |
| **Staffing change** | An operator changes how many stewards a station needs during an activation. It is logged as `STAFFING_CHANGED`. | [domain model](domain-model.md), [incident log](incident-log.md) |
| **Offline queue** | Reports and messages a steward sends without a connection are stored on the phone and sent in order later. | [ADR 0011](../adr/0011-offline-copy-of-the-active-scenario.md), [ADR 0013](../adr/0013-resolve-conflicts-for-queued-position-reports.md) |
| **Client report ID** | A UUID the app gives each position report, so a report sent twice is only stored once. | [ADR 0013](../adr/0013-resolve-conflicts-for-queued-position-reports.md), [deployment state](steward-deployment-state.md) |

## Communication, logs and access

| Term | Meaning in Case A | Source |
|---|---|---|
| **Station chat (station thread)** | An anonymous chat between the stewards checked in at a station and the control room, during one activation. The sender is recorded only as station or control room. | [domain model](domain-model.md), `MET-A-029` |
| **Announcement** | A one-way message from an operator to all stewards in a line group. It is not bound to an activation, so the history stays when no scenario is active. Not the same as Metro's PA (public announcement to passengers). | [domain model](domain-model.md) |
| **Incident log (incident event)** | The append-only log of what happened during operation: scenario activated, stood down, position reported, staffing changed, station message written, announcement sent. Each event is written in the same transaction as the change. | [ADR 0022](../adr/0022-append-only-incident-log-and-restricted-app-role.md), [incident log](incident-log.md) |
| **Actor** | Who caused an incident event: a user or the system. | [domain model](domain-model.md) |
| **Roles** | The four account roles: steward, operator, admin and analyst. | [domain model](domain-model.md) |
| **Auth session** | A revocable 30-day login session. It also holds the phone's push token. | [ADR 0009](../adr/0009-use-revocable-30-day-jwt-sessions.md), [auth session sequence](auth-session-sequence.md) |
| **Push notification and alarm channel** | The alert a steward's phone gets when a scenario starts or ends, sent through Firebase Cloud Messaging and sounded through silent mode. | [ADR 0014](../adr/0014-push-steward-notifications-through-fcm.md), [ADR 0016](../adr/0016-sound-scenario-alarms-through-silent-mode.md) |

## Technical terms

| Term | Meaning in Case A | Source |
|---|---|---|
| **API contract** | The JSON schemas in [`contracts/`](../../contracts/) that the server and apps agree on, written before the code. | [ADR 0017](../adr/0017-define-the-api-contract-first.md) |
| **Error code** | A shared code, such as `E1008`, that the API returns so every client shows the same error. | [ADR 0018](../adr/0018-report-errors-with-shared-error-codes.md) |
| **Scenario suggestion** | The operator view that suggests matching scenarios from what is entered, ranked by keyword search (BM25). | [scenario suggestion](scenario-suggestion.md) |
| **Confidence threshold** | The cut-off below which no suggestion is shown. The percentages are not probabilities. | [ADR 0027](../adr/0027-confidence-threshold-for-scenario-suggestions.md), [confidence](scenario-suggestion-confidence.md) |
| **dev / staging / main** | The three branches: `dev` for daily work, `staging` for the integration server, `main` for production. | [automation](automation.md) |
| **Demo seed vs Metro seed data** | Demo scenarios with made-up stations live in the repo. Real Metro scenario files are kept outside it. | [ADR 0026](../adr/0026-keep-metro-seed-data-outside-the-repository.md) |
