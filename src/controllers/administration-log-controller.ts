import type { Request, Response } from "express";
import { ERROR_CODES, errorBody } from "../../shared/error-codes.js";
import { listAdministrationLogs } from "../services/administration-log-service.js";

function positiveInteger(value: unknown, maximum: number): number | undefined {
  if (typeof value !== "string" || !/^[1-9]\d*$/.test(value)) return;
  const number = Number(value);
  if (number <= maximum) return number;
}

export async function getAdministrationLogs(
  request: Request,
  response: Response,
) {
  const { beforeId, limit } = request.query;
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
  response.set("Cache-Control", "no-store");
  response.json(await listAdministrationLogs(cursor, pageSize));
}
