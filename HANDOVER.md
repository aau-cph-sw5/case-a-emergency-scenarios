# Handover note. Case A – Emergency Scenarios

**Written by.** Team A (Groups 7, 9 and 10)  
**Date.** 2026-12-16  
**For.** The 2027 cohort

Read this first, then the architecture decision records in [`docs/adr/`](docs/adr/), then the
tests, then the code.

If you want to get the product running, start with the repository's [README](README.md). It is the entry point for setting up and running the entire system, with links to the detailed setup guides. 
This note is a lookup for the state of the product and the things you need to know before continuing development.

| Looking for | Start here |
|---|---|
| Getting the system running | [README](README.md), [commands and test users](COMMANDS.md) |
| Docker, PostgreSQL and migrations | [Database guide](src/api/db/README.md) |
| Scenario and network data | [Seed loader guide](scripts/seeding/README.md) |
| Android Studio, Expo and native builds | [Expo guide](docs/instructions/Developing-with-expo-guide.md) |
| How the system is built and why | [Architecture decisions](docs/adr/), [domain model](docs/reference/domain-model.md), [API contracts](contracts/v1/), [tests](tests/) |
| What Metro told us and what to work on next | [Sprint records](docs/records/sprints/), [usability findings](docs/usability-evaluation/findings.md), [suggested PBIs](docs/usability-evaluation/suggested-pbis.md) |

All links above are relative to the repository root.

---

## In one paragraph

Case A (Nød-scenarier) helps Metro coordinate fallback scenarios. 
Operators activate and end scenarios, see station coverage and communicate with stewards through the web application. 
Stewards use the Android app to see the active scenario, choose a station and report their status. 
Administrators maintain users and scenarios; analyst functionality is partly integrated. 
The system supports M1/M2 and M3/M4 separately, with one active scenario per line group. 
It supplements the radio and does not control trains or track stewards' physical locations. 
The main workflow is implemented, but the alarms, manning zones and operator view still need work. 
The product has not been verified for use in Metro's daily operation. 

## What works

Use the [original backlog](https://github.com/aau-cph-sw5/semester-docs/blob/main/backlog/case-a-emergency-scenarios.md) and GitHub issues together. 
Several PBIs changed during the project, so a closed issue does not necessarily mean its original acceptance criteria were implemented. Paths below are relative to the repository root.

| Item | What it does | Notes |
|---|---|---|
| MET-A-001 – Domain model | Models the permanent network, versioned scenarios, station requirements and activations separately. | [`docs/reference/domain-model.md`](docs/reference/domain-model.md); updated in #575. |
| MET-A-002 – Persistence and seeding | Stores scenario and network data in PostgreSQL. Flyway manages the schema; seed scripts validate and import reference data. | Migrations V001–V032. See [`scripts/seeding/README.md`](scripts/seeding/README.md). Real Metro data is kept outside Git. |
| MET-A-003 – API contracts | Versioned OpenAPI and JSON schemas describe the shared API and generate TypeScript types. | [`contracts/v1/`](contracts/v1/), [`contracts/CHANGELOG.md`](contracts/CHANGELOG.md) (9.7.0 in the inspected revision), ADR 0017. |
| MET-A-004 – Live updates | Socket.IO notifies clients about changes; clients fetch the updated state through HTTP. | ADRs 0008/0010/0019. On staging, PR #203 measured 95% of 25 simulated clients receiving the scenario within 3 seconds. |
| MET-A-005 – Offline reading | Stewards can read a previously downloaded active scenario, instructions and assignment offline. | The app shows when the data was last updated. See ADR 0011 and [`src/mobile/offline/`](src/mobile/offline/). |
| MET-A-006 – Offline reporting | En-route reports are queued locally and sent on reconnect, including after app restart. | ADR 0013; UUID-based deduplication prevents replay. See [`src/mobile/positions/offline/`](src/mobile/positions/offline/) and the limitations below. |
| MET-A-007 – Activate scenario | Operators can search, preview and confirm a predefined scenario. | One active scenario per line group. [`src/web/scenarios/`](src/web/scenarios/) and [`src/api/services/activation-service.ts`](src/api/services/activation-service.ts). |
| MET-A-008 – Staffing requirements | Operators see required and actual staffing and can adjust requirements during an activation. | #507; existing assignments are kept when requirements are lowered. [`src/web/station-coverage/`](src/web/station-coverage/) and [`src/shared/scenario/staffing.ts`](src/shared/scenario/staffing.ts). |
| MET-A-009 – Switch/stand down | Operators can replace or end an activation. The old activation is retained as history. | ADR 0020; a new activation starts with new assignments. |
| MET-A-010/031 – Steward map | Shows relevant lines, routes, closures, station requirements and instructions, including cached data when available. | Shared route derivation in [`src/shared/map/`](src/shared/map/); [`src/mobile/map/`](src/mobile/map/). The network-wide view was not implemented. |
| MET-A-011/012 – Staffing overview | Operators can see staffing gaps, pending arrivals and current coverage. En-route stewards reserve a place but do not count as present. | ADR 0015; [`src/api/repositories/deployment-status.ts`](src/api/repositories/deployment-status.ts) and [`src/shared/scenario/staffing.ts`](src/shared/scenario/staffing.ts). |
| MET-A-014/015 – Steward status | Stewards select a station, report en route, arrive, cancel or check out. The model also supports a station-level task-done event. | The server validates transitions and capacity. No GPS or operator approval of checkout. |
| MET-A-018 – Push infrastructure | The server sends relevant events through Firebase Cloud Messaging (FCM); the app registers push tokens. | ADR 0014 (push); [`src/api/services/push-service.ts`](src/api/services/push-service.ts), [`src/mobile/push/`](src/mobile/push/). Reliable alarm delivery is not finished. |
| MET-A-019 – Scenario suggestions | BM25 ranks up to five scenarios from a Danish incident description, or falls back to the full catalogue. Operators confirm the activation themselves. | [`docs/reference/scenario-suggestion.md`](docs/reference/scenario-suggestion.md). Run `npm run eval:suggestion`. On synthetic data, BM25 top-one/top-three was 11/12 each, against 1/12 and 11/12 for the station-only baseline. At threshold 0.15, it rejected 3/5 vague descriptions correctly. Same 17 descriptions used for calibration; not Metro-validated accuracy. |
| MET-A-022 – Announcement draft | Activation prepares an editable announcement. It is not sent automatically. | Implemented through the AllChat workflow rather than individual dispatch. |
| MET-A-023 – Incident log | Accepted changes are logged with server time, actor, subject and event data. | ADR 0022; [`docs/reference/incident-log.md`](docs/reference/incident-log.md). Database grants/triggers protect entries from changes by the application role, not the database owner. Key writes are transactional. |
| MET-A-024 – Analyst (partially integrated) | Analyst login, a dedicated page and an API returning ordered incident events with server/client time. | #368 and #538. The timeline and CSV changes are on another branch; see below. |
| MET-A-025 – Role-based access | Internal accounts, JWT sessions, role routing and server-side authorization by line group. | ADRs 0009/0019; seeded test users are documented. Not integrated with Metro's identity system. |
| MET-A-027 – Usability evaluation | Tested simulated workflows with three stewards and one operator on 25 November. | [`docs/usability-evaluation/`](docs/usability-evaluation/). Only two stewards were timed, partly approximately. Later improvements have not been retested with the participants. |
| MET-A-029 – Station chat | Operators and checked-in stewards can communicate about a station. Messages are stored, and stewards can queue messages offline. | Replaces MET-A-016/017. [`src/web/chat/`](src/web/chat/), [`src/mobile/chat/`](src/mobile/chat/). For nonurgent communication. |
| MET-A-030 – Administration | Administrators manage users, roles and scenarios, including creating/editing versions and rolling back to a previous version. Changes are logged. | #343; ADR 0020; [`src/web/admin/`](src/web/admin/) and [`src/web/scenario-builder/`](src/web/scenario-builder/). Existing activations keep their selected version. |
| MET-A-032 – AllChat | Operators can send one-way announcements to all stewards in their line group. | #505; [`src/api/services/announcement-service.ts`](src/api/services/announcement-service.ts). Previously received information can be read again. |
| MET-A-033 – Alarm/confirmation sounds (partial) | Separate start/end Android channels, sound assets and vibration patterns exist, as do confirmation sounds for successful check-in/out. | #506; ADR 0016 (Proposed). This is not proof that the scenario alarms work on Metro's phones. |

The [CI run for PR #575](https://github.com/aau-cph-sw5/case-a-emergency-scenarios/actions/runs/49775338980) tested commit `ad96cb9`: 1,447 tests passed (549 unit, 248 integration and 650 Jest), zero failed/skipped, 95.89% application line coverage and a passing SonarQube quality gate. #575 is documentation-only.
The report's earlier staging figures refer to a different revision. Passing CI does not mean the full workflow or alarm delivery has been verified on actual devices.

## What does not work

Severity reflects the impact on the product and next cohort, not Metro's official safety classification.

| Item | What is wrong | How bad |
|---|---|---|
| MET-A-018/033 – Alarm notifications | The FCM infrastructure and Android alarm channels are in place, but the alarms still need to work reliably on the steward phones, including when locked, backgrounded and silent. Offline phones cannot receive a new push immediately; Do Not Disturb may suppress the alert. | High. Our first priority. **[CONFIRM: exact failure, affected device/build, reproduction and device configuration. Waiting for specifics from Simon]** |
| Manning zones (suggested PBI 1) | Stewards have a line group, but cannot select a working zone for their shift to filter available assignments. Redirection and requests for assistance outside the zone are not implemented. | High. The current workflow can offer stations too far away or irrelevant to the steward. |
| Operator view (suggested PBI 5) | The existing dashboard works, but does not adapt to the operator's needs during an active scenario. The operator asked for more room for staffing, simultaneous chats, a minimisable map and less scrolling. Potentially a customisable feed. | Medium/high. The proposed redesign has not been tested with additional operators. |
| MET-A-024 – Analyst integration | [Issue #23](https://github.com/aau-cph-sw5/case-a-emergency-scenarios/issues/23) is closed, but [`src/web/AnalystDashboard.tsx`](src/web/AnalystDashboard.tsx) on the inspected `dev` still says “Incident timeline coming soon”. [#570](https://github.com/aau-cph-sw5/case-a-emergency-scenarios/pull/570) (timeline) and [#571](https://github.com/aau-cph-sw5/case-a-emergency-scenarios/pull/571) (CSV) merged into `364-2-read-incident-events` on 10 December; #538 merged into `dev`. #562/#564 closed without merging. | High for analysts.|
| MET-A-005/006 – Offline workflow | Only previously saved information is readable offline. Arrival, cancellation and checkout require a connection and cannot overtake a queued en-route report. The complete offline flow and five-second reconnection target have not been independently demonstrated under realistic conditions. | High with unstable connectivity. |
| MET-A-006/023 – Late reports | Queued reports for ended/replaced activations are rejected (E1003) and never logged historically, although Metro's August response favoured retaining them without affecting live coverage. | High for incident reconstruction. |
| MET-A-012/015 – Coverage | If someone leaves without checking out, they are still counted as present until checkout or stand-down. The original 30-second stale-presence rule was removed after Metro feedback. | High if the operator assumes self-reported coverage is always accurate. |
| MET-A-007/009 – Overlapping incidents | No automatic coordination of concurrent scenarios in the same line group. | High if required later; deliberate scope decision from Sprint 3. |
| MET-A-019/020 – Suggestion accuracy | BM25 largely matches place and track, not incident type. It struggles with lowercase codes, informal names, synonyms and compound terms. No independent expert-labelled evaluation exists. | High if treated as a decision maker. Its score is not a calibrated probability. |
| MET-A-027 – Usability | Participants had difficulty spotting relevant stations, understanding scenario changes and finding messages. No repeat test or measurement of reduced radio traffic under actual emergency pressure. | Medium/high. See [`docs/usability-evaluation/findings.md`](docs/usability-evaluation/findings.md). |
| MET-A-031/032 – Cross-line visibility | Stewards do not see active scenarios or announcements from other line groups. | Medium; relevant disruptions elsewhere can be missed. |
| MET-A-005 – Cache protection | Scenario data is stored in AsyncStorage without snapshot encryption. #250 was closed as not planned; backup exclusion is not verified. | High for confidential data on operational devices. |
| MET-A-003 – Stub/contracts | The stub no longer reflects the real API, including the line-group login contract. CI does not separately enforce type generation or fixture validation. | Medium; use the real API and regenerate/validate contracts. |
| MET-A-028 – E2E tests | [`tests/e2e/README.md`](tests/e2e/README.md) is a placeholder. API/socket integration tests and manually exercised flows are not a full automated operator-to-steward UI test. | High; cross-component regressions may pass CI. |

## What was cut, and why

These are scope changes, not necessarily failed implementations.

| Item | Reason |
|---|---|
| MET-A-013 – Separate position report | Redundant after the self-assignment/check-in flow in MET-A-015. Confirmed in the issue on 10 November. |
| MET-A-016 – Individual dispatch | Replaced by station chat (MET-A-029) and later AllChat (MET-A-032). Sprint 4 feedback showed that stewards are self-managing; the operator mainly needs to see coverage. |
| MET-A-017 – Per-recipient acknowledgement | Removed with individual dispatch after Sprint 4 feedback and PO agreement. |
| MET-A-020 – Expert-labelled evaluation | Metro did not provide the labelled examples. The PO agreed to close the PBI and extend MET-A-019 with an internal evaluation instead. |
| MET-A-021 – Response checklist | Metro had no operator checklist and did not ask us to create safety-critical procedures. The issue was later reframed as a task/information list. DID, passenger information and station-task display exist; a tracked operator checklist does not.|
| MET-A-026 – Permission matrix | Not needed as a separate PBI according to the report. Roles and server-side checks exist, but a complete permission matrix with tests for every entry was not delivered/verified. [#25](https://github.com/aau-cph-sw5/case-a-emergency-scenarios/issues/25) is closed as not planned. |
| MET-A-034 – Incident staffing analysis ([#561](https://github.com/aau-cph-sw5/case-a-emergency-scenarios/issues/561)) | Historical staffing analysis against scenario requirements was closed as not planned, separate from the event timeline. The final sprint review revealed that the metro would appreciate some statistics with the collected data. |
| Automatic overlapping scenarios | Sprint 3: Metro can coordinate unrelated concurrent incidents manually. |
| GPS tracking, approved checkout and individual task reporting | Metro's Sprint 2/4 feedback: trust stewards to report presence and manage their own work. The operator needs coverage, not physical tracking or approval of every action. ADRs 0015/0025. |

## Still blocked on Metro Service

Some of these questions were partly answered during reviews. We record what was agreed and what we still need clarified.

| Item | The question | What we assumed | Where the assumption is |
|---|---|---|---|
| Manning zones (suggested PBI 1) | How are shift zones assigned, and when can a steward be sent outside their zone? | Stewards pick their own station within their line group. Reporting en route to another station releases the old reservation. | [Suggested PBI 1](docs/usability-evaluation/suggested-pbis.md#suggested-pbi-1--daily-working-zones-and-individual-steward-assignments), [ADR 0015](docs/adr/0015-steward-flow-as-position-report-events.md) |
| Station coverage (MET-A-011/012) | Can one steward be responsible for several stations? When should their last check-in stop counting? | A steward counts towards coverage at their checked-in station until checkout or stand-down. | [#11](https://github.com/aau-cph-sw5/case-a-emergency-scenarios/issues/11), [Coverage code](src/api/repositories/deployment-status.ts) |
| Shuttle trains (suggested PBI 3) | Which shuttles need a steward on board, and how should stewards identify the train and check in or transfer to a station? | Stewards can only check in at stations. | [Position report contract](contracts/v1/position-report.schema.json) |
| Work-phone alerts (MET-A-018/033) | Which events should sound or vibrate on locked or silent work phones? When should the app remind stewards to check in? | Start and end use separate Android channels. A 5–10 minute arrival reminder came up in the usability test. | [ADR 0016](docs/adr/0016-sound-scenario-alarms-through-silent-mode.md), [Suggested PBI 7](docs/usability-evaluation/suggested-pbis.md#suggested-pbi-7--arrival-reminders-and-intuitive-mobile-interactions) |
| Scenario readiness (suggested PBI 6) | Who confirms that a scenario is running, and what instructions do stewards need when it starts or changes? | We record activation and station status. There is no separate confirmation that the scenario is running. | [Activation code](src/api/repositories/activation-repository.ts), [Suggested PBI 6](docs/usability-evaluation/suggested-pbis.md#suggested-pbi-6--clear-scenario-instructions-and-agreed-operational-progress) |
| Operator view (suggested PBI 5) | What must stay visible during a scenario, and how many chats should fit on the control-room screens? | The dashboard redesign is based on feedback from one M1/M2 operator. | [Operator feedback](docs/usability-evaluation/operator/operator-feedback.md) |
| Other line groups (MET-A-031/032) | Which disruptions and announcements should stewards see from other line groups? Is manual coordination still enough for simultaneous incidents? | Access is limited to the user's line group. Metro previously agreed to coordinate unrelated incidents manually. | [Line-group rules](src/shared/auth/line-groups.ts), [Sprint 3 review](docs/records/sprints/sprint-3/sprint-3-review.md) |
| Radio and chat (MET-A-029/032) | What belongs on the radio, in station chat or in AllChat? Do stewards need station chat before check-in? | Urgent messages go over radio. Station chat is tied to check-in. AllChat is one-way from the control room. | [#331](https://github.com/aau-cph-sw5/case-a-emergency-scenarios/issues/331), [#505](https://github.com/aau-cph-sw5/case-a-emergency-scenarios/issues/505) |
| Chat history (MET-A-023/029) | How long should messages be available, and should the incident log keep messages that contain a name? | Station messages use the station or control room as sender. The full message text goes into the incident log. | [Station message service](src/api/services/station-message-service.ts) |
| Offline scenario (MET-A-005) | When is the saved scenario too old to rely on? | The app keeps the last copy and warns after 60 minutes. | [Scenario cache](src/mobile/offline/scenario-snapshot.ts) |
| Late position reports (MET-A-006/023) | Should reports sent after a scenario ends or changes still appear in the incident log? | Metro preferred keeping them for the record. The current API rejects them without logging them. | [ADR 0013](docs/adr/0013-resolve-conflicts-for-queued-position-reports.md) |
| M3/M4 staffing (MET-A-001/002) | What are the exact M3/M4 staffing windows and station tasks? | We use the same staffing model as M1/M2. Metro said the M3/M4 windows are less strict. | [Domain model](docs/reference/domain-model.md), [Sprint 2 review](docs/records/sprints/sprint-2/sprint-2-review.md) |
| Scenario search (MET-A-019/020) | How do operators find scenarios on each line group? If evaluation resumes, can Metro label Danish incident examples? | Search mainly matches station and track. We tested on a small set of examples we wrote ourselves. | [Scenario search](docs/reference/scenario-suggestion.md), [#20](https://github.com/aau-cph-sw5/case-a-emergency-scenarios/issues/20) |
| Scenario versions (MET-A-001/030) | Which changes need a new version, and who can approve or roll back a change? | Admin edits create a new version. An active scenario keeps the version it started with. | [Scenario editor service](src/api/services/scenario-edit-service.ts) |
| Sign-in and audit log (MET-A-023/025) | Will Metro use shared control-room accounts, individual accounts or managed work-phone sign-in? Does the log need the operator's name? | The log records the signed-in account. A shared login would only identify that account. | [Authentication](src/api/services/auth-service.ts), [Incident log](docs/reference/incident-log.md) |
| Staffing history (MET-A-034) | Which staffing figures should analysts be able to see after an incident? | We store the incident events and scenario version. There is no staffing analysis yet. | [#561](https://github.com/aau-cph-sw5/case-a-emergency-scenarios/issues/561), [Incident log](docs/reference/incident-log.md) |


## Where the bodies are buried

These are the things we would want to know before changing the code. For installation and day-to-day commands, use the README and its guides instead.

| Area | What to watch out for | Where to look |
|---|---|---|
| Alarms | Test on the actual Samsung work phones with a native build, not only Expo Go or API tests. Token registration, the FCM payload and Android channel settings must agree. Changing a channel sound in code alone may not change an existing device. | ADRs 0014 (FCM)/0016; [push service](src/api/services/push-service.ts), [registration](src/mobile/push/register-push.ts), [channels](src/shared/push-channels.ts), [Expo guide](docs/instructions/Developing-with-expo-guide.md). |
| Steward status and coverage | Changing the status flow affects capacity, reservations, offline reports and incident logging. Keep UUID deduplication and server time. E1003 = ended scenario; E1006 = invalid transition; E1008 = full station. | ADRs 0013/0015; [position service](src/api/services/position-report-service.ts), [deployment status](src/api/repositories/deployment-status.ts), [staffing](src/shared/scenario/staffing.ts), [offline queue](src/mobile/positions/offline/). Test in [positions](tests/integration/positions/) and [coverage](tests/unit/station-coverage/). |
| Manning zones | Don't start from scratch. Use the existing staffing rules (#507), status transitions and push infrastructure; clarify zone boundaries and redirection with Metro first. A working zone is not a GPS location. | [Suggested PBI 1](docs/usability-evaluation/suggested-pbis.md), ADRs 0015/0019/0025. |
| Operator view | The redesign needs to build on the existing map, chat and coverage components. O1's proposed layout has not been validated with other operators. | [Operator feedback](docs/usability-evaluation/operator/operator-feedback.md), [suggested PBI 5](docs/usability-evaluation/suggested-pbis.md), [operator code](src/web/operator/). |
| Scenario versions | Fetch a running scenario using its activation ID so you get the version pinned at activation rather than the current catalogue version. Reseeding can overwrite content belonging to existing version IDs, including historically used versions. | ADR 0020; [scenario seeding](scripts/seeding/seed-scenarios.ts), [activation version test](tests/integration/activations/active-scenario.test.ts). |
| Line groups | Not just a UI filter: database queries, authorization and Socket.IO rooms are separated. Changing visibility also affects access control. | ADR 0019; [line-group tests](tests/integration/auth/line-groups.test.ts). |
| Analyst view | Review the existing feature-branch work before implementing another timeline. The issue status is ahead of the inspected `dev` branch. | [#570](https://github.com/aau-cph-sw5/case-a-emergency-scenarios/pull/570), [#571](https://github.com/aau-cph-sw5/case-a-emergency-scenarios/pull/571), their dependencies. |
| Contracts and errors | The stub is outdated. An HTTP 409 alone does not tell you whether to retry. E0006 and E0007 cover multiple errors. Change schemas, version and changelog together; regenerate and validate types instead of editing them manually. | [Contracts](contracts/), [error codes](src/shared/error-codes.ts), ADRs 0017/0018; [commands](COMMANDS.md). |
| ADRs | Several adopted decisions are still marked Proposed. There are two ADRs numbered 0014: FCM and suggestion confidence. | [ADR directory](docs/adr/). Use the full filenames. |
| Confidential data | Seed data was removed from Git on 14 October, but it can remain in older commits. Do not recover it from Git history or share it in fixtures, issues, logs or PRs. Get the approved files and access through the semester coordinator. | ADR 0026; [seed loader guide](scripts/seeding/README.md). |
| Local and hosted environments | The phones must be able to reach the development computer. University Wi-Fi and changed IPs caused issues. Expo Go does not test native push; Render/Supabase free-tier limitations may affect hosted access. Hosted production is not Metro's live system. | [README](README.md), [Expo guide](docs/instructions/Developing-with-expo-guide.md), ADRs 0001/0002.|
| Tests | The full automated user journey is missing. Build on the existing test suites and characterise the current behaviour before changing it. | [Tests](tests/), [E2E README](tests/e2e/README.md). |

The README must be able to stand on its own for onboarding. Before handing over, correct and verify the seed commands in the README against the [seed loader guide](scripts/seeding/README.md), link this note and the relevant guides, and record the clean-clone result. The handover note should not become a second setup guide.

## The three things we would do first

1. **Get the alarm notifications working (MET-A-018/033).** Make scenario start/end alarms noticeable on the actual steward phones, including locked, backgrounded and silent states. This is the first thing we would fix because none of the other functionality helps if stewards do not know a scenario has started.
2. **Implement manning zones (suggested PBI 1).** Let stewards select their working zone for the shift and see relevant available station assignments. Build on the existing staffing rules and clarify requests for help/redirection with Metro, so stewards spend less time looking for a suitable station.
3. **Overhaul the operator view (suggested PBI 5).** Give the operator a layout for scenario selection and another for active coordination, with the relevant staffing information, chats and a minimisable map. The information needs change after activation, and the dashboard should reflect that.

## Things we got wrong

- We focused too much on individual features before integrating them. The third sprint review made it clear that working separately does not mean we have a working product.
- We assumed too much about how Metro wanted stewards to be assigned and monitored. Their feedback in Sprint 4 changed our understanding of the workflow considerably. We should have demonstrated the workflow earlier.
- The stub helped us develop in parallel but was not kept up to date. We should have made updating and validating the shared contracts part of CI.
- Several ADRs were written retrospectively or left in Proposed. Recording decisions while making them would have made it easier to understand why we chose a solution.
- We have strong automated test coverage, but not a full automated user journey or sufficient realistic offline and device verification. We would start that work earlier.
- The initial shared subgroups and centralised refinement led to knowledge silos and unclear responsibilities. Giving the groups more autonomy and making cross-team dependencies explicit worked better. See Chapter 3 and the sprint retrospectives.
- We should have considered the confidentiality of seed data before it was ever committed. Keeping files out of the current repository is not the same as removing them from Git history.
  
