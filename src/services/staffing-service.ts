import { getDatabase } from "../db/client.js";
import {
  findActivation,
  lockActivationLifecycle,
  STAFFING_CHANGED,
  type StoredActivation,
} from "../repositories/activation-repository.js";
import type { AuthUser } from "./auth-service.js";
import { appendEvent } from "./incident-log-service.js";

// Lets a test replace the event write with one that fails.
type WriteEvent = typeof appendEvent;

export type StaffingChangeResult =
  | { kind: "changed"; activation: StoredActivation }
  | { kind: "unchanged"; activation: StoredActivation }
  | { kind: "not-found" }
  | { kind: "stood-down" }
  | { kind: "station-not-in-scenario" };

// Sets how many stewards a station requires in an active activation (#541).
// The number is kept as a STAFFING_CHANGED event, which the activation reads
// back as its staffing, so the change and its log entry are one write.
// Stewards already holding a place are never removed: lowering the number
// only stops new reservations (the limit of #540), and the stewards above it
// are extra.
//
// The lifecycle lock keeps a stand-down from closing the activation halfway,
// and the station's lock is the one a reservation takes, so a reservation
// decided at the same time sees either the old number or the new one, never a
// mix. Both are taken in the order the other paths take them.
export function changeStaffingAndLog(
  user: AuthUser,
  activationId: number,
  station: string,
  required: number,
  writeEvent: WriteEvent = appendEvent,
): Promise<StaffingChangeResult> {
  return getDatabase().begin(async (tx): Promise<StaffingChangeResult> => {
    await lockActivationLifecycle(tx);
    await tx`SELECT pg_advisory_xact_lock(hashtext(${`station:${activationId}:${station}`}))`;
    const activation = await findActivation(activationId, tx);
    // Another line group's activation is treated as unknown.
    if (!activation || activation.lineGroup !== user.lineGroup)
      return { kind: "not-found" };
    if (activation.status === "CLOSED") return { kind: "stood-down" };
    const current = activation.staffing.find((s) => s.station === station);
    if (!current) return { kind: "station-not-in-scenario" };
    if (current.required === required) return { kind: "unchanged", activation };

    await writeEvent(tx, user, {
      type: STAFFING_CHANGED,
      schemaVersion: 1,
      subject: { type: "activation", id: String(activationId) },
      activationId: String(activationId),
      payload: { stationId: station, previous: current.required, required },
    });
    const changed = await findActivation(activationId, tx);
    if (!changed)
      throw new Error(`Activation ${activationId} could not be read`);
    return { kind: "changed", activation: changed };
  });
}
