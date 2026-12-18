# Steward deployment state machine

This document models the position-report and deployment lifecycle of one steward inside one active `IncidentActivation`. It follows the conventions in [docs/instructions/diagrams.md](../instructions/diagrams.md) using Mermaid `stateDiagram-v2` and UML state machine notation.

## Scope

This diagram models:

- The state transitions enforced on the server by `checkTransition()` and `recordPositionReport()` in [src/api/services/position-report-service.ts](../../src/api/services/position-report-service.ts).
- The derived deployment status produced by `applyReport()` in [src/api/repositories/deployment-status.ts](../../src/api/repositories/deployment-status.ts).
- The matching client guard in `nextStatus()` in [src/mobile/positions/steward-status.ts](../../src/mobile/positions/steward-status.ts).
- The station chat room side effects applied by `syncStationRoom()` in [src/api/realtime/station-messages.ts](../../src/api/realtime/station-messages.ts).

It does not model offline queue storage and replay in [src/mobile/offline/offline-queue.ts](../../src/mobile/offline/offline-queue.ts), station-wide coverage levels in [src/shared/scenario/stationState.ts](../../src/shared/scenario/stationState.ts), or station chat message delivery.

## State machine

```mermaid
stateDiagram-v2
    state "Unassigned (no active slot)" as Unassigned
    state "PENDING (EN_ROUTE at S)" as PENDING
    state "MANNED (ARRIVED at S)" as MANNED
    state "TASK_DONE (taskDone at S)" as TASK_DONE
    state "CHECKED_OUT (left S)" as CHECKED_OUT

    [*] --> Unassigned : Activation starts

    Unassigned --> PENDING : EN_ROUTE at S [station S has free place]

    PENDING --> PENDING : EN_ROUTE at S2 [S2 != S and S2 has free place] / frees S
    PENDING --> Unassigned : CANCELLED at S / frees S
    PENDING --> MANNED : ARRIVED at S / joins station chat room
    PENDING --> TASK_DONE : taskDone = true at S [API only]

    MANNED --> TASK_DONE : taskDone = true at S / leaves station chat room
    MANNED --> CHECKED_OUT : CHECKED_OUT at S / leaves station chat room

    TASK_DONE --> CHECKED_OUT : CHECKED_OUT at S

    CHECKED_OUT --> PENDING : EN_ROUTE at any station [station has free place]

    Unassigned --> [*] : Activation stood down or switched
    PENDING --> [*] : Activation stood down or switched
    MANNED --> [*] : Activation stood down or switched
    TASK_DONE --> [*] : Activation stood down or switched
    CHECKED_OUT --> [*] : Activation stood down or switched
```

## Sources

- [ADR 0013](../adr/0013-resolve-conflicts-for-queued-position-reports.md) and [ADR 0015](../adr/0015-steward-flow-as-position-report-events.md).
- [src/api/controllers/position-report-controller.ts](../../src/api/controllers/position-report-controller.ts).
- [src/api/services/position-report-service.ts](../../src/api/services/position-report-service.ts).
- [src/api/repositories/deployment-status.ts](../../src/api/repositories/deployment-status.ts).
- [src/mobile/positions/steward-status.ts](../../src/mobile/positions/steward-status.ts).
- [src/shared/scenario/staffing.ts](../../src/shared/scenario/staffing.ts).
- [contracts/v1/position-report.schema.json](../../contracts/v1/position-report.schema.json) and [contracts/v1/scenario-state.schema.json](../../contracts/v1/scenario-state.schema.json).

## Transition and error rules

### Mapping between reports and derived states

The server never updates a deployment row in place. It stores each accepted row in `position_reports`, loads all reports for the activation ordered by `received_at, id` in `reportsDuring()` in [src/api/repositories/activation-repository.ts](../../src/api/repositories/activation-repository.ts), and replays them in `deploymentsFromReports()`.

| Latest stored report | `checkTransition()` state | Derived `Deployment.status` | Station chat room |
|---|---|---|---|
| None | `free` | No slot owned | Not in any `station:` room |
| `EN_ROUTE` at `S` | `on-the-way` | `PENDING` at `S` | Not in any `station:` room |
| `ARRIVED` at `S`, `taskDone = false` | `arrived` | `MANNED` at `S` | Member of `station:<activationId>:<S>` |
| `taskDone = true` at `S` | `done` | `TASK_DONE` at `S` | Not in any `station:` room |
| `CHECKED_OUT` at `S` | `free` | `CHECKED_OUT` at `S` | Not in any `station:` room |
| `CANCELLED` at `S` | `free` | Slot at `S` becomes `UNMANNED` | Not in any `station:` room |

A `CHECKED_OUT` deployment keeps `staff` set to the steward's account ID so operators see who last covered that station. When the same steward checks out at another station later, `applyReport()` clears the older checked-out slot so only the most recent checkout remains visible.

### Idempotent repeats

Two mechanisms return `202 Accepted` without writing a new row or emitting `activations-changed`:

- **Client report ID replay.** `checkPositionReportReplay()` hashes `{ staff, station, reportedAt, event, taskDone }` under an advisory lock on `hashtext(clientReportId)`. Matching UUID and hash returns `202 Accepted`. Matching UUID with a different hash returns `409 E0007`.
- **Same-state repeat.** `checkTransition()` treats a repeated `EN_ROUTE` at the same non-free station, repeated `ARRIVED` while `MANNED`, repeated `taskDone = true` while `TASK_DONE`, repeated `CANCELLED`, or repeated `CHECKED_OUT` at the same station as `repeat` and returns `202 Accepted`. Sending `ARRIVED` after `TASK_DONE` is not a repeat and returns `409 E1006`.

### Refusals and concurrency locking

`postPositionReport()` validates role, replay, activation state, station membership, transition order, and staffing capacity in that sequence:

| Condition | HTTP status | Error code |
|---|---|---|
| Authenticated role is not `STEWARD` | `403` | `E0002` |
| Reused `clientReportId` with different payload | `409` | `E0007` |
| No active scenario exists in the steward's line group | `409` | `E1001` |
| Target activation is closed or replaced | `409` | `E1003` |
| Reported station is not in the active scenario | `409` | `E1004` |
| Report violates `checkTransition()` | `409` | `E1006` |
| `EN_ROUTE` targets a station where other `PENDING`, `MANNED`, and `TASK_DONE` stewards already meet `required` | `409` | `E1008` |

Inside `recordPositionReport()`, PostgreSQL takes `pg_advisory_xact_lock(hashtext(staff))` before checking the steward's latest report. For an `EN_ROUTE` reservation, `stationHasRoom()` then takes `pg_advisory_xact_lock(hashtext("station:<activationId>:<station>"))`. Acquiring the steward lock before the station lock prevents deadlocks and stops concurrent double-taps and simultaneous overbooking.

## Assumptions and implementation notes

- **Server accepts `taskDone = true` from `PENDING`, mobile does not expose it.** `checkTransition()` in [position-report-service.ts](../../src/api/services/position-report-service.ts) permits `taskDone = true` whenever the steward is at the same station and not `free`, which includes both `PENDING` and `MANNED`. The mobile app helper [steward-status.ts](../../src/mobile/positions/steward-status.ts) exposes only `assign`, `arrive`, `cancel`, and `checkOut`.
- **Server clock orders reports.** `postPositionReport()` replaces `reportedAt` with the server timestamp before storing the report and keeps the phone's `reportedAt` as `clientTime` in `incident_events` and in the replay hash.
- **No timeout on `MANNED`.** A steward who leaves a station without sending `CHECKED_OUT` remains `MANNED` until they check out or an operator stands down or switches the activation.

## Open questions

1. **Mobile `TASK_DONE` flow.** Confirm whether a future sprint should expose a task-completed action in the steward app or remove `TASK_DONE` from the API transition rules.
2. **Forgotten checkouts.** Confirm with Metro Service whether operators need a control-room override to clear a steward who forgot to check out.
