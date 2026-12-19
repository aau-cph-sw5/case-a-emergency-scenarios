# Documentation

_docs/_ · Documentation · Guides, reference, decisions and records

The written knowledge behind the project: how to work in it, how the harder parts behave, why they were built that way, and what each sprint and test led to.

> **New here?** Start with the [root README](../README.md) to get the system running, then read the
> [domain model](reference/domain-model.md) for the words the project uses.
> Read [CONTRIBUTING.md](../CONTRIBUTING.md) before you open a pull request.

## What lives here

- [instructions/](instructions/) How to do something, such as running the mobile app, loading data in a component or drawing a diagram
- [reference/](reference/) How parts of the system work today
- [adr/](adr/) Architecture decisions, one file each, with the reason behind them. See the [decision list](#decisions)
- [templates/](templates/) Templates for records, decisions, models and folder READMEs. See the [template guide](templates/README.md)
- [records/sprints/](records/sprints/) Planning, reviews and retrospectives for each sprint
- [usability-evaluation/](usability-evaluation/) The usability test with Metro Service employees, and what came out of it. See its [overview](usability-evaluation/README.md)
- [scenario-state/](scenario-state/) The station and emergency shaft codes the seed loader checks against

## Where to find it

**Working on the project**

- [Issue workflow](instructions/issue-workflow.md) How the boards and issues are used, in Danish
- [Expo guide](instructions/Developing-with-expo-guide.md) Running the steward app on a phone or an emulator, and testing push notifications
- [Frontend data](instructions/frontend-data.md) Reading shared data in the web client
- [Design guidelines](instructions/designGuidelines.md) Colours and what they mean
- [Automation](reference/automation.md) What GitHub Actions checks, including test coverage

**Understanding the system**

- [Domain model](reference/domain-model.md) The scenario concepts and how they relate
- [Incident log](reference/incident-log.md) What is recorded during an incident, and how
- [Scenario suggestion](reference/scenario-suggestion.md) Search and ranking, with [tokenization](reference/scenario-suggestion-tokenization.md) and the [confidence threshold](reference/scenario-suggestion-confidence.md)
- [Backend guide](../src/api/BACKEND-README.md) · [Database guide](../src/api/db/README.md) · [Seed loader guide](../scripts/seeding/README.md)

**Drawing models**

- [Diagram conventions](instructions/diagrams.md) Rules for every diagram
- [Entity and domain model rules](instructions/entity-domain-model-guide.md)
- [Integration Evolving Model rules](instructions/integration-evolving-guide.md)

**Looking back**

- [Sprint 1](records/sprints/sprint-1/) · [Sprint 2](records/sprints/sprint-2/) · [Sprint 3](records/sprints/sprint-3/) · [Sprint 4](records/sprints/sprint-4/) · [Sprint 5](records/sprints/sprint-5/) · [Sprint 6](records/sprints/sprint-6/)

## Decisions

Start with these if you want to know why the system looks the way it does. The rest are in [adr/](adr/).

- [ADR 0008](adr/0008-socket-io-for-real-time-updates.md) Socket.IO for live updates
- [ADR 0011](adr/0011-offline-copy-of-the-active-scenario.md) An offline copy of the active scenario on the phone
- [ADR 0017](adr/0017-define-the-api-contract-first.md) The API contract comes first
- [ADR 0019](adr/0019-separate-data-and-access-by-line-group.md) Data and access are separated by line group
- [ADR 0020](adr/0020-version-scenarios-and-pin-activations.md) Scenarios have versions, and an activation keeps the one it started with
- [ADR 0022](adr/0022-append-only-incident-log-and-restricted-app-role.md) The incident log can only be added to
- [ADR 0023](adr/0023-layer-the-backend-and-keep-sql-in-repositories.md) The backend is layered
- [ADR 0024](adr/0024-keep-all-apps-in-one-workspace-repository.md) All applications share one repository

## Good to know

- Put how-to guides in `instructions/`, and descriptions of how something works in `reference/`.
- When a decision changes, write a new ADR. ADR numbers are never reused or changed. See the [ADR guide](adr/README.md).
- Copy a template before you fill it in. Never fill in the original.
- Scripts and code read the files in `scenario-state/`, so don't move or rename them.
- Never commit Metro scenario data here. See [ADR 0026](adr/0026-keep-metro-seed-data-outside-the-repository.md).
