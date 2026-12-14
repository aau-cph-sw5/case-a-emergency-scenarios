# ADR 0019. Separate Data and Access by Line Group

**Status.** Accepted
**Date.** 2026-11-02
**Deciders.** Not recorded. Line groups were introduced by Noah Woods, group 7, and added to user accounts by Elias Hildebrandt, group 7 (Git history). The separation itself was Metro's answer at the sprint 3 review.
**Related backlog items.** Not recorded.

## Context

Copenhagen Metro is run as two line groups, M1/M2 and M3/M4, with separate
scenarios. At the sprint 3 review on 2026-10-26,
Carsten from Metro Service answered that scenarios should be organised
separately for M1/M2 and M3/M4, and that the map should show the line groups
separately. He also said the system does not need to handle several unrelated
active scenarios automatically.

Until then the data model had one set of scenarios and no notion of which
operators and stewards belong together. A scenario activated for M1/M2 would
have reached the stewards of M3/M4 too.

## Decision

Every scenario, activation and user belongs to exactly one line group,
`M1_M2` or `M3_M4`, and a user only sees and acts on data from their own line
group.

- `scenarios.line_group` (V009) and `users.line_group` (V014) are `NOT NULL`
  and checked against the two values. `shared/auth/line-groups.ts` holds the
  list, the labels and the lines in each group.
- A unique index allows one active activation per line group
  (`one_active_incident_per_group`, V010).
- An activation in another line group is treated as unknown: the API answers
  404 `E0004`, or `E1001` and `E1003` for position reports, as if it did not
  exist.
- Socket.IO rooms are per role and line group (`OPERATOR:M1_M2`,
  `STEWARD:M3_M4` and so on), so events never cross line groups (ADR 0008).
- Announcements belong to a line group and not to an activation.

## Consequences

What becomes easier. Each control room works as if it had its own system,
which matches how Metro works. A mistake in one line group cannot reach the
stewards of the other. Authorization has one rule to check on every request:
same line group.

What becomes harder. A user can only be in one line group. A steward or
operator who works for both must have two accounts. Every new table, endpoint
and socket event has to carry and check the line group, and a forgotten check
leaks data across line groups. An incident that affects both line groups has to
be handled as two activations.

What this commits us to. The line group is part of the primary keys and
foreign keys of scenarios and activations. Adding a third line group needs a
migration of the check constraints and a change to `LINE_GROUPS`. Removing the
separation would need changes to the schema, the authorization and the socket
rooms.

## Alternatives considered

Not recorded at the time. These are the options a successor would weigh.

**Line group as a filter in the clients only.** Cheaper, but every client would
receive the other line group's data, and the server could not stop a steward
from reporting to the wrong activation.

**One deployment per line group.** Complete separation, but two databases, two
sets of hosting and two sets of accounts to run, for a project with free
hosting tiers (ADR 0002).

**Several line groups per user.** More flexible for staff who work across both,
but Metro did not ask for it, and every query would need to handle a set of line
groups instead of one.

## Notes

Recorded retrospectively on 2026-12-14. The Metro answers are in
`docs/records/sprints/sprint-3/sprint-3-review.md` under "Decisions taken in this
meeting".
