# ADR 0020. Version Scenarios and Pin Each Activation to a Version

**Status.** Accepted
**Date.** 2026-11-30
**Deciders.** Not recorded. The version tables come from the first relational schema (V001). Version history and selection were added by Noah Woods, group 7 (Git history, commit 2ed1324a).
**Related backlog items.** Not recorded.

## Context

A scenario is the plan for one kind of disruption: the operating patterns, the
stations that must be staffed, and the passenger information. Administrators
change scenarios over time, for example when Metro corrects a staffing number.

An activation runs for as long as the incident lasts. If the scenario changed
under a running activation, stewards already on their way would see a different
plan from the one they were sent out on, and the incident log would no longer
show which plan was in force.

At the sprint 2 review on 2026-10-12, the requirements for versioning, rollback
and what counts as a new version were not answered by Metro, and they were
left to be clarified. The data model already had a `scenario_versions` table
from V001.

## Decision

A scenario has one or more versions, and a pointer to its current version. An
edit is saved as a new version, and an activation stores the version it was
started with.

- `scenario_versions` holds each version. `scenarios.current_version_id`
  points to the version used for new activations.
- `incident_activations.scenario_version_id` stores the version captured when
  the scenario was activated. `GET /api/v1/scenarios/{scenarioId}?activationId=...`
  returns that version, while the scenario without the parameter returns the
  current version.
- Administrators can list, preview and select an existing version as the
  current one. Selecting a version writes an entry to the administration log
  in the same transaction.
- Station requirements, passenger information and operating patterns belong to
  a version, not to the scenario.

## Consequences

What becomes easier. A running activation is not changed by an edit, so the
stewards and the control room keep the same plan until the incident ends. The
incident log can be read against the version that was in force. An
administrator can go back to an earlier version by selecting it.

What becomes harder. Every query for scenario content has to say which
version it wants, and a client that forgets `activationId` gets the current
version instead of the active one. The database keeps every version, so it
grows with each edit. An improvement to a scenario does not reach an incident
that is already running. The operator has to activate the scenario again with
`replaces`, which stands down the running activation and starts a new one on
the current version.

What this commits us to. The content tables reference `scenario_versions`, not
`scenarios`. Moving to editing scenarios in place would mean losing the link
between an activation and the plan it ran.

## Alternatives considered

Not recorded at the time. These are the options a successor would weigh.

**Edit scenarios in place.** Simpler queries and less data, but a running
activation would change under the stewards, and there would be no record of the
plan in force.

**Copy the whole scenario into the activation.** Pins the plan without version
tables, but every activation would duplicate the scenario, and administrators
would have no history to go back to.

## Notes

Recorded retrospectively on 2026-12-14. The open question from Metro is in
`docs/records/sprints/sprint-2/sprint-2-review.md`. The contract changes are in
`contracts/CHANGELOG.md` under 7.0.0 and 8.15.0.
