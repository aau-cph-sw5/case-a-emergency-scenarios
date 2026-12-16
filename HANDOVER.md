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
| MET-A-018/033 – Alarm notifications | The FCM infrastructure and Android alarm channels are in place, but the alarms still need to work reliably on the steward phones, including when locked, backgrounded and silent. Offline phones cannot receive a new push immediately; Do Not Disturb may suppress the alert. | High. Our first priority. **[CONFIRM: exact failure, affected device/build, reproduction and device configuration.]** |
| Manning zones (suggested PBI 1) | Stewards have a line group, but cannot select a working zone for their shift to filter available assignments. Redirection and requests for assistance outside the zone are not implemented. | High. The current workflow can offer stations too far away or irrelevant to the steward. |
| Operator view (suggested PBI 5) | The existing dashboard works, but does not adapt to the operator's needs during an active scenario. The operator asked for more room for staffing, simultaneous chats, a minimisable map and less scrolling. Potentially a customisable feed. | Medium/high. The proposed redesign has not been tested with additional operators. |
| MET-A-024 – Analyst integration | [Issue #23](https://github.com/aau-cph-sw5/case-a-emergency-scenarios/issues/23) is closed, but [`src/web/AnalystDashboard.tsx`](src/web/AnalystDashboard.tsx) on the inspected `dev` still says “Incident timeline coming soon”. [#570](https://github.com/aau-cph-sw5/case-a-emergency-scenarios/pull/570) (timeline) and [#571](https://github.com/aau-cph-sw5/case-a-emergency-scenarios/pull/571) (CSV) merged into `364-2-read-incident-events` on 10 December; #538 merged into `dev`. #562/#564 closed without merging. | High for analysts. **[CONFIRM: final integration PR/commit and verify timeline, filtering, empty state and CSV; correct PBI status if not delivered.]** |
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
| MET-A-021 – Response checklist | Metro had no operator checklist and did not ask us to create safety-critical procedures. The issue was later reframed as a task/information list. DID, passenger information and station-task display exist; a tracked operator checklist does not. **[CONFIRM: where the revised ACs were covered.]** |
| MET-A-026 – Permission matrix | Not needed as a separate PBI according to the report. Roles and server-side checks exist, but a complete permission matrix with tests for every entry was not delivered/verified. [#25](https://github.com/aau-cph-sw5/case-a-emergency-scenarios/issues/25) is closed as not planned. |
| MET-A-034 – Incident staffing analysis ([#561](https://github.com/aau-cph-sw5/case-a-emergency-scenarios/issues/561)) | Historical staffing analysis against scenario requirements was closed as not planned, separate from the event timeline. **[CONFIRM: reason for dropping it.]** |
| Automatic overlapping scenarios | Sprint 3: Metro can coordinate unrelated concurrent incidents manually. |
| GPS tracking, approved checkout and individual task reporting | Metro's Sprint 2/4 feedback: trust stewards to report presence and manage their own work. The operator needs coverage, not physical tracking or approval of every action. ADRs 0015/0025. |

## Still blocked on Metro Service

Some of these questions were partly answered during reviews. We record what was agreed and what we still need clarified.

| Item | The question | What we assumed | Where the assumption is |
|---|---|---|---|
| Manning zones (suggested PBI 1) | How are zones defined and changed mid-shift? Are out-of-zone assignments available? How should redirection release reservations? Which steward identifiers may operators see? | Current model: line group and self-assignment. A future manning zone represents an assigned working area, not verified physical location. Individual redirection needs agreement. | [`docs/usability-evaluation/suggested-pbis.md`](docs/usability-evaluation/suggested-pbis.md), proposal 1; ADRs 0015/0019/0025; staffing and position-report code. |
| Operator view (suggested PBI 5) | Which information must remain visible? What screen sizes, number of chats, layout options and task progress are needed? | Current dashboard; larger redesign is a proposal based on one operator's feedback. | [`docs/usability-evaluation/operator/operator-feedback.md`](docs/usability-evaluation/operator/operator-feedback.md), OP-01–10/16; proposal 5 in `suggested-pbis.md`; [`src/web/operator/`](src/web/operator/). |
| MET-A-020/019 | Can Metro provide/review and expert-label representative Danish incident descriptions? | Invented catalogue and self-labelled examples; no claim of operational accuracy. | [`scripts/evaluation/scenario-suggestion-evaluation.ts`](scripts/evaluation/scenario-suggestion-evaluation.ts), ADR 0014 (confidence), #20. |
| MET-A-019 | How do operators identify scenarios in each group? Should incident type be encoded? | Danish BM25 mainly matches station names/codes and track. Manual selection is always available. | [`src/api/services/scenario-suggestion/`](src/api/services/scenario-suggestion/) (especially `to-document.ts` and `danish-tokenize.ts`); Sprint 5 review. |
| MET-A-005 – Cached plan | When is a cached plan too old, and should it ever be hidden? Metro accepted that radio supplements it but gave no final threshold. | Warn after 60 minutes; retain the last copy while available. No fixed maximum age. | `STALE_AFTER_MS` in [`src/mobile/offline/scenario-snapshot.ts`](src/mobile/offline/scenario-snapshot.ts); ADR 0011, #251. |
| MET-A-006/023 – Late reports | August answer: “retained, ideally”. Is historical retention required, and how should analysts see late reports? | Reject for ended activations (E1003) without appending to the incident log. | ADR 0013; [`src/api/controllers/position-report-controller.ts`](src/api/controllers/position-report-controller.ts), [`src/mobile/positions/offline/`](src/mobile/positions/offline/). |
| MET-A-001/002 – Staffing windows | What are the exact M3/M4 staffing-window rules? Sprint 2 confirmed they exist but are currently less strict. | Use the same model for both line groups; exact rules/data are not confirmed. | [`docs/reference/domain-model.md`](docs/reference/domain-model.md); StaffingWindow schema, Sprint 2 review. |
| MET-A-001/030 – Scenario revisions | What constitutes a new version, who approves amendments/rollback, and can previous reference data be corrected? | Admin edits create new versions, activations pin a version, and rollback selects a previous version. Reseeding is an exception. | ADR 0020; [`src/api/services/scenario-edit-service.ts`](src/api/services/scenario-edit-service.ts), [`scripts/seeding/seed-scenarios.ts`](scripts/seeding/seed-scenarios.ts). |
| MET-A-025/023/024 – Identity | Will Metro use shared CCR accounts, individual operator accounts or SOTI-managed steward identity? How should the log attribute actions? | Internal accounts, JWT and one line group per user. A shared account cannot identify the person behind an action. | ADRs 0009/0019/0025; [`src/api/services/auth-service.ts`](src/api/services/auth-service.ts), [`docs/reference/incident-log.md`](docs/reference/incident-log.md). |
| MET-A-030/031/032 – Cross-line access | When should stewards see another line group's disruptions/announcements without permission to act on them? | Strict line-group isolation, as agreed in Sprint 3. Broader read access was requested during the usability test. | ADR 0019; [`src/shared/auth/line-groups.ts`](src/shared/auth/line-groups.ts), API queries and Socket.IO rooms. |
| MET-A-034 – Staffing history | Which historical staffing metrics does Metro need, and must the original requirements/windows be reconstructable? | No retrospective coverage analysis implemented; the incident log/version are a starting point. | #561, ADR 0020, [`docs/reference/incident-log.md`](docs/reference/incident-log.md). |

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
| Local and hosted environments | The phones must be able to reach the development computer. University Wi-Fi and changed IPs caused issues. Expo Go does not test native push; Render/Supabase free-tier limitations may affect hosted access. Hosted production is not Metro's live system. | [README](README.md), [Expo guide](docs/instructions/Developing-with-expo-guide.md), ADRs 0001/0002. **[CONFIRM: service ownership/access and approved Firebase/device configuration.]** |
| Tests | The full automated user journey is missing. Build on the existing test suites and characterise the current behaviour before changing it. | [Tests](tests/), [E2E README](tests/e2e/README.md). **[CONFIRM: other known flaky tests, defects or workarounds.]** |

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
  
