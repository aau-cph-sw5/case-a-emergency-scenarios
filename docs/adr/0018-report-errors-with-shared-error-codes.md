# ADR 0018. Report Errors with Shared Error Codes in One Module

**Status.** Accepted
**Date.** 2026-10-19
**Deciders.** Not recorded. The shared module was introduced by MKeinicke (Git history, commit 82cd49d3).
**Related backlog items.** MET-A-007

## Context

The semester documentation defines a scheme of error codes shared by all
groups: an E followed by four digits, where E00, E01 and E02 are shared
categories. Case A uses its own range, E10.

Before this decision, the codes were defined twice: in `src/error-codes.ts` for
the server and in `stub-server/error-codes.js` for the stub. The web client
typed codes as strings. A code added in one place could be missing or
misspelled in another, and nothing would catch it.

HTTP status codes were not enough for the clients. The same 409 can mean that a
station is already fully staffed, that the scenario was stood down while the
steward was offline, or that a status change is not allowed, and the steward
app has to react differently to each.

## Decision

We define every error code once, in `shared/error-codes.ts`, and every part of
the system imports it: the server, the stub server, the web client and the
mobile app.

- `ERROR_CODES` gives each code a name, and the type `ErrorCode` allows only the
  defined values.
- The server builds every error response with `errorBody()`, which only accepts
  an `ErrorCode`. The response has the shape of the contract's `Error` schema:
  `{ "error": { "code": "E1001", "message": "..." } }`.
- `message` is an English message for developers. It is never shown to a user.
  The clients choose their own Danish text from the code, and fall back on a
  text for the HTTP status when they do not know the code.
- Socket.IO uses the same codes: a refused connection fails with an error whose
  message is `E0001` or `E0008`.
- A new code is added to `shared/error-codes.ts` and to the semester document in
  the same pull request. A code an endpoint can answer with is listed in
  `contracts/CHANGELOG.md`.

## Consequences

What becomes easier. A misspelled code is a type error. A client can tell
failures with the same status apart and react to each, which the offline queue
for position reports relies on (ADR 0013). The server can reword its messages
without breaking a client. A new code does not break an older client, because
it falls back on the status.

What becomes harder. The codes in the semester document and in the module must
be kept in step by hand. Codes that are too general get reused for different
situations: the server sends `E0007` both when a scenario is already active and
when a username already exists, so a client cannot always tell them apart from
the code alone. `E1002` exists for an already active scenario, but activation
does not send it.

What this commits us to. The codes are part of the contract. Renumbering or
removing a code is a breaking change for every client that reacts to it.

## Alternatives considered

Not recorded at the time. These are the options a successor would weigh.

**HTTP status codes only.** Simpler, but the clients would have to parse the
message text to tell cases apart, and a reworded message would break them.

**Problem Details (RFC 9457).** A standard JSON shape with a `type` URI per
failure. It would give the same distinctions, but the semester had already
agreed on E-codes across all groups, and a second scheme would have made our API
the odd one out.

**Codes defined per app.** Each app would keep its own list, which is how it
started. That is what this decision replaces, because the copies drifted.

## Notes

Recorded retrospectively on 2026-12-14. The full list of codes is in
`shared/error-codes.ts`. The table in `src/BACKEND-README.md` lists only three
codes and should be updated or replaced with a link to the module.
