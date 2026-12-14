import { Router } from "express";
import {
  createScenarioHandler,
  deleteScenarioHandler,
  restoreScenarioHandler,
  updateScenarioHandler,
  listScenarioVersionsHandler,
  getScenarioVersionHandler,
  selectScenarioVersionHandler,
} from "../controllers/create-scenario-controller.js";
import {
  activate,
  getActivations,
  getActivationEvents,
  getCurrentScenarioState,
  getScenario,
  getScenarios,
  getDeletedScenarios,
  standDown,
} from "../controllers/scenario-controller.js";

import { putStaffing } from "../controllers/staffing-controller.js";
import { requireAuth } from "../middleware/require-auth.js";
import { requireRole } from "../middleware/require-role.js";
import {
  validateBody,
  validateOptionalBody,
} from "../middleware/validate-body.js";

export const scenarioRouter = Router();

scenarioRouter.get("/api/v1/scenarios", requireAuth, getScenarios);
scenarioRouter.get(
  "/api/v1/deleted-scenarios",
  requireAuth,
  requireRole("ADMIN"),
  getDeletedScenarios,
);
scenarioRouter.post(
  "/api/v1/scenarios/:scenarioId/restore",
  requireAuth,
  requireRole("ADMIN"),
  restoreScenarioHandler,
);
scenarioRouter.post(
  "/api/v1/scenarios",
  requireAuth,
  requireRole("ADMIN"),
  validateBody("create-scenario-request.schema.json"),
  createScenarioHandler,
);
scenarioRouter.get("/api/v1/scenarios/:scenarioId", requireAuth, getScenario);
scenarioRouter.get(
  "/api/v1/scenarios/:scenarioId/versions",
  requireAuth,
  requireRole("ADMIN"),
  listScenarioVersionsHandler,
);
scenarioRouter.get(
  "/api/v1/scenarios/:scenarioId/versions/:versionId",
  requireAuth,
  requireRole("ADMIN"),
  getScenarioVersionHandler,
);
scenarioRouter.post(
  "/api/v1/scenarios/:scenarioId/versions/:versionId/select",
  requireAuth,
  requireRole("ADMIN"),
  validateBody("select-scenario-version-request.schema.json"),
  selectScenarioVersionHandler,
);
scenarioRouter.delete(
  "/api/v1/scenarios/:scenarioId",
  requireAuth,
  requireRole("ADMIN"),
  deleteScenarioHandler,
);
scenarioRouter.post(
  "/api/v1/scenarios/:scenarioId/versions",
  requireAuth,
  requireRole("ADMIN"),
  validateBody("update-scenario-request.schema.json"),
  updateScenarioHandler,
);
scenarioRouter.get(
  "/api/v1/scenario-state",
  requireAuth,
  getCurrentScenarioState,
);
scenarioRouter.get("/api/v1/activations", requireAuth, getActivations);
scenarioRouter.post(
  "/api/v1/scenarios/:scenarioId/activate",
  requireAuth,
  validateOptionalBody("activate-request.schema.json"),
  activate,
);
scenarioRouter.post(
  "/api/v1/activations/:activationId/stand-down",
  requireAuth,
  standDown,
);
scenarioRouter.put(
  "/api/v1/activations/:activationId/staffing/:station",
  requireAuth,
  requireRole("OPERATOR"),
  validateBody("staffing-change-request.schema.json"),
  putStaffing,
);
scenarioRouter.get(
  "/api/v1/activations/:activationId/events",
  requireAuth,
  requireRole("ANALYST"),
  getActivationEvents,
);
