import type { Request, Response } from "express";
import type { Server } from "socket.io";
import { roleRoom } from "../realtime/socket-server.js";
import {
  ERROR_CODES,
  errorBody,
  type ErrorCode,
} from "../../shared/error-codes.js";
import {
  findActivation,
  findActiveActivation,
} from "../repositories/activation-repository.js";
import type { AuthUser } from "../services/auth-service.js";
import {
  checkPositionReportReplay,
  recordPositionReport,
} from "../services/position-report-service.js";
import { syncStationRoom } from "../realtime/station-messages.js";

// The response carries the code's fixed message; the details go to the log.
function refuse(
  response: Response,
  status: number,
  code: ErrorCode,
  details: string,
) {
  console.log(`Position report refused (${code}):`, details);
  response.status(status).json(errorBody(code));
}

/* Refuse emit to the operators if request was not sent by a steward and if the station
Reported in the postionreport is not part of the active scenario */
export async function postPositionReport(request: Request, response: Response) {
  const { userId, role, lineGroup } = response.locals.user as AuthUser;
  const { station, activationId } = request.body;

  if (role !== "STEWARD") {
    return refuse(
      response,
      403,
      ERROR_CODES.ROLE_NOT_PERMITTED,
      `role ${role}`,
    );
  }
  const clientTime = new Date(request.body.reportedAt);
  const replay = await checkPositionReportReplay(
    response.locals.user,
    request.body,
    clientTime,
  );

  if (replay === "repeat") {
    return response.status(202).json({ accepted: true });
  }

  if (replay === "conflict") {
    return refuse(
      response,
      409,
      ERROR_CODES.CONFLICT,
      "Client report ID reused for a different action",
    );
  }
  // Another line group's activation is treated as unknown.
  const found = await findActivation(activationId);
  const activation = found?.lineGroup === lineGroup ? found : undefined;
  if (activation?.status !== "ACTIVE") {
    if (
      activation === undefined &&
      (await findActiveActivation(lineGroup)) === undefined
    ) {
      return refuse(response, 409, ERROR_CODES.NO_ACTIVE_SCENARIO, station);
    }
    return refuse(
      response,
      409,
      ERROR_CODES.SCENARIO_STOOD_DOWN,
      `activation ${activationId}`,
    );
  }
  if (!activation.deployments.some((item) => item.fulfills === station)) {
    return refuse(response, 409, ERROR_CODES.STATION_NOT_IN_SCENARIO, station);
  }

  // Accepted: take staff from the token and the time from the server's clock, so
  // a phone with a wrong clock cannot reorder reports. Store the report and its
  // event first, so the operators are never told about a report that was lost.
  const now = new Date().toISOString();
  const report = { ...request.body, staff: userId, reportedAt: now };
  const result = await recordPositionReport(
    response.locals.user,
    report,
    clientTime,
    activation.startedAt,
  );
  if (result.kind === "conflict") {
    return refuse(
      response,
      409,
      ERROR_CODES.CONFLICT,
      "Client report ID reused for a different action",
    );
  }
  if (result.kind === "invalid") {
    return refuse(
      response,
      409,
      ERROR_CODES.INVALID_STATUS_TRANSITION,
      `${report.taskDone === true ? "task done" : (report.event ?? "EN_ROUTE")} at ${station}, latest report at ${result.latestStation}`,
    );
  }
  if (result.kind === "full") {
    return refuse(
      response,
      409,
      ERROR_CODES.STATION_FULLY_STAFFED,
      `EN_ROUTE at ${station}, which already has the stewards it requires`,
    );
  }
  // A repeat changes nothing, so the operators are not told again.
  if (result.kind === "repeat") {
    return response.status(202).json({ accepted: true });
  }
  const io = request.app.locals.io as Server | undefined;
  if (io) await syncStationRoom(io, userId, activation.lineGroup);

  io?.to(roleRoom("OPERATOR", activation.lineGroup)).emit("position-report", {
    ...report,
    sentAt: now,
  });
  // The deployments changed, so the control room of the same linegroup loads the activations again,
  // and the stewards' phones the active scenario, so their coverage and map
  io?.to(roleRoom("OPERATOR", activation.lineGroup)).emit(
    "activations-changed",
  );
  io?.to(roleRoom("STEWARD", activation.lineGroup)).emit("activations-changed");
  response.status(202).json({ accepted: true });
}
