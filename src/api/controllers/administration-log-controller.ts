import type { Request, Response } from "express";
import { isAdministrationLogAction } from "../../shared/administration-logs.js";
import { ERROR_CODES, errorBody } from "../../shared/error-codes.js";
import { listAdministrationLogs } from "../services/administration-log-service.js";

function positiveInteger(value: unknown, maximum: number): number | undefined {
  if (typeof value !== "string" || !/^[1-9]\d*$/.test(value)) return;
  const number = Number(value);
  if (number <= maximum) return number;
}

function isCalendarDate(value: unknown): value is string {
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
    value.startsWith("0000")
  ) {
    return false;
  }
  const date = new Date(`${value}T00:00:00Z`);
  return (
    !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
}

export async function getAdministrationLogs(
  request: Request,
  response: Response,
) {
  const { beforeId, limit, action, date } = request.query;
  const cursor =
    beforeId === undefined ? null : positiveInteger(beforeId, 2147483647);
  const pageSize = limit === undefined ? 100 : positiveInteger(limit, 100);
  if (cursor === undefined || pageSize === undefined) {
    response
      .status(400)
      .json(
        errorBody(
          ERROR_CODES.INVALID_REQUEST,
          "Use a positive beforeId and a limit between 1 and 100.",
        ),
      );
    return;
  }
  if (
    (action !== undefined && !isAdministrationLogAction(action)) ||
    (date !== undefined && !isCalendarDate(date))
  ) {
    response
      .status(400)
      .json(
        errorBody(
          ERROR_CODES.INVALID_REQUEST,
          "Use a recognised action and a calendar date in YYYY-MM-DD format.",
        ),
      );
    return;
  }
  response.set("Cache-Control", "no-store");
  response.json(
    await listAdministrationLogs({
      beforeId: cursor,
      limit: pageSize,
      action,
      date,
    }),
  );
}
