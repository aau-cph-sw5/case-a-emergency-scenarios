# ADR 0024. Keep the Server, Both Clients and the Shared Code in One Repository

**Status.** Accepted
**Date.** 2026-10-07
**Deciders.** Not recorded. The web and mobile workspaces were set up by Elias Hildebrandt, group 7 (Git history).
**Related backlog items.** Not recorded.

## Context

The product has a server, a web dashboard for operators and a mobile app for
stewards, built by three groups. The contract (ADR 0017), the error codes
(ADR 0018), the line groups (ADR 0019) and the map (ADR 0021) are used by more
than one of them.

The product started as one GitHub repository in the course organisation.
When the clients were set up, the groups had to decide whether to give each
app its own repository or to keep everything together.

## Decision

We keep the server, the web client, the mobile app and the code they share in
one repository, as npm workspaces.

- The root `package.json` declares the workspaces `web` and `mobile`. The server
  lives in `src/` at the root.
- Code used by more than one app lives in `shared/`: the generated contract
  types, the error codes, the theme, the socket and authentication helpers, and
  the shared components.
- One `package-lock.json` pins the dependencies of all three apps. Lint, type
  checks and tests run for the whole repository with `npm run check` and
  `npm test`.

## Consequences

What becomes easier. A change to the contract, the server and both clients can
land in one pull request, so the apps are never out of step on `dev`. Shared
code is imported by path, without publishing a package. One CI setup, one
coverage policy (ADR 0007) and one review rule (ADR 0006) cover everything.

What becomes harder. Every developer installs every app's dependencies,
including Expo and React Native for someone who only works on the server.
Dependency versions have to work for all apps at once, for example the React
version that both Expo and the web client accept. CI runs the tests of all apps
on every pull request, even one that only changes the server.

What this commits us to. The apps are versioned and released together.
Splitting them later would mean publishing `shared/` as a package and choosing
how the contract types reach each repository.

## Alternatives considered

Not recorded at the time. These are the options a successor would weigh.

**One repository per app.** Each group could own its repository and its CI,
but every shared change would need coordinated pull requests in several
repositories, and the shared code would have to be published and versioned.

**A monorepo tool such as Nx or Turborepo.** Faster builds by running only what
changed, but one more tool to learn, for a product small enough that the full
test suite runs on every pull request.

## Notes

Recorded retrospectively on 2026-12-14. The folders and what belongs in them
are described in `README.md` and `CONTRIBUTING.md`.
