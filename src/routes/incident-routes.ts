import { Router } from "express";
import {
  getIncidentEvents,
  getIncidents,
} from "../controllers/incident-controller.js";
import { requireAuth } from "../middleware/require-auth.js";
import { requireRole } from "../middleware/require-role.js";

export const incidentRouter = Router();

incidentRouter.get(
  "/api/v1/incidents",
  requireAuth,
  requireRole("ANALYST"),
  getIncidents,
);
incidentRouter.get(
  "/api/v1/activations/:activationId/events",
  requireAuth,
  requireRole("ANALYST"),
  getIncidentEvents,
);
