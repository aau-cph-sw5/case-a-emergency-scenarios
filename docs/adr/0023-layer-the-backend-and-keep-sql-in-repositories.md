# ADR 0023. Layer the Express Backend and Keep SQL in Repositories with Flyway Migrations

**Status.** Accepted
**Date.** 2026-10-07
**Deciders.** Not recorded. The TypeScript server and the Flyway migrations were set up by Noah Woods, group 7, and the stub's endpoints were moved into it by Elias Hildebrandt, group 7 (Git history).
**Related backlog items.** Not recorded.

## Context

Until early October the only server was the stub (ADR 0017), which answered
from fixture files. The product needed a real API with a database (ADR 0001),
written in a way that developers from three groups could work on without
stepping on each other.

The clients were already written in TypeScript, so a TypeScript server let
the same developers work on both sides. The database
schema would change every sprint, on several branches at once, and had to reach
staging and production the same way it reached a developer's machine.

## Decision

The API is an Express server in TypeScript, organised in four layers that only
call the layer below them, with SQL only in the bottom layer and every schema
change in a versioned Flyway migration.

- `routes/` matches the URL and runs the middleware, `controllers/` read the
  request and choose the response, `services/` hold the logic and own the
  transactions, and `repositories/` hold the SQL.
- Routes are protected with `requireAuth` and `requireRole`.
- The application talks to PostgreSQL through the `postgres` package, with SQL
  written by hand in the repositories. There is no ORM.
- Every schema change is a Flyway migration in `src/db/migrations/`, numbered
  with three digits (`V020__…`). An applied migration is never edited. CI
  checks the version numbers, and a workflow applies the migrations to staging
  and production.

## Consequences

What becomes easier. A developer knows where a piece of code belongs, and a
reviewer can check that a controller contains no SQL. The SQL is plain and
visible, so a query can be read and tuned without learning an ORM. The schema
on every environment is the result of the same numbered migrations.

What becomes harder. Every feature touches four layers, which is a lot of files
for a small endpoint. Without an ORM, mapping rows to objects is written by
hand in each repository. Two branches that both add a migration with the next
number collide, and one of them has to be renumbered before merging. The
seed scripts and integration tests use the `pg` package, while the application
uses `postgres`, so the project depends on two PostgreSQL clients.

What this commits us to. Migrations cannot be rewritten once applied, so a
mistake in one stays in the history and is fixed by a new migration. Moving to
an ORM would mean rewriting every repository.

## Alternatives considered

Not recorded at the time. These are the options a successor would weigh.

**An ORM such as Prisma or TypeORM.** Generated queries and types, and
migrations generated from a model. It would have been one more tool to learn in
the first sprint, and its migrations would have replaced Flyway, which the
hosted setup was built around.

**Fewer layers, with SQL in the controllers.** Faster to write a small
endpoint, but transactions, validation and HTTP would mix in one place, and
with three groups in the same code, the boundaries would have been decided
differently in every file.

**Supabase's own migrations and client.** Possible while the database was on
Supabase (ADR 0001), but it would have tied the schema and the queries to one
provider.

## Notes

Recorded retrospectively on 2026-12-14. The layers are described in
`src/BACKEND-README.md`, and the code rules in `AGENTS.md` under "Backend
layers" and "Migrations".
