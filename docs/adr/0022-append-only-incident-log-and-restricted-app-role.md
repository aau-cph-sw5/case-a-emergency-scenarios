# ADR 0022. Make the Incident Log Append-Only and Connect the Application with a Restricted Role

**Status.** Accepted
**Date.** 2026-10-23
**Deciders.** Not recorded. The incident log was added by klykke, and the trigger and the application role by OskarWM0710 (Git history).
**Related backlog items.** MET-A-023

## Context

MET-A-023 asks for an incident log: every state-changing action recorded with
what happened, who did it, what it was about and when, so an incident can be
analysed afterwards. A log that can be edited afterwards cannot be trusted for
that analysis.

Until this decision the application connected to the database as the same user
that ran the migrations and owned the tables. Any bug or careless query in the
application could therefore update or delete rows in any table, the log
included, and could also drop a trigger meant to protect it.

## Decision

The incident log only grows, and the database enforces it. The application
connects as a role that cannot get around that.

- The log is the table `incident_events` (V005). All code writes to it through
  one function, `appendEvent` in `src/services/incident-log-service.ts`.
- A trigger (V007) rejects `UPDATE`, `DELETE` and `TRUNCATE` on
  `incident_events` for every user, with the message "incident_events is
  append-only". A mistaken event is corrected by writing a new event.
- Two database users connect. The owner (`FLYWAY_USER` on the hosted
  environments, `metro` locally) runs Flyway and the seed scripts. The
  application connects as `metro_app` (V008), which owns no tables and has only
  the privileges it needs: `SELECT` and `INSERT` on `incident_events` and
  `position_reports`, and `SELECT` on scenario reference data.
- New tables give `metro_app` `SELECT`, `INSERT`, `UPDATE` and `DELETE` by
  default. A table that should give less revokes the rest in its own migration
  and is listed in `tests/integration/app-role-privileges.test.ts`.

## Consequences

What becomes easier. The log can be trusted not to have been changed by the
application, whatever bug it has. A compromised application connection cannot
drop tables or triggers. The privileges are tested, so a migration that widens
them by mistake fails CI.

What becomes harder. Every environment needs two database users, and
`metro_app` gets its password outside Flyway, because a password cannot be
committed: `docker/db-init/` does it locally, and `COMMANDS.md` describes it for
staging and production. A feature that needs a new privilege, such as creating
scenarios, needs its own migration to grant it (V023, V024, V028). The trigger
does not protect against the owner or a superuser, who can still disable it.

What this commits us to. Events are never corrected in place. A wrong event
stays in the log next to its correction, and every reader of the log has to
handle that.

## Alternatives considered

Not recorded at the time. These are the options a successor would weigh.

**Append-only by convention in the application.** No trigger and one database
user. Cheaper to set up, but a single wrong query or a script run against the
database could change the log without anyone noticing.

**Revoke privileges without a trigger.** Stops the application, but not a
migration, a seed script or a developer connected as the owner.

**An external, tamper-evident log service.** Protects against the owner too,
but it would add a paid or self-hosted service to a project running on free
tiers.

## Notes

Recorded retrospectively on 2026-12-14. The full description, including what
the trigger does not protect against, is in `docs/reference/incident-log.md`.
