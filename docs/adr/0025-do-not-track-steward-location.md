# ADR 0025. Do Not Track Steward Location, and Identify Stewards Only by Account

**Status.** Accepted
**Date.** 2026-11-09
**Deciders.** Metro Service (Carsten), at the sprint 2 review on 2026-10-12 and the sprint 4 review on 2026-11-09. Recorded by the product team.
**Related backlog items.** Not recorded. The sprint 4 review led to changes in MET-A-013 and MET-A-015.

## Context

Stewards carry individually assigned phones during an activation, so the app
could read their position and the server could show where each steward is.
The control room needs to know whether each station has the stewards it
requires.

Metro Service answered the question twice. At the sprint 2 review: identifying
individual stewards is not required, Metro generally avoids identifying
stewards by name for safety reasons, and although tracking is technically
possible, geotracking should not be used. At the sprint 4 review: stewards do
not need geolocation verification when checking in, because Metro trusts
stewards to report their own presence, and the operator does not need to know
which individual steward is at each station, only whether the station is
staffed.

## Decision

The system does not collect or store the location of stewards, and it
identifies a steward only by their account.

- A steward reports their own progress (on the way, arrived, task done, checked
  out) as position report events (ADR 0015). A report names a station, not a
  position, and the server does not check it against the phone's location.
- The mobile app does not request location permission or use a location API.
- The scenario state identifies the steward behind a deployment by `staff`, the
  account's user id, and stores no name. Accounts have a username for logging
  in.
- The control room is shown the staffing of each station: how many stewards
  are on the way, have arrived or are done, against the number required.

## Consequences

What becomes easier. The app needs no location permission and drains no
battery on location updates. The database holds no movement data about
employees, which keeps the data the product stores about stewards to accounts
and the reports they chose to send.

What becomes harder. The system cannot detect a steward who reports arriving at
a station they have not reached, or one who forgets to check out. The
staffing picture is only as good as the stewards' own reports.

What this commits us to. The data model has no place for location. Adding
location later would need a new table, a permission in the app, and a new
answer from Metro about storing it.

## Alternatives considered

**Geotracking stewards during an activation.** Would show the control room
where each steward is and catch wrong reports. Rejected by Metro at the sprint 2
review.

**Verifying check-in by geolocation.** Would only read the position when a
steward reports arriving. Rejected by Metro at the sprint 4 review: Metro trusts
the stewards' own reports.

## Notes

Recorded retrospectively on 2026-12-14. The Metro answers are in
`docs/records/sprints/sprint-2/sprint-2-review.md` and
`docs/records/sprints/sprint-4/sprint-4-review.md`, under "Decisions taken in the
meeting". Revisit if Metro changes its position on tracking.
