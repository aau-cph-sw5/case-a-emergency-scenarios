import type { Request, Response } from "express";
import type { Server } from "socket.io";
import { ERROR_CODES, errorBody } from "../../shared/error-codes.js";
import type { StaffingChangeRequest } from "../../shared/types/v1/staffing-change-request.js";
import { roleRoom } from "../realtime/socket-server.js";
import type { AuthUser } from "../services/auth-service.js";
import { changeStaffingAndLog } from "../services/staffing-service.js";

// The operator's plus and minus buttons for a station (#541). The route lets
// only operators in, and the body is checked against the contract before this.
export async function putStaffing(
  request: Request<{ activationId: string; station: string }>,
  response: Response,
) {
  const user = response.locals.user as AuthUser;
  const { activationId, station } = request.params;
  const { required } = request.body as StaffingChangeRequest;

  const id = /^[1-9]\d*$/.test(activationId)
    ? Number(activationId)
    : Number.NaN;
  const result = Number.isSafeInteger(id)
    ? await changeStaffingAndLog(user, id, station, required)
    : ({ kind: "not-found" } as const);

  if (result.kind === "not-found") {
    response.status(404).json(errorBody(ERROR_CODES.NOT_FOUND));
    return;
  }
  if (result.kind === "stood-down") {
    response.status(409).json(errorBody(ERROR_CODES.SCENARIO_STOOD_DOWN));
    return;
  }
  if (result.kind === "station-not-in-scenario") {
    response.status(409).json(errorBody(ERROR_CODES.STATION_NOT_IN_SCENARIO));
    return;
  }
  if (result.kind === "changed") {
    // Both apps load the activation again, so the operator's rows and the
    // stewards' station list show the new number without a reload.
    const io = request.app.locals.io as Server | undefined;
    const { lineGroup } = result.activation;
    io?.to(roleRoom("OPERATOR", lineGroup)).emit("activations-changed");
    io?.to(roleRoom("STEWARD", lineGroup)).emit("activations-changed");
  }
  response.json(result.activation);
}
