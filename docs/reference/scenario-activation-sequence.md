# Scenario activation and real-time propagation sequence

This document models the HTTP, database, Socket.IO, and Firebase Cloud Messaging interactions across scenario activation, steward position reporting, and scenario stand-down for one line group. It follows the conventions in [docs/instructions/diagrams.md](../instructions/diagrams.md) using Mermaid `sequenceDiagram` and UML sequence diagram notation.

## Scope

This diagram models:

- Scenario activation and atomic scenario switching via `POST /api/v1/scenarios/:scenarioId/activate`.
- Steward position reporting via `POST /api/v1/position-reports`, including station-room synchronization and client refetches.
- Scenario stand-down via `POST /api/v1/activations/:activationId/stand-down`.
- Socket.IO room broadcasts and asynchronous FCM push notifications.

It does not model offline queueing on the mobile client, station chat message delivery in [src/api/services/station-message-service.ts](../../src/api/services/station-message-service.ts), live staffing edits via `PUT /api/v1/activations/:activationId/staffing/:station`, or admin scenario CRUD.

## Sequence diagram

```mermaid
sequenceDiagram
    participant Op as Operator Web
    participant API as Express API
    participant DB as PostgreSQL
    participant IO as Socket.IO
    participant FCM as Firebase FCM
    participant Stw as Steward Mobile

    Note over Op,Stw: 1. Activate scenario or switch active scenario
    Op->>API: POST /api/v1/scenarios/:scenarioId/activate
    API->>DB: BEGIN and advisory lock(4812421, 1)
    opt Body contains replaces activationId
        API->>DB: Close replaced activation and insert SCENARIO_STOOD_DOWN
    end
    API->>DB: Insert incident_activations pinning currentVersion and SCENARIO_ACTIVATED
    DB-->>API: COMMIT and return StoredActivation with sequence
    opt Body contains replaces activationId
        API->>IO: emitThreadsClosed for replaced activation
        IO-->>Op: station-threads-closed
        IO-->>Stw: station-threads-closed
    end
    API->>IO: to STEWARD:lineGroup emit scenario-activated
    IO-->>Stw: scenario-activated with scenario, sentAt, sequence
    API->>IO: to OPERATOR:lineGroup emit activations-changed
    IO-->>Op: activations-changed
    API-)FCM: notifyScenarioChange started with collapseKey scenario-lineGroup
    FCM--)Stw: High-priority push alert for background or closed apps
    API-->>Op: 201 Created with StoredActivation
    Stw->>API: GET /api/v1/scenario-state and GET /api/v1/scenarios/:id?activationId=...
    API-->>Stw: 200 OK with active state and pinned version, saved offline
    Op->>API: GET /api/v1/activations?status=ACTIVE
    API-->>Op: 200 OK with active activations

    Note over Op,Stw: 2. Steward reports a position change
    Stw->>API: POST /api/v1/position-reports
    API->>DB: Check replay, acquire locks, insert position_reports and POSITION_REPORTED
    DB-->>API: COMMIT
    API->>IO: syncStationRoom for userId and lineGroup
    API->>IO: to OPERATOR:lineGroup and STEWARD:lineGroup emit activations-changed
    API-->>Stw: 202 Accepted
    IO-->>Op: activations-changed
    IO-->>Stw: activations-changed
    Op->>API: GET /api/v1/activations?status=ACTIVE
    API-->>Op: 200 OK with recomputed deployments
    Stw->>API: GET /api/v1/scenario-state and pinned scenario
    API-->>Stw: 200 OK with updated deployments

    Note over Op,Stw: 3. Stand down active scenario
    Op->>API: POST /api/v1/activations/:activationId/stand-down
    API->>DB: BEGIN, advisory lock(4812421, 1), close activation, insert SCENARIO_STOOD_DOWN, COMMIT
    DB-->>API: Closed StoredActivation
    API->>IO: emit scenario-stood-down, activations-changed, station-threads-closed, empty station rooms
    IO-->>Stw: scenario-stood-down and station-threads-closed
    IO-->>Op: activations-changed and station-threads-closed
    API-)FCM: notifyScenarioChange ended with collapseKey scenario-lineGroup
    FCM--)Stw: High-priority push alert
    API-->>Op: 200 OK with closed activation
    Stw->>API: GET /api/v1/scenario-state
    API-->>Stw: 200 OK with null
    Op->>API: GET /api/v1/activations?status=ACTIVE
    API-->>Op: 200 OK with empty list
```

## Sources

- [ADR 0008](../adr/0008-socket-io-for-real-time-updates.md), [ADR 0014](../adr/0014-push-steward-notifications-through-fcm.md), [ADR 0019](../adr/0019-separate-data-and-access-by-line-group.md), [ADR 0020](../adr/0020-version-scenarios-and-pin-activations.md), and [ADR 0022](../adr/0022-append-only-incident-log-and-restricted-app-role.md).
- [src/api/routes/scenario-routes.ts](../../src/api/routes/scenario-routes.ts) and [src/api/controllers/scenario-controller.ts](../../src/api/controllers/scenario-controller.ts).
- [src/api/services/activation-service.ts](../../src/api/services/activation-service.ts).
- [src/api/controllers/position-report-controller.ts](../../src/api/controllers/position-report-controller.ts).
- [src/api/realtime/socket-server.ts](../../src/api/realtime/socket-server.ts) and [src/api/realtime/station-messages.ts](../../src/api/realtime/station-messages.ts).
- [src/api/services/push-service.ts](../../src/api/services/push-service.ts).
- [src/web/data/liveData.tsx](../../src/web/data/liveData.tsx), [src/mobile/steward/StewardView.tsx](../../src/mobile/steward/StewardView.tsx), and [src/mobile/offline/active-scenario.ts](../../src/mobile/offline/active-scenario.ts).

## Implementation notes

### Hybrid HTTP and Socket.IO model

Clients write state changes over HTTP and receive change signals over Socket.IO. [liveData.tsx](../../src/web/data/liveData.tsx) refetches active activations on `activations-changed` and socket `connect`, and reloads the scenario list on `scenarios-changed`. [StewardView.tsx](../../src/mobile/steward/StewardView.tsx) refetches on `scenario-activated`, `scenario-stood-down`, `activations-changed`, socket `connect`, and app foreground resume, then persists the active snapshot for offline use.

Live staffing overrides via `PUT /api/v1/activations/:activationId/staffing/:station` in [staffing-controller.ts](../../src/api/controllers/staffing-controller.ts) follow the same pattern and emit `activations-changed` to both `OPERATOR:<lineGroup>` and `STEWARD:<lineGroup>`.

### Operational broadcast rooms

The table below lists the rooms used for operational broadcasts. [auth-session-sequence.md](auth-session-sequence.md) documents the per-user `user:<userId>` and `session:<userId>:<jti>` rooms used for session revocation.

| Room | Members | Purpose |
|---|---|---|
| `OPERATOR:<lineGroup>` | Operators in `M1_M2` or `M3_M4` | Receives `activations-changed`, `scenarios-changed`, `station-message`, `announcement`, and `station-threads-closed` |
| `STEWARD:<lineGroup>` | Stewards in `M1_M2` or `M3_M4` | Receives `scenario-activated`, `scenario-stood-down`, `activations-changed`, `announcement`, and `station-threads-closed` |
| `station:<activationId>:<station>` | Stewards whose latest report is `ARRIVED` with `taskDone = false` | Receives `station-message` for that station thread |

When a steward socket connects, `attachSocketHandlers()` in [socket-server.ts](../../src/api/realtime/socket-server.ts) runs `syncStationRoom()` before emitting `welcome`, then emits `scenario-activated` if an activation is open in that line group.

### Serialization and push delivery

- **Activation lifecycle lock.** `activateAndLog()`, `standDownAndLog()`, and `switchAndLog()` acquire `pg_advisory_xact_lock(4812421, 1)` so activation, switch, and stand-down commit atomically with their `incident_events` rows.
- **Per-line-group push queue.** `notifyScenarioChange()` runs inside `inLineGroupOrder()` in [push-service.ts](../../src/api/services/push-service.ts) because scenario pushes share `collapseKey: scenario-<lineGroup>`. Serializing per line group stops a delayed `ended` push from overwriting a newer `started` push on an offline phone.
- **Failure isolation and token cleanup.** Push calls never fail the HTTP activation or stand-down response. `push-service.ts` clears tokens that FCM rejects with permanent errors via `authSessionRepository.clearPushTokens()`.

## Assumptions and open questions

- **Single server instance.** Socket.IO uses the default in-memory adapter and `inLineGroupOrder()` uses an in-process queue map. Running more than one API replica requires a shared Socket.IO adapter such as Redis and a shared push queue.
- **No FCM credentials locally.** When `GOOGLE_APPLICATION_CREDENTIALS` is unset in local development or tests, `push-service.ts` logs one warning and skips FCM delivery.
