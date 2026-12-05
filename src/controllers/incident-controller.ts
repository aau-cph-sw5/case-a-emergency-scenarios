import type { Request, Response } from "express";
import { ERROR_CODES, errorBody } from "../../shared/error-codes.js";
import { listIncidents } from "../repositories/activation-repository.js";
import { getIncidentTimeline } from "../services/incident-log-service.js";
import { parseIncidentListQuery } from "../validation/incident-list-query.js";

// Analysts review incidents afterwards (MET-A-024). An incident is one row of
// incident_activations. Analysts see both line groups.

export async function getIncidents(request: Request, response: Response) {
  const query = parseIncidentListQuery(request.query);
  if (!query.ok) {
    response
      .status(400)
      .json(errorBody(ERROR_CODES.INVALID_REQUEST, query.message));
    return;
  }
  response.json(await listIncidents(query.filter));
}

// The timeline of one incident, ordered by sequence.
export async function getIncidentEvents(
  request: Request<{ activationId: string }>,
  response: Response,
) {
  const { activationId } = request.params;
  if (!/^[1-9]\d*$/.test(activationId)) {
    response
      .status(400)
      .json(
        errorBody(
          ERROR_CODES.INVALID_REQUEST,
          "activationId must be a positive integer",
        ),
      );
    return;
  }
  const events = await getIncidentTimeline(Number(activationId));
  if (!events) {
    response
      .status(404)
      .json(
        errorBody(
          ERROR_CODES.NOT_FOUND,
          `No activation with id '${activationId}' exists`,
        ),
      );
    return;
  }
  response.json(events);
}
