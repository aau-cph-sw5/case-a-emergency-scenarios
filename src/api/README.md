# API server

_src/api/_ · API · Express, Socket.IO and PostgreSQL

The server behind both clients. It checks who the user is, validates each request against the contract, reads and writes the database, and pushes live updates to the control room and the stewards.

> **New here?** Start with [app.ts](app.ts), which lists every router, and follow one request down through the layers.
> Then read the [backend guide](BACKEND-README.md) for how each layer works and
> [ADR 0023](../../docs/adr/0023-layer-the-backend-and-keep-sql-in-repositories.md) for why it is layered.

## What lives here

- [server.ts](server.ts) Starts the HTTP server and Socket.IO on one port, and serves the built web client
- [routes/](routes/) The URL and method of each endpoint, and the middleware that runs before it
- [middleware/](middleware/) Checks on the token, the role and the request body
- [controllers/](controllers/) Read the request, call the layer below, and pick the status code and response
- [services/](services/) The rules: sessions, activation, staffing, chat, push notifications and the incident log
- [services/scenario-suggestion/](services/scenario-suggestion/) Ranks scenarios against an operator's incident description, and decides whether the match is good enough to show
- [repositories/](repositories/) The SQL, grouped by what it reads and writes
- [realtime/](realtime/) Socket.IO sign-in, rooms and the chat events sent to them
- [db/](db/) The database connection, Flyway configuration and migrations. See the [database guide](db/README.md)
- [validation/](validation/) Checks data against the JSON schemas in `contracts/v1/`
- [types/](types/) Type declarations for packages that ship without them

## How it fits together

A request goes through `routes/`, `middleware/`, `controllers/`, `services/` and `repositories/`, in that order. Simple reads may skip the service. When a change is saved, the controller can send it on to connected clients through Socket.IO. Each socket joins rooms for its user, session, role and line group, so an update only reaches the people it concerns.

The request and response shapes come from [contracts/v1/](../../contracts/v1/). Error codes, roles and socket event names come from [src/shared/](../shared/), so the server and the clients use the same ones.

**Used by** [Web client](../web/) · [Steward app](../mobile/)

## Running it

```bash
npm run dev
```

The API runs at `http://localhost:3000`. It needs the local database and an `.env` file, which `npm run setup` creates. See [COMMANDS.md](../../COMMANDS.md) for the other commands.

## Good to know

- Change the contract before the endpoint. See [ADR 0017](../../docs/adr/0017-define-the-api-contract-first.md).
- A new router does nothing until it is added in [app.ts](app.ts).
- Put `requireAuth` first on every protected route, then `requireRole`, then `validateBody`.
- Services own the transactions. Pass the transaction on to the repositories, so a change and its log entry are saved together.
- Write to the incident log only through [incident-log-service.ts](services/incident-log-service.ts). See the [incident log reference](../../docs/reference/incident-log.md).
- Operators, stewards and analysts only see scenarios, activations and chat from their own line group, so check it in every new endpoint. See [ADR 0019](../../docs/adr/0019-separate-data-and-access-by-line-group.md).
- Build error responses with `errorBody()` and `ERROR_CODES`. See [ADR 0018](../../docs/adr/0018-report-errors-with-shared-error-codes.md).
- Never edit a migration that has been applied. Add a new one.
