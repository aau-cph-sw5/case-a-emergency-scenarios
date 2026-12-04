// Staffing limits per station (#507), shared by the server, which refuses a
// reservation beyond the required staffing, and the apps, which show it.
import type { ScenarioState } from "../types/v1/scenario-state.js";

type Deployment = ScenarioState["deployments"][number];

// How many stewards the station requires: the server's number from the
// scenario state (contract 8.19.0), or fallback, the scenario's
// minimumStaffing, for a copy saved before the server sent it.
export function requiredStaffing(
  state: Pick<ScenarioState, "staffing">,
  station: string,
  fallback: number,
): number {
  return (
    state.staffing?.find((entry) => entry.station === station)?.required ??
    fallback
  );
}

// The statuses in which a steward holds a place at a station. On the way
// counts, so a station is reserved before anyone arrives. A checked-out
// deployment keeps its staff for the control room, but the place is free.
const HOLDS_PLACE: ReadonlySet<Deployment["status"]> = new Set([
  "PENDING",
  "MANNED",
  "TASK_DONE",
]);

// How many stewards hold a place at the station: on the way, arrived or done.
export function placesHeld(deployments: Deployment[], station: string): number {
  return deployments.filter(
    (d) => d.fulfills === station && d.staff && HOLDS_PLACE.has(d.status),
  ).length;
}

// Whether one more steward may reserve the station. A station whose required
// staffing was lowered below the stewards already there is full, and they
// keep their places.
export function hasFreePlace(
  deployments: Deployment[],
  station: string,
  required: number,
): boolean {
  return placesHeld(deployments, station) < required;
}
