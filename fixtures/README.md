# Fixtures

_fixtures/_ · Test data · Contract, tests and stub server

Invented example data that follows the API contract. It lets you test, demo and develop without Metro Service's confidential data.

> **New here?** Start with [DEMO-001.json](v1/scenarios/DEMO-001.json), a complete scenario,
> then compare it with its schema, [scenario.schema.json](../contracts/v1/scenario.schema.json).
> Read [handling Metro material](https://github.com/aau-cph-sw5/semester-docs/blob/main/docs/10-data-handling.md) before you add data.

## What lives here

Everything is in [v1/](v1/), which matches version 1 of the contract.

- [scenarios/](v1/scenarios/) The demo scenarios, one file each
- [scenarios.json](v1/scenarios.json) The same scenarios as the scenario list returns them
- [scenario-state.json](v1/scenario-state.json) An active scenario with its deployments
- [metro-lines/](v1/metro-lines/) Two short lines, M1 and M2, with invented stations
- [demo-stations.json](v1/demo-stations.json) The stations the demo scenarios use
- [position-report.json](v1/position-report.json) A steward's position report
- [test-accounts.json](v1/test-accounts.json) Accounts for the stub server

## How it fits together

`npm run validate` checks the scenarios, lines, scenario state and position report against their schemas in [contracts/v1/](../contracts/v1/). The stub server uses the scenarios, lines and test accounts, and `npm run seed:demo` loads the demo scenarios and stations into the local database.

**Used by** [Tests](../tests/) · [Stub server](../stub-server/) · [Seed loader](../scripts/seeding/README.md) · [API](../src/api/) · [Web client](../src/web/)

## Good to know

- Everything here is invented. Never add anything from Metro Service. See [ADR 0026](../docs/adr/0026-keep-metro-seed-data-outside-the-repository.md).
- Run `npm run validate` after you change a fixture or a schema.
- Many tests read `DEMO-001.json` and `scenario-state.json`, so run `npm test` after you change them.
- The files in `metro-lines/` are not only for tests. The API returns them from `GET /api/v1/metro-lines/{lineId}`, and the web client uses them to order stations.
- Don't edit `test-accounts.json` by hand. `npm run seed:accounts` writes it. The accounts in the local database come from `npm run seed:users` instead.
