# ADR 0016. Sound Scenario Alarms Through Silent Mode on Their Own Channels

**Status.** Proposed
**Date.** 2026-12-01
**Deciders.** [?]
**Related backlog items.** MET-A-033 (#506), MET-A-018, MET-A-027 (#26)

## Context

In the usability test for MET-A-027, stewards said that their work phones are
often on silent, because the ticket scanner beeps on every scan, and that they
must not miss a scenario start.

Since ADR 0014 every scenario push arrives on the Android notification channel
`scenarios`, the setting that decides how a kind of notification sounds. It
uses the default notification sound, like station chat, so silent mode mutes
it. Silent mode does not mute the alarm stream, which is why an alarm clock
still rings, and a channel can play on that stream.

Android fixes a channel's sound when the app first creates the channel. A new
sound needs a new channel id.

## Decision

We will play scenario alarms on two new channels that use the alarm stream,
and play a check-in or check-out sound in the app only after the server has
accepted the report.

**Channels.** The app creates `scenario-start` and `scenario-end`, each with
audio usage `ALARM`, its own sound and its own vibration pattern, and deletes
`scenarios`. The server picks the channel from whether the scenario started or
ended. Station chat keeps the default sound.

**Sounds.** The files live in `src/mobile/assets/sounds/`. Their names use
underscores, because Android accepts only lowercase letters, digits and
underscores in a notification sound's name.

**Confirmations.** The app plays `check_in.m4a` or `check_out.mp3` through
`expo-audio`. Check-in and check-out are never queued offline, so a refused or
unsent report plays nothing.

**Do Not Disturb.** We do not bypass it, because that needs a permission the
steward grants by hand. [?] Whether SOTI, Metro's device management, can grant
it.

## Consequences

What becomes easier:

- A steward hears a scenario start on a silent phone, and tells a start, an end
  and a chat message apart without looking.

What becomes harder:

- The app rings on purpose on a phone set to silent. [?] Metro has to agree.
- A steward can still silence the alarm with the alarm volume or the channel's
  settings.
- Samsung's "Deep sleeping apps" can stop pushes, so SOTI has to keep the app
  out of it. [?] Source.
- `expo-audio` is a new dependency, and new sound files need a new development
  build.

What this commits us to:

- Changing an alarm sound later means a new channel id.

## Alternatives considered

**Keep the default notification sound.** Silent mode mutes it.

**A full-screen alarm, like a clock app.** Android 14 limits it to calling and
alarm clock apps [?], and it would take over the screen of a steward who is
helping a passenger.

**A background service that repeats the alarm.** ADR 0014 rejected a service
that keeps the app running, for its battery use and native code.

**Ask the stewards to turn silent mode off.** The scanner then beeps on every
ticket.

## Notes

- Before this record is accepted, the silent-mode result on a Samsung A5x has
  to be recorded here (MET-A-033, acceptance criterion 8).
- S3 asked for a repeat alarm every 5 minutes during a scenario. It is not
  part of MET-A-033.
