# ADR 0017. Define the API Contract First in JSON Schema and OpenAPI

**Status.** Accepted
**Date.** 2026-09-23
**Deciders.** Not recorded. The first contract and the stub server were added by Simon Nielsen, Noah Woods and Andreas Foverskov, group 7 (Git history).
**Related backlog items.** MET-A-003

## Context

Three groups build one product. Group 7 built the first server, and the web
dashboard and the steward app are built by people from several groups. In
the first sprint the server did not exist yet, but the clients had to start
anyway, and every group needed the same answer to the question "what does a
scenario look like over the API".

Without a shared, written definition, each group would have read the data
shapes off whatever code existed at the time, and a change on the server would
only have been noticed when a client broke.

## Decision

We define every request and response that crosses the API as a JSON Schema in
`contracts/v1/*.schema.json`, and every endpoint in `contracts/v1/openapi.yaml`,
before or together with the code that implements it.

- `npm run generate:types` turns the schemas into TypeScript types in
  `shared/types/v1/`, which the server and both clients import. The generated
  files are never edited by hand.
- The server validates request bodies against the same schemas
  (`validateBody`), and `npm run validate` checks every fixture in
  `fixtures/v1` against its schema.
- `info.version` follows semantic versioning. Every change bumps it and adds a
  heading to `contracts/CHANGELOG.md` that says whether it is breaking.
- When `info.version` changes on the default branch, a GitHub Actions workflow
  posts the change and its changelog notes to Discord.
- A stub server (`npm run stub`, and `npm run stub:prism` with Prism) answers
  from the contract and the fixtures, so a client can be built before the
  endpoint exists.

## Consequences

What becomes easier. A client group can build against an endpoint as soon as
its schema is merged. A breaking change is visible in the version number and
announced in Discord, so the other groups do not find it by accident. The types
in the clients cannot drift from the server's, because both are generated from
the same file.

What becomes harder. Every API change takes more steps: schema, OpenAPI,
version bump, changelog entry, regenerated types and `npm run validate`. Small
changes feel slow. The contract went from 1.0.0 on 2026-09-23 to 9.4.0 on
2026-12-06, with 47 changelog entries and nine major versions, so the clients
have had to follow many breaking changes.

What this commits us to. The contract is the source of truth for the shape of
the data. Changing to another way of describing the API, or to generated
clients, would mean rewriting the schemas and every import of
`shared/types/v1/`.

## Alternatives considered

Not recorded at the time. These are the options a successor would weigh.

**Code first, with types shared from the server.** The server's own TypeScript
types would be the definition. The clients would still get types, but there
would be nothing to build against before the server code existed, no place to
describe a change in words, and no version number that tells a client a change
is breaking.

**Documentation only, such as a page in the wiki.** Cheaper to write, but
nothing checks it against the code or the fixtures, so it would drift as soon
as the server changed.

**GraphQL.** One schema with generated types, but it would have required a new
server stack and client libraries that nobody on the product knew, in the first
sprint.

## Notes

Recorded retrospectively on 2026-12-14. The rule for changing a contract is in
`AGENTS.md` under "Changing a contract". The changelog is
`contracts/CHANGELOG.md`. The stub server is described in `contracts/readme.md`.
