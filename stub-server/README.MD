# stub-server

_stub-server_ · deprecatedish*

This folder is used to simulate server behaviour for tests, but people had a tendency to missunderstand its use. It should probably be deprecated.

> **Lost?** GOTO "src\api\BACKEND-README.md".

## What lives here

- `server.js` starts the fixture-backed mock API on port 4010 and defines its HTTP routes.
- `auth.js` provides local-only login and bearer-token middleware for the mock API.
- `contract-validator.js` loads the JSON schemas and validates fixture and request data.

## How it fits together

The server starts with `npm run stub` and reads invented fixture data from
[`fixtures/v1/`](../fixtures/v1/). It uses `auth.js` for local test accounts and
JWT authentication, and `contract-validator.js` checks responses and request
bodies against the contracts in [`contracts/v1/`](../contracts/v1/).
`npm run validate` uses the same validator to check all fixture files outside the
running server. This is a separate mock API from the real database-backed API
in [`src/api/`](../src/api/).

**Used by** [`npm run stub`](../package.json) ·
[`npm run validate`](../scripts/contracts/validate-fixtures.js) ·
activation integration tests · frontend and contract work

## Good to know

- The mock API listens on `http://localhost:4010`; the real API listens on port 3000.
- Test accounts live in `fixtures/v1/test-accounts.json`; this server does not create PostgreSQL users or modify the database.
- Scenario activations are kept in memory and reset when the server restarts.
- The root [`AGENTS.md`](../AGENTS.md) applies: fixtures must contain invented data, never Metro Service seed data.