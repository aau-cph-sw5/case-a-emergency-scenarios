## Stub API

### Contract version notifications

When `info.version` in `contracts/v1/openapi.yaml` changes on the default
branch, GitHub Actions sends a message to Discord with the old and new versions,
the matching version's notes from `contracts/CHANGELOG.md`, and a link to the
changes. Keep the changelog updated with a heading such as `## 7.3.0 - 2026-11-09`.
Long notes are shortened to fit Discord; if no matching notes exist, the message
says so. Add a `DISCORD_CONTRACT_WEBHOOK` GitHub Actions secret containing the
Discord webhook URL for the desired channel. This is separate from the review
notification webhook.
The workflow does not notify for changes on feature, staging, or production
branches unless one of them is the default branch.

### Install dependencies:

```bash
npm ci
```

Use `npm ci` to install the exact dependency versions recorded in
`package-lock.json`.

### Start the fixture-backed stub API:

```bash
npm run stub
```

The stub also has an OpenAPI mock:

```bash
npm run stub:prism
```

### The stub runs at:

http://localhost:4010

### Validate fixtures against the schemas:

```bash
npm run validate
```

Checks the fixture set defined in `scripts/contracts/validate-fixtures.js`
against its schemas in `contracts/v1` and exits with an error if one does not
match.

The stub also validates while running: a GET whose fixture does not match its schema returns 500 with the errors, and a POST with an invalid body returns 400.

### Generate TypeScript types:

```bash
npm run generate:types
```

This generates one module for each JSON schema under
`src/shared/types/v1/`. A shared API type must be changed in
`contracts/v1/*.schema.json` and generated instead of hand-edited.

### Change a contract:

1. Edit the relevant JSON schema or `contracts/v1/openapi.yaml`.
2. Update `info.version` in `openapi.yaml`.
3. Add the matching change notes to `contracts/CHANGELOG.md`.
4. Run `npm run generate:types`.
5. Run `npm run validate`.

### Endpoints:

GET /api/v1/scenario-state

GET /api/v1/scenarios

GET /api/v1/scenarios/{scenarioId}

GET /api/v1/metro-lines/{lineId}

POST /api/v1/position-reports

POST /api/v1/auth/login

GET /api/v1/me

POST /api/v1/scenarios/{scenarioId}/activate
