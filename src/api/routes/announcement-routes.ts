import { Router } from "express";
import {
  getAnnouncements,
  postAnnouncement,
} from "../controllers/announcement-controller.js";
import { requireAuth } from "../middleware/require-auth.js";
import { requireRole } from "../middleware/require-role.js";
import { validateBody } from "../middleware/validate-body.js";

export const announcementRouter = Router();

announcementRouter.get("/api/v1/announcements", requireAuth, getAnnouncements);
announcementRouter.post(
  "/api/v1/announcements",
  requireAuth,
  requireRole("OPERATOR"),
  validateBody("announcement-request.schema.json"),
  postAnnouncement,
);
