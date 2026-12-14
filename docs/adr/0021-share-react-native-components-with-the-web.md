# ADR 0021. Share React Native Components with the Web Client through react-native-web

**Status.** Accepted
**Date.** 2026-10-14
**Deciders.** Not recorded. The first shared component, the login screen, was moved into `shared/` by Anas, group 9, and the metro map followed from Andreas Foverskov, group 7 (Git history).
**Related backlog items.** MET-A-025, MET-A-011

## Context

The operators use a web dashboard on an ordinary computer in the control room,
and the stewards use an Android app built with Expo (ADR 0003). Some screens
and components are needed in both: the login screen, and the metro map, which
both operators and stewards look at. The map is the most expensive component in
the product to build, with stations, track segments, crossovers and operating
patterns drawn in SVG.

Different groups worked on the web dashboard and on the steward app. Building
each shared component twice, once in HTML and CSS and once in React Native,
would have doubled the work and let the two versions look and behave
differently.

## Decision

We write components that both clients need once, in React Native, in
`shared/`, and the web client renders them through `react-native-web`.

- The web client is built with Vite. `web/vite.config.ts` aliases
  `react-native` to `react-native-web`, and stubs the Android-only module that
  `react-native-svg` loads.
- `shared/` holds the shared components, for example `LoginScreen.tsx`,
  `MapRenderer.tsx` and the station components in `shared/components/`, and the
  theme in `shared/Theme.tsx`.
- Screens that only one client has stay in that client, in `web/src/` or
  `mobile/src/`.

## Consequences

What becomes easier. The map and the login screen exist once, so a fix reaches
both clients, and the two look the same. The colours, spacing and type in
`shared/Theme.tsx` are used by both.

What becomes harder. The web client is limited to what React Native's
components can express, and a web developer has to write `View` and `Text`
instead of HTML. Libraries that only exist for the DOM, or only for React
Native, cannot be used in shared components. The Vite configuration has to know
about React Native internals, such as the SVG sound module, which can break when
`react-native-svg` is updated.

What this commits us to. The web client depends on `react-native-web` and on
React Native's component model. Moving the web client to plain DOM components
would mean rewriting every shared component for the web.

## Alternatives considered

Not recorded at the time. These are the options a successor would weigh.

**Separate components for web and mobile.** Each client uses its own platform
freely, but the map would have been built twice by different groups, and the two
versions would drift.

**Expo for web.** Expo can build the same app for the web, which would give one
codebase for both clients, but the operator dashboard and the steward app are
different applications with different screens, so most of the code would still
be separate.

**Share only logic, not components.** Keeps each client's UI native to its
platform, but the map, the component that was hardest to build, is UI.

## Notes

Recorded retrospectively on 2026-12-14. The configuration is in
`web/vite.config.ts`. The rule for theming is in `AGENTS.md` under "Theming".
