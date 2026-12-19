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

### Endpoints the stub serves:

The stub only serves the endpoints below. The full API is in
[v1/openapi.yaml](v1/openapi.yaml), which is the source of truth.

GET /api/v1/scenario-state

GET /api/v1/scenarios

GET /api/v1/scenarios/{scenarioId}

GET /api/v1/metro-lines/{lineId}

POST /api/v1/position-reports

POST /api/v1/auth/login

GET /api/v1/me

POST /api/v1/scenarios/{scenarioId}/activate

## Real-time events

The server also pushes Socket.IO events (ADR 0008). They are not in
`openapi.yaml`. Their names and payload types are in
[src/shared/socket/events.ts](../src/shared/socket/events.ts), and changes to
them get a changelog heading like any other contract change.

| Event                    | Payload                            | Sent when                                                                |
| ------------------------ | ---------------------------------- | ------------------------------------------------------------------------ |
| `welcome`                | a text                             | a client connects                                                        |
| `scenario-activated`     | the scenario, `sentAt`, `sequence` | a scenario is activated, and when a steward connects while one is active |
| `activations-changed`    | none                               | an activation changes; operators refetch `GET /api/v1/activations`       |
| `scenarios-changed`      | none                               | the scenario list changes; operators refetch it                          |
| `scenario-stood-down`    | none                               | a scenario is stood down; stewards refetch `GET /api/v1/scenario-state`  |
| `station-message`        | the message, its thread, `sentAt`  | a message is sent in a station thread                                    |
| `station-threads-closed` | `activationId`, `sentAt`           | an activation is stood down or replaced                                  |
| `announcement`           | the announcement, `sentAt`         | an operator sends an announcement                                        |

Clients send nothing over the socket. Their changes go over HTTP.
