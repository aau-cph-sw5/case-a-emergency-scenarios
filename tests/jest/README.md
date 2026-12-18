# Jest tests

_tests/jest/_ · Testing · Web and mobile

Tests for the screens, components and hooks of both clients. They render them without a browser, a phone, a database or a running server.

> **New here?** Start with [OfflineBanner.test.tsx](offline/OfflineBanner.test.tsx) for a small mobile test,
> or [userAdmin.web.test.tsx](admin/userAdmin.web.test.tsx) for a web one.
> Then read [jest.config.cjs](../../jest.config.cjs), which sets up the two ways tests run.

## What lives here

**Both clients**

- [app/](app/) Opening the app, the session and the dashboard as a whole
- [auth/](auth/) Login, session handling and the signed-in socket
- [chat/](chat/) Station chat and announcements
- [map/](map/) The map drawing, the operator's map and the steward's map
- [network/](network/) Loading the metro network, and the copy on the phone

**Web client**

- [admin/](admin/) User accounts and the administration log
- [scenario-builder/](scenario-builder/) Creating and editing scenarios
- [scenarios/](scenarios/) Finding, previewing and suggesting scenarios
- [station-coverage/](station-coverage/) Staffing per station and the status bar

**Steward app**

- [steward/](steward/) The steward's screen and its notices
- [positions/](positions/) Reporting a status
- [offline/](offline/) The saved scenario and the offline banner
- [push/](push/) Registering for push notifications
- [ui/](ui/) Shared controls and animations

## How it fits together

The file name decides how a test runs. Files ending in `.web.test.tsx` or `.web.test.ts` run as web code and render with `react-dom`. All other tests run as React Native and render with `@testing-library/react-native`. [setup.ts](setup.ts) prepares the React Native tests, for example by replacing the sound player.

Test data comes from [fixtures/](../../fixtures/) and [tests/helpers/](../helpers/).

**Used by** [Tests workflow](../../.github/workflows/tests.yml) · [Coverage check](../../docs/reference/automation.md#test-coverage)

## Running it

```bash
npm run test:jest
```

To run one folder or file, add its path:

```bash
npm run test:jest -- tests/jest/chat
```

## Good to know

- Put a test in the folder for its feature. Jest finds it by its name, with no change to the configuration.
- Use the `.web.test.tsx` ending when a test needs the browser's DOM. Web components written in React Native can be tested without it.
- Test logic that doesn't render anything in [tests/unit/](../unit/README.md), which starts faster.
- Changed application files need 80% combined line coverage. See [ADR 0007](../../docs/adr/0007-test-coverage-policy.md).
