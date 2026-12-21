# Automated tests

_tests/_ · Testing · Unit, integration and browser-level checks

The repository's automated test suites. Tests are grouped by runner and feature so a small logic change can be checked without starting the whole system.

> **New here?** Start with [unit tests](unit/README.md) for logic with no database or server,
> [integration tests](integration/README.md) for API and database seams,
> or [Jest tests](jest/) for rendered web and mobile components.
> Then read [the test command guide](../COMMANDS.md#tests) and
> [ADR 0007](../docs/adr/0007-test-coverage-policy.md) for the coverage policy.

## What lives here

- [unit/](unit/) Node test runner checks for isolated TypeScript logic
- [integration/](integration/) Database and HTTP contract checks against disposable PostgreSQL
- [jest/](jest/) React web and React Native component and rendering checks
- [e2e/](e2e/) Reserved for whole-user-journey tests, not set up yet
- [helpers/](helpers/) Shared setup used by test runners

## How it fits together

Unit tests run without a server or database. Integration tests start and migrate a disposable `metro_test` database on port 5433. Jest presets render web or mobile code and use the `.web.test.tsx` or `.web.test.ts` naming convention where required.

**Used by** [Source applications](../src/) · [GitHub Actions tests workflow](../.github/workflows/tests.yml)

## Good to know

- Run `npm test` for the complete unit, integration and Jest suite.
- Integration tests never use the development database from `.env`.
- Keep fixtures invented and synthetic; never add Metro Service seed data.
- Changed application files need the 80% combined line coverage policy described in [ADR 0007](../docs/adr/0007-test-coverage-policy.md).
