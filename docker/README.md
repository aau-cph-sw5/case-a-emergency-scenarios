# Docker database support

_docker/_ · Infrastructure · Local PostgreSQL initialization

Initialization files used by Docker Compose to create the local development and integration-test PostgreSQL databases.

> **New here?** Start with [compose.yaml](../compose.yaml), which declares the database,
> Flyway and test-database services.
> Then read [the database guide](../src/api/db/README.md) for migrations and reset behavior.

## What lives here

- [db-init/](db-init/) SQL mounted into PostgreSQL's first-start initialization directory

## How it fits together

Docker Compose starts `db` on port 5432 and `db-test` on port 5433. The files in `db-init/` run when a PostgreSQL data volume is initialized, creating application roles or other local database prerequisites before Flyway applies migrations.

**Used by** [compose.yaml](../compose.yaml) · [Database migrations](../src/api/db/) · [Integration tests](../tests/integration/)

## Good to know

- Database initialization SQL runs only when PostgreSQL initializes a new data volume.
- Run `npm run db:reset` to recreate the development database after changing initialization or migration state.
- Do not put credentials or Metro seed data here. Secrets belong in the local `.env`.
