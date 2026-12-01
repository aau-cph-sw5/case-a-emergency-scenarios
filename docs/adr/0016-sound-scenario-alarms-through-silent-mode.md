# ADR 0016. Sound Scenario Alarms Through Silent Mode on Their Own Channels

**Status.** Proposed
**Date.** 2026-12-01
**Deciders.** [?]
**Related backlog items.** MET-A-033 (#506), MET-A-018, MET-A-027 (#26)

## Context

In the usability test for MET-A-027, stewards S1 and S3 said that a steward
keeps the phone in a pocket while working. S3 said that the work phones are
often on silent, because the ticket scanner beeps on every scan. S1 said that
they would only trust the app over the radio if a scenario start could not be
missed, and asked for a sound when a check-in or check-out goes through.

Since ADR 0014 the server sends a push for every scenario start and end on the
Android notification channel `scenarios`. A notification channel is the setting
in Android that decides how one kind of notification sounds and vibrates. The
`scenarios` channel uses the phone's default notification sound, the same sound
as the `station-messages` channel. On a phone in silent mode Android mutes that
sound, so a scenario start arrives as a silent notification that looks like a
chat message.

Android plays sound through separate volume streams. Silent mode mutes the
ringer and notification stream, while the alarm stream keeps its own volume,
which is why an alarm clock still rings on a silent phone. A channel can ask to
play on the alarm stream.

Android fixes a channel's sound and vibration the first time the app creates
the channel. The app cannot change them afterwards, only delete the channel and
create one with a new id.

The steward phones are Samsung Galaxy A52 to A55 on Android 14 and 15. Metro
manages them through SOTI, its device management system (ADR 0014). Samsung's
One UI can put an app the steward does not open into "Deep sleeping apps", and
an app in deep sleep can stop receiving push messages. [?] Source for the
Samsung behaviour.

## Decision

We will play scenario alarms on two new notification channels that use the
alarm stream, each with its own sound and vibration pattern, and play the
check-in and check-out sounds inside the app only after the server has accepted
the report.

**Channels.** The app creates `scenario-start` and `scenario-end` with maximum
importance, audio usage `ALARM` and a vibration pattern of their own, and
deletes the old `scenarios` channel. The server sends a start on
`scenario-start` and an end on `scenario-end`. `station-messages` keeps the
default sound, so a chat message never sounds like a scenario.

**Sounds.** The alarm sounds are our own files, `scenario_start.mp3` and
`scenario_end.mp3` in `mobile/assets/sounds/`. The `expo-notifications` plugin
builds them into the app. Android names the built-in sound after the file
and accepts only lowercase letters, digits and underscores in that name, so
every file in the folder uses underscores.

**Confirmations.** The app plays `check_in.m4a` or `check_out.mp3` through
`expo-audio` when the server answers that it accepted the report. A refused report
plays nothing. The app sends a check-in or check-out straight to the server and
never queues it offline, so no confirmation plays for a report the server has
not seen.

**Do Not Disturb.** We do not bypass Do Not Disturb. Bypassing it needs the
"Do Not Disturb access" permission, which the steward grants by hand unless SOTI can
grant it. [?] Question for Metro through the Product Owner.

## Consequences

What becomes easier:

- A steward with the phone in a pocket hears a scenario start on a phone in
  silent mode, and tells a start, an end and a chat message apart without
  looking.
- The server only chooses which channel each push uses.

What becomes harder:

- The app rings on purpose on a phone the steward set to silent. [?] Metro has
  to agree to that.
- The sound follows the alarm volume. A phone with the alarm volume at zero
  stays quiet, and a steward can still turn a channel's sound off in Android's
  settings.
- SOTI has to keep the app out of Samsung's deep sleep, or the push may not
  arrive at all.
- `expo-audio` is a new dependency, and new sound files need a new development
  build of the app.
- The repo is public, so every sound must be our own or carry a licence that
  allows it.

What this commits us to:

- Changing an alarm sound later means a new channel id, because Android keeps
  the old sound on the old channel.

## Alternatives considered

**Keep the default notification sound.** It needs no work, but silent mode
mutes it, which is the problem S3 described.

**A full-screen alarm, like a clock app.** It would be impossible to miss, but
Android 14 limits full-screen notifications to calling and alarm clock apps [?],
and
it would take over the screen of a steward who is helping a passenger.

**A background service that repeats the alarm.** ADR 0014 already rejected a
service that keeps the app running. It costs battery and needs native code,
it shows a permanent notification, and it stops when the app is swiped away.

**Ask the stewards to turn silent mode off.** The scanner then beeps on every
ticket, which is why the phones are on silent in the first place.

## Notes

- Acceptance criterion 8 of MET-A-033 asks for a test of silent mode on the
  real phones. The alarm stream should ring on stock Android, but the result on
  a Samsung A5x has to be recorded here before this record is accepted.
- S3 also asked for a repeat alarm every 5 minutes during a scenario. It is not
  an acceptance criterion of MET-A-033 and is left for a later item.
- The check-in and check-out sounds come from the branch
  `chore/add-ui-sounds` (Luke Veilleux, 2026-11-30), renamed from hyphens to
  underscores.
