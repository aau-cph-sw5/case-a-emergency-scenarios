# Shared code

_src/shared/_ · Shared · API, web and mobile

Code that more than one application needs: the types and error codes they agree on, the rules they must apply the same way, and the components both clients show.

> **New here?** Start with [Theme.tsx](Theme.tsx) if you work on a client, or [error-codes.ts](error-codes.ts) if you work on the API.
> Then read [ADR 0021](../../docs/adr/0021-share-react-native-components-with-the-web.md) for how the
> web client can use components written in React Native.

## What lives here

- [types/v1/](types/v1/) TypeScript types generated from the contract. Never edit them by hand
- [auth/](auth/) The login screen, session handling, roles and line groups
- [chat/](chat/) Checks that chat messages and announcements are valid
- [http/](http/) Requests to the API, with one timeout and one set of error types
- [map/](map/) Draws the metro map, and turns a scenario into lines on it
- [network/](network/) Finds routes, turnbacks and crossovers in the metro network
- [scenario/](scenario/) How many stewards a station needs and has
- [socket/](socket/) The Socket.IO connection and the events the server sends
- [Theme.tsx](Theme.tsx) Colours, spacing and type
- [error-codes.ts](error-codes.ts) The error codes the API answers with
- [administration-logs.ts](administration-logs.ts), [push-channels.ts](push-channels.ts) Names the API and a client must agree on

## How it fits together

The applications import from here, and nothing here imports from them. The API uses the types, error codes, roles, line groups and the staffing and network rules. The clients use those too, along with the theme, the login screen, the map and the socket connection. The clients and the server apply the same staffing rule, so the apps don't offer a place that the server would refuse.

**Used by** [API](../api/) · [Web client](../web/) · [Steward app](../mobile/)

## Good to know

- Put code here only when more than one application needs it. Otherwise keep it in that application. See [ADR 0024](../../docs/adr/0024-keep-all-apps-in-one-workspace-repository.md).
- Never import from `src/api/`, `src/web/` or `src/mobile/`. The linter checks this.
- To change a type in `types/v1/`, edit its schema in [contracts/v1/](../../contracts/v1/) and run `npm run generate:types`. See [ADR 0017](../../docs/adr/0017-define-the-api-contract-first.md).
- Write shared components in React Native, so they work in both clients.
- Don't import React or React Native in files the API uses.
- Hex colours belong in `palette` in [Theme.tsx](Theme.tsx) and nowhere else.
- Add a new error code here and in the [semester error-code scheme](https://github.com/aau-cph-sw5/semester-docs/blob/main/docs/06-error-codes.md) in the same pull request. See [ADR 0018](../../docs/adr/0018-report-errors-with-shared-error-codes.md).
