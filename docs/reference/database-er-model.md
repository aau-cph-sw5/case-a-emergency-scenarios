# Database ER model

This document contains the Mermaid Crow's Foot entity-relationship diagram for the full Case A PostgreSQL schema across Flyway migrations `V001` through `V032` in [src/api/db/migrations/](../../src/api/db/migrations/).

The conceptual domain model lives in [docs/reference/domain-model.md](domain-model.md). This document covers what the relational representation adds: primary keys, foreign keys, uniqueness constraints, check constraints, triggers, and runtime role boundaries for `metro_app`.

Two terms recur below. A **track** is one of the two parallel rails of a line, numbered 1 or 2. A **track segment** is the physical stretch of one track between two neighbouring stations.

## Scope

This ER diagram models all 22 persisted PostgreSQL tables across three areas:

- Permanent metro network and schematic map geometry: `stations`, `station_map_positions`, `track_segments`, `crossovers`, and `crossover_map_positions`.
- Scenario reference data: `scenarios`, `scenario_versions`, `scenario_covers`, `operating_patterns`, `line_stops`, `station_requirements`, `staffing_windows`, `actions`, and `passenger_information`.
- Users, sessions, live operations, messaging, and audit logs: `users`, `auth_sessions`, `incident_activations`, `position_reports`, `station_messages`, `announcements`, `incident_events`, and `administration_logs`.

It does not model derived runtime views such as station deployments or active staffing overrides, which the API computes by replaying `position_reports` and `STAFFING_CHANGED` rows in `incident_events`. It does not include confidential Metro scenario content.

## ER diagram

```mermaid
erDiagram
    %% ============================================
    %% PERMANENT METRO NETWORK AND GEOMETRY
    %% ============================================

    stations {
        int id PK
        text code UK "unique station code, e.g. VAN"
        text name "NOT NULL since V002"
    }

    station_map_positions {
        int station_id PK,FK
        float x "schematic coordinate"
        float y "schematic coordinate"
    }

    track_segments {
        int id PK
        int track_number "1 or 2"
        int station_a_id FK
        int station_b_id FK
    }

    crossovers {
        int id PK
        int from_track_segment_id FK
        numeric from_position "0 to 1 along segment"
        int to_track_segment_id FK
        numeric to_position "0 to 1 along segment"
    }

    crossover_map_positions {
        int crossover_id PK,FK
        float x "schematic coordinate"
        float y "schematic coordinate"
    }

    %% ============================================
    %% SCENARIO REFERENCE DATA
    %% ============================================

    scenarios {
        text scenario_id PK "stable id, survives renames"
        text name
        text line_group "M1_M2 or M3_M4"
        int current_version_id FK "composite FK with scenario_id"
        timestamptz deleted_at "nullable soft delete"
    }

    scenario_versions {
        int id PK
        text scenario_id FK
        text version "unique per scenario"
        text revision
        text operating_plan_name "nullable API display name"
    }

    scenario_covers {
        text scenario_id FK
        int track_segment_id FK "XOR with crossover_id"
        int crossover_id FK "XOR with track_segment_id"
    }

    operating_patterns {
        int id PK
        int scenario_version_id FK "XOR with normal_line"
        text normal_line "M1, M2, M3, or M4"
        text operation_type "PENDULUM or ROUNDTRIP"
        text route_code
        int track_number "1, 2, or 12"
        int maximum_trains "non-negative"
        text did
        text description "nullable"
        text color "six-digit hex color"
        int headway_seconds "nullable, positive"
    }

    line_stops {
        int id PK
        int operating_pattern_id FK
        int station_id FK
        int sequence "positive, unique per pattern"
    }

    station_requirements {
        int id PK
        int scenario_version_id FK
        int station_id FK
        text placement "steward placement"
        int minimum_staffing "non-negative"
    }

    staffing_windows {
        int id PK
        int station_requirement_id FK
        text day_pattern
        time start_time
        time end_time "differs from start_time"
    }

    actions {
        int id PK
        int station_requirement_id FK
        int sequence "positive, unique per requirement"
        text instruction
    }

    passenger_information {
        int id PK
        int scenario_version_id FK
        text channel "PA or PID"
        text language
        text message
    }

    %% ============================================
    %% USERS, SESSIONS, LIVE OPERATIONS, AND AUDIT
    %% ============================================

    users {
        int id PK
        text username UK "unique on lower(username)"
        text password_hash
        text role "app-validated, no CHECK"
        text line_group "M1_M2 or M3_M4"
        timestamptz created_at
        timestamptz deleted_at "nullable soft delete"
        boolean is_disabled "default false"
    }

    auth_sessions {
        int user_id PK,FK "one active session per user"
        uuid jti UK
        timestamptz expires_at
        timestamptz revoked_at "nullable"
        timestamptz created_at
        timestamptz last_seen_at "nullable"
        text push_token "nullable FCM token"
    }

    incident_activations {
        int id PK
        int scenario_version_id FK "composite FK with scenario_id"
        text scenario_id FK "composite FK with line_group"
        text line_group "one active per line_group"
        timestamptz activated_at
        timestamptz deactivated_at "nullable, >= activated_at"
        int activated_by FK
    }

    position_reports {
        uuid id PK
        int activation_id FK
        text staff "user id as text"
        text station "station code as text"
        text event "EN_ROUTE, ARRIVED, CANCELLED, or CHECKED_OUT"
        boolean task_done "default false"
        uuid client_report_id UK "nullable, paired with hash"
        text client_request_hash "nullable SHA-256 hash"
        timestamptz reported_at
        timestamptz received_at
    }

    station_messages {
        int id PK
        uuid client_message_id UK
        int activation_id FK
        text station
        text sender "STATION or CONTROL_ROOM"
        text text "1 to 1000 non-blank chars"
        timestamptz written_at
        timestamptz received_at
    }

    announcements {
        int id PK
        uuid client_message_id UK
        text line_group "M1_M2 or M3_M4"
        int sender_id FK
        text text "1 to 1000 non-blank chars"
        timestamptz written_at
        timestamptz received_at
    }

    incident_events {
        uuid id PK
        bigint sequence UK "monotonic identity"
        text type "uppercase event name"
        int schema_version "positive"
        text actor_type "USER or SYSTEM"
        text actor_id
        text actor_role "required iff actor_type is USER"
        text subject_type
        text subject_id
        text activation_id "nullable soft text reference"
        text line "nullable"
        jsonb payload "JSON object"
        timestamptz server_time
        timestamptz client_time "nullable"
    }

    administration_logs {
        int id PK
        text action "account or scenario audit action"
        int actor_user_id FK
        timestamptz occurred_at
        text target_id "non-empty target identifier"
    }

    %% Network relationships
    stations ||--o| station_map_positions : "schematic position"
    stations ||--o{ track_segments : "endpoint A"
    stations ||--o{ track_segments : "endpoint B"
    track_segments ||--o{ crossovers : "from segment"
    track_segments ||--o{ crossovers : "to segment"
    crossovers ||--o| crossover_map_positions : "schematic position"

    %% Scenario relationships
    scenarios ||--|{ scenario_versions : "versions"
    scenarios |o--o| scenario_versions : "current version"
    scenarios ||--o{ scenario_covers : "covers"
    track_segments |o--o{ scenario_covers : "covered segment"
    crossovers |o--o{ scenario_covers : "covered crossover"
    scenario_versions |o--o{ operating_patterns : "scenario patterns"
    operating_patterns ||--|{ line_stops : "route stops"
    stations ||--o{ line_stops : "stopped at"
    scenario_versions ||--o{ station_requirements : "requires"
    stations ||--o{ station_requirements : "required at"
    station_requirements ||--o{ staffing_windows : "active during"
    station_requirements ||--o{ actions : "actions"
    scenario_versions ||--o{ passenger_information : "passenger info"

    %% Auth, live operations, messaging, and audit relationships
    users ||--o| auth_sessions : "active session"
    users ||--o{ incident_activations : "activated by"
    users ||--o{ announcements : "sent by"
    users ||--o{ administration_logs : "performed by"
    scenarios ||--o{ incident_activations : "line-group scenario"
    scenario_versions ||--o{ incident_activations : "pinned version"
    incident_activations ||--o{ position_reports : "steward reports"
    incident_activations ||--o{ station_messages : "station chat"
    incident_activations |o..o{ incident_events : "soft text activation_id"
```

## Relational additions

### Keys

The ER model adds database identifiers and references that do not appear in the conceptual entity model:

- `PK` marks the primary key that uniquely identifies a row.
- `FK` marks a foreign key connecting rows between tables.
- `UK` marks a unique constraint or unique index.

`scenarios.scenario_id` is a text primary key so scenario references survive display-name edits. `position_reports` and `incident_events` use generated UUID primary keys, while `incident_events.sequence` supplies a monotonically increasing identity order. `station_map_positions`, `crossover_map_positions`, and `auth_sessions` reuse their parent foreign key as the primary key to enforce a one-to-one limit. `scenario_covers` has no primary key since `V017` dropped `scenario_covers_pkey`; two partial unique indexes enforce uniqueness instead. The remaining tables use generated integer `id` primary keys.

### Versioning and soft deletion

All scenario content belongs to a `scenario_versions` row rather than directly to `scenarios`. Operating patterns, station requirements, and passenger information reference the version directly, and line stops, staffing windows, and actions attach through their parent rows. When an admin edits a scenario, the application writes a new version and updates `scenarios.current_version_id`. Older versions remain immutable so historical activations keep pointing to the exact version that ran.

A composite deferrable foreign key prevents a scenario from pointing to another scenario's version:

```sql
FOREIGN KEY (scenario_id, current_version_id)
    REFERENCES scenario_versions (scenario_id, id)
    DEFERRABLE INITIALLY DEFERRED
```

`UNIQUE (scenario_id, version)` allows different scenarios to reuse version strings such as `1.0` while blocking duplicates within one scenario.

Both `scenarios.deleted_at` in `V027` and `users.deleted_at` in `V025` implement soft deletion so historical `incident_activations`, `announcements`, and `administration_logs` retain valid foreign keys. `users.is_disabled` blocks login without hiding the account from the admin list.

### Relationships

| Relationship | Database implementation |
| --- | --- |
| Station to schematic position | `station_map_positions.station_id` to `stations.id` |
| TrackSegment to Station endpoints | `track_segments.station_a_id` and `station_b_id` to `stations.id` |
| Crossover to TrackSegment | `crossovers.from_track_segment_id` and `to_track_segment_id` to `track_segments.id` |
| Crossover to schematic position | `crossover_map_positions.crossover_id` to `crossovers.id` |
| Scenario to ScenarioVersion | `scenario_versions.scenario_id` to `scenarios.scenario_id` |
| Scenario to current ScenarioVersion | Composite `(scenario_id, current_version_id)` to `scenario_versions (scenario_id, id)` |
| Scenario to covered TrackSegment or Crossover | `scenario_covers.scenario_id` to `scenarios.scenario_id`, plus `track_segment_id` or `crossover_id` |
| ScenarioVersion to OperatingPattern | `operating_patterns.scenario_version_id` to `scenario_versions.id` |
| OperatingPattern to LineStop | `line_stops.operating_pattern_id` to `operating_patterns.id` |
| LineStop to Station | `line_stops.station_id` to `stations.id` |
| ScenarioVersion to StationRequirement | `station_requirements.scenario_version_id` to `scenario_versions.id` |
| StationRequirement to Station | `station_requirements.station_id` to `stations.id` |
| StationRequirement to StaffingWindow | `staffing_windows.station_requirement_id` to `station_requirements.id` |
| StationRequirement to Action | `actions.station_requirement_id` to `station_requirements.id` |
| ScenarioVersion to PassengerInformation | `passenger_information.scenario_version_id` to `scenario_versions.id` |
| User to AuthSession | `auth_sessions.user_id` to `users.id` |
| IncidentActivation to Scenario and ScenarioVersion | Composite `(scenario_id, line_group)` to `scenarios` and `(scenario_id, scenario_version_id)` to `scenario_versions` |
| IncidentActivation to User | `incident_activations.activated_by` to `users.id` |
| PositionReport to IncidentActivation | `position_reports.activation_id` to `incident_activations.id` |
| StationMessage to IncidentActivation | `station_messages.activation_id` to `incident_activations.id` |
| Announcement to User | `announcements.sender_id` to `users.id` |
| AdministrationLog to User | `administration_logs.actor_user_id` to `users.id` |
| IncidentEvent to IncidentActivation | Soft text reference `incident_events.activation_id` without a foreign key constraint |

### Network, crossovers, and coverage rules

Stations, track segments, crossovers, and schematic coordinates describe the permanent physical network shared across all scenarios.

- `stations.code` is unique and `stations.name` is required since `V002`.
- `track_segments` enforces `CHECK (station_a_id <> station_b_id)` and a unique index on `(track_number, LEAST(station_a_id, station_b_id), GREATEST(station_a_id, station_b_id))` so reversing endpoints cannot create a duplicate segment.
- `crossovers` enforces `from_track_segment_id <> to_track_segment_id`, positions in `[0, 1]`, and a unique index `crossovers_connection_unique` across undirected endpoint pairs together with their normalized positions, which allows multiple crossovers at distinct positions between the same two segments. Two triggers in `V017`, `crossovers_validate_tracks` and `track_segments_validate_crossovers`, reject crossovers connecting two segments with the same track number and prevent segment edits that would invalidate an existing crossover.
- `scenario_covers` belongs to `scenarios`, not to a version. A check constraint `scenario_covers_one_element_check` enforces that each row references either `track_segment_id` or `crossover_id`, never both and never neither, backed by separate partial unique indexes.

### Operating patterns and normal service

Migration `V016` removed the separate `operating_plans` table. Operating patterns reference `scenario_versions` directly, and `scenario_versions.operating_plan_name` holds the optional API display name.

Migration `V018` added `operating_patterns.normal_line` for permanent normal service on `M1`, `M2`, `M3`, or `M4`. The check constraint `operating_patterns_one_owner_check` requires each pattern to have either `scenario_version_id` or `normal_line`, never both.

- `operation_type` is `PENDULUM` or `ROUNDTRIP`.
- `track_number` allows `1`, `2`, or `12` to represent both tracks.
- `color` in `V022` requires a six-digit hex string matching `^#[0-9A-Fa-f]{6}$`.
- `headway_seconds` in `V029` is optional and positive when present.
- `line_stops` stores ordered stops with `UNIQUE (operating_pattern_id, sequence)` and `sequence > 0`.

### Station requirements, staffing windows, and actions

`station_requirements` links one `scenario_versions` row to one `stations` row with `placement` and non-negative `minimum_staffing`.

- `staffing_windows` stores `day_pattern`, `start_time`, and `end_time`. A check rejects equal times; an `end_time` earlier than `start_time` represents a window crossing midnight.
- `actions` stores ordered steward instructions with `UNIQUE (station_requirement_id, sequence)` and `sequence > 0`.

### Users, sessions, and push tokens

`users` enforces case-insensitive username uniqueness through a unique index on `lower(username)` and restricts `line_group` to `M1_M2` or `M3_M4`. `users.role` has no database `CHECK` constraint; the application validates it against `ROLES` in [src/shared/auth/roles.ts](../../src/shared/auth/roles.ts).

`auth_sessions` uses `user_id` as its primary key so each account has at most one active session. Logging in again replaces the row and its `jti`. `push_token` in `V026` stores the steward device's Firebase Cloud Messaging token on the active session so logout or re-login stops pushes to the previous phone.

### Live activations, position reports, and messaging

- `incident_activations` enforces at most one open scenario per line group via the partial unique index `one_active_incident_per_group` on `(line_group) WHERE deactivated_at IS NULL`. Composite foreign keys guarantee that the pinned version belongs to the scenario and that the scenario belongs to the activation's line group.
- `position_reports` stores immutable steward status events with `event` in `EN_ROUTE`, `ARRIVED`, `CANCELLED`, or `CHECKED_OUT` and boolean `task_done`. Both `client_report_id` and `client_request_hash` in `V013` must either be null or set, so the server replays queued offline reports idempotently. The API derives current station deployments by replaying `position_reports` instead of storing them in a separate table.
- `station_messages` in `V020` stores anonymous station chat tied to an activation, with `sender` limited to `STATION` or `CONTROL_ROOM` and `client_message_id` unique for offline FIFO retries.
- `announcements` in `V030` stores one-way operator broadcasts per `line_group` with `sender_id` referencing `users` and `client_message_id` unique. Announcements are independent of `incident_activations` so history remains visible outside an active scenario.

### Append-only audit logs and `metro_app` role boundaries

The runtime application connects as the restricted PostgreSQL role `metro_app` introduced in `V008`, whereas Flyway migrations and seed scripts connect as the owner role `metro`.

- Triggers in `V007` reject `UPDATE`, `DELETE`, and `TRUNCATE` on `incident_events` with SQLSTATE `23001`, and `V008` revokes those write privileges from `metro_app`. Live staffing overrides write `STAFFING_CHANGED` events here so each override and its audit record commit together.
- `administration_logs` in `V031` and `V032` records account and scenario administration actions, namely `ACCOUNT_CREATED`, `ACCOUNT_UPDATED`, `ACCOUNT_DELETED`, `SCENARIO_CREATED`, `SCENARIO_UPDATED`, `SCENARIO_DELETED`, and `SCENARIO_RESTORED`, with `UPDATE`, `DELETE`, and `TRUNCATE` revoked from `metro_app`.
- `station_messages` and `announcements` revoke `UPDATE`, `DELETE`, and `TRUNCATE` from `metro_app`.
- `incident_activations` revokes `DELETE` and `TRUNCATE` from `metro_app`.
- `stations` and `track_segments` grant only `SELECT` to `metro_app`. `scenarios` grants `SELECT`, `INSERT`, and column-level `UPDATE` on `current_version_id`, `deleted_at`, and `name`. [tests/integration/auth/app-role-privileges.test.ts](../../tests/integration/auth/app-role-privileges.test.ts) tests the full privilege matrix.
