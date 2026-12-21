# Steward app

_src/mobile/_ · Mobile · Expo and React Native

The app stewards carry on their phones. It shows the active scenario and the steward's own station, lets the steward report their status and chat with the control room, and keeps working when the connection drops.

> **New here?** Start with [App.tsx](App.tsx), which handles login and the session, then open
> [StewardView.tsx](steward/StewardView.tsx), the screen everything else is shown in.
> Read the [Expo guide](../../docs/instructions/Developing-with-expo-guide.md) to get the app onto a phone or an emulator.

## What lives here

- [steward/](steward/) The steward's screen: the scenario overview, the station lists and the notices on top of them
- [positions/](positions/) The status card where a steward reports being on the way, arrived or checked out
- [positions/offline/](positions/offline/) The queue of status reports waiting to be sent
- [chat/](chat/) The station chat and the announcements from the control room
- [chat/offline/](chat/offline/) The queue of chat messages, and what the steward has already read
- [map/](map/) The scenario map, its full-screen view and its legend
- [network/](network/) Loads the metro network and keeps a copy for the map
- [offline/](offline/) The saved copy of the active scenario, the offline banner, and the queue code that reports and messages share
- [push/](push/) Registers the phone for push notifications
- [auth/](auth/) Stores the session on the phone and confirms it again when the connection returns
- [ui/](ui/) Controls and animations used by more than one feature
- [assets/](assets/) Icons, the Metro logo and sounds
- [app.json](app.json), [app.config.ts](app.config.ts) Expo settings, and the values read from `.env`

## How it fits together

The app fetches the active scenario from the [API](../api/) and saves a copy on the phone. Socket.IO events tell it when to fetch again. Without a connection, the steward sees the saved copy with a banner on top. Offline, a steward can report being on the way and write chat messages. These wait in a queue and are sent in order when the connection returns, and the server decides whether each one is accepted. Arriving and checking out need a connection.

The login screen, the map drawing, the theme and the socket connection come from [src/shared/](../shared/).

**Used by** Stewards

## Running it

Start the API and the app in two terminals:

```bash
npm run dev
npm run mobile
```

Set `API_URL` in the root `.env` to choose which server the app talks to, then restart Expo.

## Good to know

- Push notifications don't work in Expo Go. They need a development build, described in the [Expo guide](../../docs/instructions/Developing-with-expo-guide.md).
- The server decides every conflict. Don't change a queued report to make it fit. See [ADR 0013](../../docs/adr/0013-resolve-conflicts-for-queued-position-reports.md).
- The scenario on screen always comes from a fetch or the saved copy, never from the socket event itself. See [ADR 0011](../../docs/adr/0011-offline-copy-of-the-active-scenario.md).
- Signing out clears the saved scenario, the network and the queued chat messages. Clear anything new you store in [App.tsx](App.tsx) too.
- The app never asks for the phone's location. See [ADR 0025](../../docs/adr/0025-do-not-track-steward-location.md).
- Some files must not import React Native, so the unit tests can load them. A comment at the top says so.
