# Scenario Entity Model

This document contains the Mermaid entity model together with traceability and notes for each entity.  
The Mermaid diagram is kept focused on the data model; source references, assumptions, and open questions are documented below it instead of being stored as fake class attributes.

---

## Entity model
```mermaid
%%{init: {"nodeSpacing": 80, "rankSpacing": 90, "flowchart": {"curve": "linear", "nodeSpacing": 80, "rankSpacing": 90}}}%%
classDiagram
direction TB
 
%% ============================================
%% PERMANENT METRO NETWORK
%% ============================================
 
class MetroNetwork:::entity {
  name : String
}
 
class MetroLine:::entity {
  name : String
  lineGroup : LineGroup
}
 
class LineStop:::entity {
  sequence : Int
}
 
class Station:::entity {
  code : String
  name : String
}
 
class TrackSegment:::entity {
  trackNumber : Int
}
 
 
%% ============================================
%% SCENARIO DEFINITION
%% ============================================
 
class Scenario:::entity {
  scenarioId : String
  name : String
  lineGroup : LineGroup
}
 
class ScenarioVersion:::entity {
  version : String
  revision : String
}
 
class OperatingPlan:::entity {
  name : String
}
 
class OperatingPattern:::entity {
  operationType : OperationType
  routeCode : String
  trackNumber : Int
  maximumTrains : Int
  headwaySeconds : Int
  did : String
  description : String
  color : String
}
 
class OperationType:::enum {
  PENDULUM
  ROUNDTRIP
}
 
class StationRequirement:::entity {
  placement : String
  minimumStaffing : Int
}
 
class StationDeployment:::entity {
  status : DeploymentStatus
  reportedAt : DateTime
  arrivedAt : DateTime
  staff : String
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
 
class PassengerInfoChannel:::enum {
  PA
  PID
}
 
 
%% ============================================
%% LIVE SCENARIO ACTIVATION
%% ============================================
 
class ScenarioActivation:::entity {
  activationId : Int
  startedAt : DateTime
  endedAt : DateTime
  status : ActivationStatus
  actor : String
  sequence : Int
  lineGroup : LineGroup
}
 
class ActivationStatus:::enum {
  ACTIVE
  CLOSED
}
 
class DeploymentStatus:::enum {
  UNMANNED
  PENDING
  MANNED
  TASK_DONE
  CHECKED_OUT
}

class LineGroup:::enum {
  M1_M2
  M3_M4
}

class Crossover:::entity {
  fromPosition : Decimal
  toPosition : Decimal
}
 
 


%% ============================================
%% SCENARIO
%% ============================================
MetroNetwork "1" *-- "0..*" Scenario : scenarios

%% ============================================
%% LIVE SCENARIO ACTIVATION
%% ============================================
ScenarioActivation "0..*" --> "1" Scenario : uses
Scenario "1" *-- "1..*" ScenarioVersion : versions
Scenario "1" --> "0..1" ScenarioVersion : currentVersion
ScenarioActivation "1" *-- "0..*" StationDeployment : deployments
StationDeployment "0..*" --> "1" StationRequirement : fulfills

%% ============================================
%% SCENARIO VERSION CONTENT
%% ============================================
ScenarioVersion "1" *-- "0..*" PassengerInformation : passengerInformation
ScenarioVersion "1" *-- "1" OperatingPlan : operatingPlan
ScenarioVersion "1" *-- "1..*" StationRequirement : stationRequirements
StationRequirement "1" *-- "0..*" Action : actions
StationRequirement "1" *-- "0..*" StaffingWindow : activeDuring
OperatingPlan "1" *-- "1..*" OperatingPattern : patterns

%% ============================================
%% PERMANENT NETWORK STRUCTURE
%% ============================================
MetroNetwork "1" *-- "1..*" MetroLine : contains
MetroLine "1" *-- "2..*" LineStop : stops
MetroLine "1..*" -- "1..*" TrackSegment : uses
Scenario "1" -- "0..*" TrackSegment : covers
Scenario "1" -- "0..*" Crossover : covers
Crossover "0..*" --> "2" TrackSegment : connects
OperatingPattern "1" --> "1..*" LineStop : route
LineStop "0..*" --> "1" Station : station
TrackSegment "0..*" --> "2" Station : endpoints
StationRequirement "0..*" --> "1" Station : station


%% ============================================
%% STYLING
%% ============================================
classDef entity fill:#FFE86D,stroke:#A28E26,color:#574900
classDef enum fill:#E8E8E8,stroke:#777777,color:#333333
```

---

# Documentation and traceability

## Source naming used in this document

**FBS 1 VAN-FB-CCR** (M1/M2)  
*Fallbackscenarie 1: VAN-FB - CCR - Fallbackscenarier.*

**FBS 1 VAN-FB-CCR-STW** (M1/M2)  
*Fallbackscenarie 1: VAN-FB - CCR - Fallbackscenarier STW placering / STW opgaver.*

**ATD - Alternativ TogDrift M3-M4 v2.1** (M3/M4)  
*Contains both CCR and STW material.*

**Case A PowerPoint**  
Metro stakeholder presentation for Case A.

**MET-A-007**  
[Operator selects and activates a scenario from the predefined list](https://github.com/aau-cph-sw5/semester-docs/blob/main/backlog/case-a-emergency-scenarios.md#met-a-007--operator-selects-and-activates-a-scenario-from-the-predefined-list)

---
## MetroNetwork, MetroLine, Station and LineStop

| Entity | Description | Source |
|---|---|---|
| `MetroNetwork` | The whole metro system; top-level container for all lines and scenarios. | FBS 1 VAN-FB-CCR (M1/M2), ATD - Alternativ TogDrift M3-M4 v2.1 (M3/M4) |
| `MetroLine` | A single metro line (e.g. M1, M3) made up of an ordered list of stops. | FBS 1 VAN-FB-CCR (M1/M2), ATD - Alternativ TogDrift M3-M4 v2.1 (M3/M4) |
| `Station` | A physical station, identified by a short code and a display name. Stations can be shared by several lines. | FBS 1 VAN-FB-CCR-STW (M1/M2), ATD - Alternativ TogDrift M3-M4 v2.1 (M3/M4) |
| `LineStop` | A station's position (`sequence`) on a specific line. | FBS 1 VAN-FB-CCR-STW (M1/M2), ATD - Alternativ TogDrift M3-M4 v2.1 (M3/M4) |

Each scenario and activation belongs to exactly one `LineGroup`: `M1_M2` or
`M3_M4`. The implementation keeps users, scenarios and activations separate by
line group, and reports and scenario-state updates are not shared across
line groups.

---
## Scenario

Scenarios are version controlled with [ScenarioVersion](#scenarioversion).
The [accepted versioning ADR](../adr/0020-version-scenarios-and-pin-activations.md)
defines the implemented behavior: a scenario can have multiple versions, each
activation captures the version it started with, and administrators can select
a previous version as current.

| Attribute | Meaning | Traceability |
|---|---|---|
| `scenarioId : String` | Unique identifier for this particular Scenario. | Model decision. |
| `name : String` | Display name for the scenario. | Model decision. |
| `lineGroup : LineGroup` | The line group the scenario belongs to. | ADR 0019: separate data and access by line group. |

The reason we separated the identifier and name is to avoid using the display name as the stable identifier for a scenario. 
The ScenarioId remains unchanged even if the scenario is renamed, allowing references to the scenario to remain stable across versions.


## ScenarioActivation

### Purpose

Represents one real activation of a predefined scenario.

The relationship

```text
ScenarioActivation --> Scenario : uses
```

identifies which predefined scenario was activated.

### Source

**MET-A-007**

The backlog states that activation writes an event to the incident log carrying the **actor** and **timestamp**.

### Attributes

| Attribute | Meaning | Traceability |
|---|---|---|
| `activationId : Int` | Positive database-generated identifier for this particular activation. | Implemented in the activation table and scenario-state contract. |
| `startedAt : DateTime` | Timestamp for when the scenario was activated. | Supported by MET-A-007 activation-event timestamp. |
| `endedAt : DateTime` | Timestamp for when the activation was closed. | Implemented stand-down lifecycle. |
| `status : ActivationStatus` | Whether the activation is currently active or closed. | Implemented activation lifecycle. |
| `actor : String` | Username of the operator who activated the scenario. | MET-A-007 states the actor is written to the incident log. |
| `sequence : Int` | Incident-log sequence associated with activation. | Implemented by the incident-event model. |
| `lineGroup : LineGroup` | The line group in which the activation was started. | ADR 0019: separate data and access by line group. |

The live scenario state also contains a `staffing` list that gives the effective
required staffing per station for this activation. It starts from the summed
`minimumStaffing` values in the scenario version and can be changed by an
operator during the activation.

### Identifier note

`scenarioId` should remain an attribute of `Scenario`, not the identifier of `ScenarioActivation`.

An activation needs its own integer identifier because the same scenario may be activated multiple times.

For example:

```text
Scenario:
scenarioId = "VAN-FB"

ScenarioActivation:
activationId = 42
```

The database-generated integer is the implementation format. The
`ScenarioActivation -> Scenario` relationship also identifies which scenario
was activated.

---

## PassengerInformation

### Purpose

Stores passenger-facing information belonging to a scenario version.

### Sources

**M1/M2 — FBS 1 VAN-FB-CCR, pages 3–4**

The material contains passenger announcements, for example a PA message informing passengers that they must change trains at Frederiksberg and that travel time between VAN and FB may be longer.

**M3/M4 — ATD - Alternativ TogDrift M3-M4 v2.1, page 6**

### Attributes

| Attribute | Meaning | Traceability |
|---|---|---|
| `channel : PassengerInfoChannel` | Where the information is presented. | PA/PID are present in the source material. |
| `language : String` | Language of the message, e.g. Danish or English. | Source contains passenger information in language-specific form. |
| `message : String` | The actual passenger-information text. | Directly supported by the passenger announcement material. |

### Channel

```text
PA  = Passenger Announcement
PID = Passenger Information Display
```

`channel` should therefore be kept.

### Language note

A Boolean should **not** be used for language. A Boolean such as `isDanish` becomes unclear as soon as another language is introduced.

For now `String` is acceptable. An enum could later be introduced, for example:

```text
DA
EN
```

---

## ScenarioVersion

### Purpose

Represents a specific version/revision of an emergency scenario definition.

### Source status

The versioning and pinning behavior is confirmed in
[ADR 0020](../adr/0020-version-scenarios-and-pin-activations.md).
It is implemented by `scenario_versions`, a `current_version_id` on
`scenarios`, and `scenario_version_id` on activations.

### Attributes

| Attribute | Meaning |
|---|---|
| `version : String` | Version identifier/number. |
| `revision : String` | Description of what changed in this version. |

---

## StationRequirement
 
### Purpose
 
Represents the station-specific staffing requirement and task list defined by a scenario version. This is definition-time data: it describes what a station *should* look like whenever the scenario is activated, independent of any particular activation.
 
### Sources
 
**M1/M2 — FBS 1 VAN-FB-CCR, page 1**
 
Shows which stations must be manned during the fallback scenario.
 
**M1/M2 — FBS 1 VAN-FB-CCR-STW**
 
Provides the staffing requirement for individual stations and the steward tasks associated with those stations.

**M3/M4 — ATD - Alternativ TogDrift M3-M4 v2.1**

Shows which stations must be manned during the fallback scenario.

**M3/M4 — ATD - Alternativ TogDrift M3-M4 v2.1 (boxes containing STW information)**

Provides the staffing requirement for individual stations and the steward tasks associated with those stations.
 
### Attributes
 
| Attribute | Meaning | Traceability |
|---|---|---|
| `minimumStaffing : Int` | Minimum number of stewards needed at the station. | Supported by station staffing requirements in the scenario material. |
 
---
 
## StationDeployment
 
### Purpose
 
Represents the live staffing state of one station during one specific `ScenarioActivation`. Each activation gets its own set of `StationDeployment` records, so staffing history is preserved independently across repeated activations of the same scenario.
 
### Sources
 
**M1/M2 — Case A PowerPoint, slides 5–7**
 
Shows station manning visually, including stations that are unmanned, pending, or manned.

**M3/M4 — Assumption based on M1/M2 — Case A PowerPoint, slides 5–7**

Live station deployment is confirmed for M1/M2. The same requirement for M3/M4
is still to be confirmed with the stakeholder.


 
### Attributes
 
| Attribute | Meaning | Traceability |
|---|---|---|
| `status : DeploymentStatus` | Current station staffing state. | Based on the implemented steward flow and live manning state. |
| `reportedAt : DateTime` | Time at which a steward reports/checks in for the deployment. | Recorded from accepted position reports. |
| `arrivedAt : DateTime` | Time at which a steward arrives and the station becomes manned. | Recorded from accepted position reports. |
| `staff : String` | User ID of the steward associated with the deployment, or null. | Implemented from accepted position reports. |
 
### Relationships
 
```text
StationDeployment --> StationRequirement : fulfills
```
 
`fulfills` links each live deployment record back to the predefined requirement it is satisfying, so `minimumStaffing`, `StaffingWindow`, and `Action` data can still be looked up from a deployment without duplicating them per activation.
 

### DeploymentStatus

```text
UNMANNED
PENDING
MANNED
TASK_DONE
CHECKED_OUT
```

These values represent the implemented steward flow in
[ADR 0015](../adr/0015-steward-flow-as-position-report-events.md):

- `PENDING` means the steward is on the way.
- `MANNED` means the steward has arrived.
- `TASK_DONE` means the steward has completed the station task.
- `CHECKED_OUT` means the steward has left the station.

---

## StaffingWindow

### Purpose

Defines periods in which a particular station staffing requirement applies.

### Source

**M1/M2 — FBS 1 VAN-FB-CCR-STW**

Some stations are only required to be manned during specific periods, for example:

```text
Man-tor: 7-9 og 14-18
Fre:     7-9 og 13-19
```
**M3/M4 — Assumption based on M1/M2 — FBS 1 VAN-FB-CCR-STW**

Staffing windows are confirmed for M1/M2. Whether M3/M4 uses the same
requirement is still to be confirmed with the stakeholder.

### Attributes

| Attribute | Meaning |
|---|---|
| `dayPattern : String` | Day or day range, for example `Man-tor`. |
| `startTime : Time` | Start of the staffing interval. |
| `endTime : Time` | End of the staffing interval. |

A station can have multiple `StaffingWindow` entries because a single day pattern may have more than one interval.

---

## Staff identity

The current model does not require a separate `StaffMember` entity. The live
deployment stores the steward's numeric user ID directly as `staff`, represented
as text in the API contract. Additional user details are available through the
user API.

---

## Action

### Purpose

Stores the station-specific tasks that a steward/operator must carry out.

### Sources

**M1/M2 — FBS 1 VAN-FB-CCR-STW**

Each staffed station contains a list of instructions/tasks.

**M3/M4 — ATD - Alternativ TogDrift M3-M4 v2.1**

Each staffed station contains a list of instructions and solution suggestions, however not as extensive as M1/M2.

**Have to confirm with metro if there is more material with instructions/tasks 
for the M3/M4**

### Attributes

| Attribute | Meaning |
|---|---|
| `sequence : Int` | Defines the order/prioritisation of the task. |
| `instruction : String` | The instruction to carry out. |

Example tasks in the material include putting on a yellow vest, making passenger announcements, directing passengers, and emptying trains.

---

## OperatingPlan

### Purpose

Represents the complete operating solution for a scenario version.

An `OperatingPlan` contains one or more `OperatingPattern` entries.

### Source status

The operating solution is present in **FBS 1 VAN-FB-CCR** (M1/M2) and **ATD - Alternativ TogDrift M3-M4 v2.1** (M3/M4).

`OperatingPlan` itself is a modelling abstraction used to group the individual operating patterns into one scenario solution.

---

## OperatingPattern

### Purpose

Represents one train-operation pattern within an operating plan.

For example, one pattern may describe a pendulum operation between two points while another pattern describes the remaining train service.

### Sources

**M1/M2 — FBS 1 VAN-FB-CCR**

**M3/M4 — ATD - Alternativ TogDrift M3-M4 v2.1**

### Attributes

| Attribute | Meaning | Traceability |
|---|---|---|
| `operationType : OperationType` | Type of service, e.g. pendulum. | Pendulum operation is explicitly present in the VAN-FB material (M1/M2) and the ATD - Alternativ TogDrift M3-M4 v2.1 PowerPoint (M3/M4). |
| `routeCode : String` | Route/section, e.g. `VAN-FB` (M1/M2) or `STK-OSO` (M3/M4). | Derived from the operating-plan material. |
| `trackNumber : Int` | Physical track used by the operating pattern: `1`, `2`, or `12` for a roundtrip using both tracks. | Present in the operational and network material. |
| `maximumTrains : Int` | Maximum number of trains for the pattern. | Present in the operational material; exact interpretation should be confirmed where the source gives a range. |
| `headwaySeconds : Int` | Seconds between trains. | Present in M1/M2 operating plans; absent from M3/M4 and editor-created patterns in the current contract. |
| `did : String` | Destination ID used for the train operation. | Present in the CCR operating material (M1/M2) and the ATD - Alternativ TogDrift M3-M4 v2.1 PowerPoint (M3/M4). |
| `description : String` | Additional explanation of the operating pattern. | Model field; optional unless required by the source. |
| `color : String` | Hex color used to display the pattern on maps. | Added for the digital operating-plan editor and visualization. |

### OperationType

```text
PENDULUM
ROUNDTRIP
```

`PENDULUM` is supported by the VAN-FB fallback material (M1/M2) and the ATD - Alternativ TogDrift M3-M4 v2.1 PowerPoint/fallback material (M3/M4).

`ROUNDTRIP` is implemented as an operation type and means a pattern that uses
both tracks (track number `12` in the current contract).

---

## TrackSegment

### Purpose

Represents one physical track between two stations.

A scenario can cover one or more track segments.

### Sources

**M1/M2 — FBS 1 VAN-FB-CCR, page 3**

**M1/M2 — Case A PowerPoint, page/slide 7**

**M3/M4 — ATD - Alternativ TogDrift M3-M4 v2.1, page 1**

### Attributes

| Attribute | Meaning |
|---|---|
| `trackNumber : Int` | Track number: `1` or `2`. |
| `stationA : Station` | First endpoint station. |
| `stationB : Station` | Second endpoint station. |

The two stations at either end of the track are represented through a single relationship with multiplicity 2:

```text
TrackSegment "0..*" --> "2" Station : endpoints
```

## Crossover

### Purpose

Represents a connection between two track segments, used in the metro network
where a train can move between tracks.

The system also stores scenario coverage for crossovers:

```text
Scenario "1" -- "0..*" Crossover : covers
Crossover "0..*" --> "2" TrackSegment : connects
```

---

# Open questions for stakeholder

1. **StationDeployment (M3/M4):** Confirm whether M3/M4 uses the complete
   steward flow with `PENDING`, `MANNED`, `TASK_DONE`, and `CHECKED_OUT`.
2. **StaffingWindow (M3/M4):** Confirm whether M3/M4 stations also have
   staffing windows where they only need to be manned in certain periods.
3. **Action (M3/M4):** Confirm whether source material beyond the ATD
   PowerPoint contains steward instructions/tasks for M3/M4.
4. **OperatingPattern:** Confirm how `maximumTrains` should be interpreted
   where the source gives a range for the number of trains.
