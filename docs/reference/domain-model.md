# Case A entity and domain model

This document contains the conceptual Mermaid Entity and Domain Model for Case A. Emergency Scenarios together with traceability, implementation notes, and remaining questions. It follows the UML class diagram rules in [docs/instructions/entity-domain-model-guide.md](../instructions/entity-domain-model-guide.md).

## Scope

This model describes the domain concepts across the permanent metro network, versioned scenario definitions, user accounts and sessions, live scenario activations, derived steward deployments, station chat, operator announcements, and audit logs.

It does not model controllers, middleware, HTTP endpoints, Socket.IO rooms, UI components, or SQL implementation details such as surrogate integer IDs and foreign key indexes. The relational database schema lives in [docs/reference/database-er-model.md](database-er-model.md).

## Entity model

```mermaid
classDiagram
direction TB

%% ============================================
%% PERMANENT METRO NETWORK
%% ============================================

class Station:::entity {
  code : String
  name : String
}

class MapPosition:::entity {
  x : Float
  y : Float
}

class TrackSegment:::entity {
  trackNumber : Int
}

class Crossover:::entity {
  fromPosition : Decimal
  toPosition : Decimal
}

%% ============================================
%% SCENARIO DEFINITIONS
%% ============================================

class Scenario:::entity {
  scenarioId : String
  name : String
  lineGroup : LineGroup
  deletedAt : DateTime
}

class ScenarioVersion:::entity {
  version : String
  revision : String
  operatingPlanName : String
}

class OperatingPattern:::entity {
  normalLine : NormalLine
  operationType : OperationType
  routeCode : String
  trackNumber : Int
  maximumTrains : Int
  did : String
  description : String
  color : String
  headwaySeconds : Int
}

class LineStop:::entity {
  sequence : Int
}

class StationRequirement:::entity {
  placement : String
  minimumStaffing : Int
}

class StaffingWindow:::entity {
  dayPattern : String
  startTime : Time
  endTime : Time
}

class Action:::entity {
  sequence : Int
  instruction : String
}

class PassengerInformation:::entity {
  channel : PassengerInfoChannel
  language : String
  message : String
}

%% ============================================
%% USERS AND AUTHENTICATION
%% ============================================

class User:::entity {
  username : String
  role : Role
  lineGroup : LineGroup
  isDisabled : Boolean
  deletedAt : DateTime
}

class AuthSession:::entity {
  jti : UUID
  expiresAt : DateTime
  revokedAt : DateTime
  lastSeenAt : DateTime
  pushToken : String
}

%% ============================================
%% LIVE OPERATIONS, MESSAGING, AND AUDIT
%% ============================================

class IncidentActivation:::entity {
  activationId : Int
  lineGroup : LineGroup
  status : ActivationStatus
  activatedAt : DateTime
  deactivatedAt : DateTime
}

class PositionReport:::entity {
  clientReportId : UUID
  station : String
  event : ReportEvent
  taskDone : Boolean
  reportedAt : DateTime
  receivedAt : DateTime
}

class StationDeployment:::entity {
  status : DeploymentStatus
  staff : String
  reportedAt : DateTime
  arrivedAt : DateTime
}

class StationMessage:::entity {
  clientMessageId : UUID
  station : String
  sender : MessageSender
  text : String
  writtenAt : DateTime
  receivedAt : DateTime
}

class Announcement:::entity {
  clientMessageId : UUID
  lineGroup : LineGroup
  text : String
  writtenAt : DateTime
  receivedAt : DateTime
}

class IncidentEvent:::entity {
  sequence : BigInt
  type : String
  schemaVersion : Int
  actorType : ActorType
  actorId : String
  actorRole : Role
  subjectType : String
  subjectId : String
  payload : Object
  serverTime : DateTime
  clientTime : DateTime
}

class AdministrationLog:::entity {
  action : AdminAction
  targetId : String
  occurredAt : DateTime
}

%% ============================================
%% ENUMERATIONS
%% ============================================

class LineGroup:::enum {
  <<enumeration>>
  M1_M2
  M3_M4
}

class NormalLine:::enum {
  <<enumeration>>
  M1
  M2
  M3
  M4
}

class OperationType:::enum {
  <<enumeration>>
  PENDULUM
  ROUNDTRIP
}

class PassengerInfoChannel:::enum {
  <<enumeration>>
  PA
  PID
}

class Role:::enum {
  <<enumeration>>
  STEWARD
  OPERATOR
  ADMIN
  ANALYST
}

class ActivationStatus:::enum {
  <<enumeration>>
  ACTIVE
  CLOSED
}

class ReportEvent:::enum {
  <<enumeration>>
  EN_ROUTE
  ARRIVED
  CANCELLED
  CHECKED_OUT
}

class DeploymentStatus:::enum {
  <<enumeration>>
  UNMANNED
  PENDING
  MANNED
  TASK_DONE
  CHECKED_OUT
}

class MessageSender:::enum {
  <<enumeration>>
  STATION
  CONTROL_ROOM
}

class ActorType:::enum {
  <<enumeration>>
  USER
  SYSTEM
}

class AdminAction:::enum {
  <<enumeration>>
  ACCOUNT_CREATED
  ACCOUNT_UPDATED
  ACCOUNT_DELETED
  SCENARIO_CREATED
  SCENARIO_UPDATED
  SCENARIO_DELETED
  SCENARIO_RESTORED
}

%% ============================================
%% PERMANENT NETWORK RELATIONSHIPS
%% ============================================

Station "0..1" *-- "0..1" MapPosition : schematicPosition
Crossover "0..1" *-- "0..1" MapPosition : schematicPosition
TrackSegment "0..*" --> "2" Station : endpoints
Crossover "0..*" --> "2" TrackSegment : connectsTracks

%% ============================================
%% SCENARIO DEFINITION RELATIONSHIPS
%% ============================================

Scenario "1" *-- "1..*" ScenarioVersion : versions
Scenario "1" --> "0..1" ScenarioVersion : currentVersion
Scenario "0..*" -- "0..*" TrackSegment : coversSegment
Scenario "0..*" -- "0..*" Crossover : coversCrossover

ScenarioVersion "0..1" *-- "0..*" OperatingPattern : patterns
ScenarioVersion "1" *-- "0..*" StationRequirement : stationRequirements
ScenarioVersion "1" *-- "0..*" PassengerInformation : passengerInformation
OperatingPattern "1" *-- "2..*" LineStop : route
LineStop "0..*" --> "1" Station : station
StationRequirement "0..*" --> "1" Station : station
StationRequirement "1" *-- "0..*" StaffingWindow : activeDuring
StationRequirement "1" *-- "0..*" Action : actions

%% ============================================
%% USERS, LIVE OPERATIONS, AND AUDIT RELATIONSHIPS
%% ============================================

User "1" *-- "0..1" AuthSession : activeSession
IncidentActivation "0..*" --> "1" User : activatedBy
IncidentActivation "0..*" --> "1" Scenario : activates
IncidentActivation "0..*" --> "1" ScenarioVersion : pinnedVersion
IncidentActivation "1" *-- "0..*" PositionReport : positionReports
PositionReport "0..*" --> "1" User : reportedBy
IncidentActivation "1" *-- "0..*" StationMessage : stationChat
IncidentActivation "1" *-- "0..*" StationDeployment : derivedDeployments
StationDeployment "0..*" --> "1" Station : fulfills
IncidentEvent "0..*" --> "0..1" IncidentActivation : logsFor
Announcement "0..*" --> "1" User : sentBy
AdministrationLog "0..*" --> "1" User : performedBy

%% ============================================
%% STYLING
%% ============================================

classDef entity fill:#FFE86D,stroke:#A28E26,color:#574900
classDef enum fill:#E8E8E8,stroke:#777777,color:#333333
```

## Documentation and traceability

### Sources

- **FBS 1 VAN-FB-CCR and FBS 1 VAN-FB-CCR-STW.** M1 and M2 fallback scenario operating plans, steward placements, staffing windows, tasks, and passenger messages.
- **ATD Alternativ TogDrift M3-M4 v2.1.** M3 and M4 alternative train operation and steward instructions.
- **Case A PowerPoint.** Metro stakeholder overview of live station coverage states.
- **Backlog and architecture decisions.** `MET-A-001` through `MET-A-032`, [contracts/v1/](../../contracts/v1/), and [docs/adr/](../adr/).

### Permanent metro network

| Entity | Meaning | Source and modelling notes |
| --- | --- | --- |
| `Station` | A physical metro station identified by a unique code such as `VAN` and a required display name. | Shared across all scenarios, normal lines, track segments, and station requirements. |
| `MapPosition` | Schematic `x` and `y` coordinates used to render stations and crossovers on the shared metro map. | Schematic coordinates rather than geographic latitude and longitude, added in `V019`. Each `MapPosition` belongs to either one `Station` or one `Crossover`, never both. |
| `TrackSegment` | One physical rail stretch on track 1 or 2 between two distinct neighbouring stations. | Closing track 1 on a segment leaves track 2 available for pendulum or shuttle patterns. |
| `Crossover` | A physical switch connecting two track segments on different track numbers at fractional positions from `0` to `1`. | Added with ADR 0012 and migration `V017` so scenarios can model unavailable switches as well as segments. |

### Scenario and ScenarioVersion

`Scenario` holds the stable `scenarioId`, display `name`, `lineGroup` of `M1_M2` or `M3_M4`, optional `deletedAt` timestamp for soft deletion, and pointer to `currentVersion`. Separating `scenarioId` from `name` keeps activations and history stable across renames.

`ScenarioVersion` holds one immutable snapshot of a scenario's operating patterns, station requirements, and passenger information, along with `version`, `revision`, and an optional `operatingPlanName` display label. Editing a scenario creates a new `ScenarioVersion` rather than mutating an earlier one. Every `IncidentActivation` pins the exact version that was active at launch per ADR 0020.

### OperatingPattern and LineStop

The implemented model has no separate `OperatingPlan` entity. Migration `V016` attached `OperatingPattern` directly to `ScenarioVersion`, and migration `V018` extended `OperatingPattern` to represent normal service on `M1`, `M2`, `M3`, or `M4` through `normalLine`. Each pattern belongs either to a `ScenarioVersion` or to a `NormalLine`, never both, per ADR 0012.

| Attribute | Meaning | Traceability |
| --- | --- | --- |
| `normalLine : NormalLine` | Metro line `M1` to `M4` for permanent normal-service patterns; absent on scenario patterns. | ADR 0012, `V018`. |
| `operationType : OperationType` | `PENDULUM` or `ROUNDTRIP`. | Supported by fallback operating plans. |
| `routeCode : String` | Route stretch code such as `VAN-FB`. | Derived from operating plans. |
| `trackNumber : Int` | Track `1`, `2`, or `12` for both tracks. | Matches segment track numbers without casting. |
| `maximumTrains : Int` | Maximum number of trains running on the pattern. | Present in operating plans. |
| `did : String` | Signalling Destination ID for the run. | Present in CCR material. |
| `description : String` | Optional extra explanation for operators and stewards. | Scenario contract. |
| `color : String` | Six-digit hex color used to render the route on the schematic map. | `V022`. |
| `headwaySeconds : Int` | Optional interval in seconds between trains, present on M1 and M2 operating plans. | `V029`. |

`LineStop` orders the `Station` sequence served by one `OperatingPattern` using positive `sequence` integers.

### StationRequirement, StaffingWindow, Action, and PassengerInformation

- `StationRequirement` records the definition-time `placement` description and `minimumStaffing` headcount needed at one `Station` for a `ScenarioVersion`.
- `StaffingWindow` defines `dayPattern`, `startTime`, and `endTime` intervals when a requirement applies. When `endTime` precedes `startTime`, the window crosses midnight.
- `Action` stores ordered steward task `instruction` entries with positive `sequence` numbers.
- `PassengerInformation` stores `PA` announcements and `PID` display texts with `language` and `message`.

### User and AuthSession

`User` models an authenticated account with `username`, `role` of `STEWARD`, `OPERATOR`, `ADMIN`, or `ANALYST`, `lineGroup` of `M1_M2` or `M3_M4`, `isDisabled`, and optional soft-delete `deletedAt`. The API isolates access to scenarios, activations, announcements, and chat by `lineGroup` per ADR 0019.

`AuthSession` models a revocable 30-day JWT session identified by `jti` per ADR 0009. Each `User` has at most one active session. Signing in again replaces the previous session and clears its `pushToken`. When a mobile build registers with Firebase Cloud Messaging per ADR 0014, `pushToken` lives on `AuthSession`.

### IncidentActivation, PositionReport, and StationDeployment

`IncidentActivation` models one live or closed execution of a pinned `ScenarioVersion`. It includes `activationId` because the shared API contracts expose it as the public activation identifier. It also records `activatedAt`, optional `deactivatedAt`, derived `status` of `ACTIVE` or `CLOSED`, `lineGroup`, and `activatedBy`. At most one activation can be `ACTIVE` per `LineGroup` at a time.

`PositionReport` models an immutable steward status event of `EN_ROUTE`, `ARRIVED`, `CANCELLED`, or `CHECKED_OUT`, plus `taskDone`, sent with a `clientReportId` UUID for idempotent offline replay per ADR 0013 and ADR 0015. `reportedBy` links the report to the acting `User`, stored in PostgreSQL in the soft text column `staff` without GPS tracking per ADR 0025.

`StationDeployment` is a **derived** runtime concept rather than a database table. The server seeds one `UNMANNED` slot per `StationRequirement` row, replays ordered `PositionReport` entries onto those slots, and pushes extra slots when needed. Each deployment's `fulfills` field identifies the target `Station` code rather than a specific requirement row. The server computes live station capacity in `staffing.required` from summed `StationRequirement.minimumStaffing` values and any later `STAFFING_CHANGED` overrides in `IncidentEvent`.

### StationMessage and Announcement

- `StationMessage` models anonymous chat between stewards checked in at a station and control-room operators during one `IncidentActivation`. `sender` records only `STATION` or `CONTROL_ROOM` without personal steward names, and `clientMessageId` makes offline FIFO retries idempotent.
- `Announcement` models one-way broadcasts sent by an operator through `sentBy` to all stewards in a `lineGroup`. Unlike `StationMessage`, announcements are not bound to an activation so their history stays available when no scenario is active.

### IncidentEvent and AdministrationLog

- `IncidentEvent` is the append-only operational audit log covering `SCENARIO_ACTIVATED`, `SCENARIO_STOOD_DOWN`, `POSITION_REPORTED`, `STAFFING_CHANGED`, `STATION_MESSAGE_WRITTEN`, and `ANNOUNCEMENT_SENT`. The backend writes each event inside the same transaction as the state change per ADR 0022. Each row records a monotonic `sequence`, `actorType` of `USER` or `SYSTEM`, `actorId`, optional `actorRole`, subject, `payload`, `serverTime`, and optional `clientTime`.
- `AdministrationLog` is the append-only administrative audit log recording account and scenario management `AdminAction` entries, the acting admin through `performedBy`, `targetId`, and `occurredAt`.

### Traceability overview

| Concept | M1 and M2 source | M3 and M4 source | Status |
|---|---|---|---|
| `Station`, `TrackSegment` | FBS 1 VAN-FB-CCR, Case A PowerPoint | ATD M3-M4 v2.1 | Source-supported |
| `Crossover`, `MapPosition` | Network geometry and ADR 0012 | Network geometry and ADR 0012 | Model decision |
| `Scenario`, `ScenarioVersion` | FBS 1 VAN-FB-CCR, ADR 0020 | ATD M3-M4 v2.1, ADR 0020 | Source-supported and model decision |
| `OperatingPattern`, `LineStop` | FBS 1 VAN-FB-CCR, includes `headwaySeconds` | ATD M3-M4 v2.1, `headwaySeconds` optional | Source-supported, line difference preserved |
| `StationRequirement`, `Action` | FBS 1 VAN-FB-CCR-STW | ATD M3-M4 v2.1 | Source-supported |
| `StaffingWindow` | FBS 1 VAN-FB-CCR-STW | Not present in current ATD slides | M1/M2 source-supported, M3/M4 needs confirmation |
| `PassengerInformation` | FBS 1 VAN-FB-CCR | Not present in current ATD slides | M1/M2 source-supported, M3/M4 optional |
| `IncidentActivation`, `PositionReport`, `StationDeployment` | Case A PowerPoint, ADR 0013, ADR 0015 | Shared live model, ADR 0019 | Source-supported and model decision |
| `User`, `AuthSession`, `StationMessage`, `Announcement`, `IncidentEvent`, `AdministrationLog` | Backlog `MET-A-023` to `MET-A-032`, ADRs | Backlog `MET-A-023` to `MET-A-032`, ADRs | System requirement |

## Open questions

1. **OperatingPattern `maximumTrains`.** Confirm how Metro expects ranges in source documents to map to a single integer where applicable.
2. **OperationType `ROUNDTRIP`.** Confirm whether Metro uses `ROUNDTRIP` across both M1/M2 and M3/M4 terminology or prefers another label.
3. **M3 and M4 steward tasks and staffing windows.** Confirm whether additional station task sheets or time-window schedules exist beyond the current ATD presentation.
