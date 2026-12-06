import { Router } from "express";
import { getAdministrationLogs } from "../controllers/administration-log-controller.js";
import { requireAuth } from "../middleware/require-auth.js";
import { requireRole } from "../middleware/require-role.js";

export const administrationLogRouter = Router();

administrationLogRouter.get(
  "/api/v1/admin/logs",
  requireAuth,
  requireRole("ADMIN"),
  getAdministrationLogs,
);
