# Web client

_src/web/_ · Web · React and Vite

The browser app for the control room. Operators activate scenarios, follow the staffing of each station and write to the stewards. Administrators manage scenarios and users, and read the administration log.

> **New here?** Start with [App.tsx](App.tsx), which picks the dashboard from the user's role, then open
> [OperatorDashboard.tsx](operator/OperatorDashboard.tsx).
> Read the [frontend data guide](../../docs/instructions/frontend-data.md) before you load data in a component.

## What lives here

- [operator/](operator/) The operator dashboard, its layout and the active-scenario banner
- [scenarios/](scenarios/) Finding, previewing, activating and standing down a scenario, including suggestions from a description
- [station-coverage/](station-coverage/) Required and present stewards per station, and the status bar
- [chat/](chat/) Station chats and announcements to all stewards
- [map/](map/) The metro map for the operator, and the line map used when building a scenario
- [admin/](admin/) The administrator dashboard, user accounts and the administration log
- [scenario-builder/](scenario-builder/) Creating and editing scenarios, and their version history
- [data/](data/) Loads the data several features share, and holds the socket connection
- [auth/](auth/) Stores the session in the browser
- [ui/](ui/) Controls and styles used by more than one feature
- [public/](public/) Fonts and the login background
- [shims/](shims/) An empty stand-in for a module that only exists on Android
- [AnalystDashboard.tsx](AnalystDashboard.tsx) The analyst page, which is only a placeholder so far

## How it fits together

`App.tsx` restores the session and shows the dashboard for the user's role. For operators it wraps the dashboard in `LiveDataProvider`, which loads the scenarios and activations from the [API](../api/) once, and loads them again when the server says they changed. Components read that data with `useLiveData()`.

The login screen, the map drawing, the theme and the staffing rules come from [src/shared/](../shared/). Components written in React Native run in the browser through `react-native-web`, set up in [vite.config.ts](vite.config.ts).

**Used by** Operators · Administrators · Analysts

## Running it

```bash
npm run dev:web
```

This starts the API and the web client together. The web client opens at `http://localhost:5173` and forwards `/api` to the server.

## Good to know

- Read shared operator data through the hooks in `data/`. Don't fetch it again in a component. See [ADR 0010](../../docs/adr/0010-shared-client-data-layer.md).
- Keep a feature's components, hooks, styles and requests in its own folder. Move something to `ui/` when a second feature needs it.
- Colours come from [Theme.tsx](../shared/Theme.tsx). In CSS, use the `--operator-*` variables. See the [design guidelines](../../docs/instructions/designGuidelines.md).
- Stewards can't use the web client. They have their own app in [src/mobile/](../mobile/).
