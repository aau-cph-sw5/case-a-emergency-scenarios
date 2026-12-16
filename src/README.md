# Source applications

_src/_ · Shared source · API, web and mobile

The application source for the system: the database-backed API, the browser-based control-room client, the Expo mobile client, and code shared between them.

> **New here?** Start with [API server](api/README.md) if you change a route or database operation,
> [web client](web/README.md) if you change the operator interface,
> or [mobile app](mobile/README.md) if you change the steward interface.
> Then read [backend guide](api/BACKEND-README.md) for request layering and
> [ADR 0024](../docs/adr/0024-keep-all-apps-in-one-workspace-repository.md) for why this repository is a monorepo.

## What lives here

- [api/](api/) Express and Socket.IO server, HTTP routes, services and repositories
- [web/](web/) React and Vite control-room, administration and analyst interfaces
- [mobile/](mobile/) Expo and React Native steward interface
- [shared/](shared/) Types, rules and UI components used by more than one application

## How it fits together

The web and mobile clients call the API and receive real-time updates over Socket.IO. The API owns database operations and implements the shared contract and rules. Code that two or more applications need belongs in `shared/`; application-only code stays in the owning client or server folder.

**Used by** [Tests](../tests/) · [Root npm commands](../package.json) · [Docker](../docker/)

## Good to know

- Follow the API route → controller → service → repository structure described in [API server](api/BACKEND-README.md).
- React UI uses `.tsx`; API and shared code without UI uses `.ts`.
- Shared contract types come from `contracts/v1/`; regenerate [src/shared/types/v1/](shared/types/v1/) with `npm run generate:types`.
- The applications import shared code from [shared/](shared/), but shared code must not import from `api/`, `web/` or `mobile/`.
