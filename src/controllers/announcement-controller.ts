import type { Request, Response } from "express";
import type { Server } from "socket.io";
import { ERROR_CODES, errorBody } from "../../shared/error-codes.js";
import type { AnnouncementRequest } from "../../shared/types/v1/announcement-request.js";
import { emitAnnouncement } from "../realtime/announcements.js";
import type { AuthUser } from "../services/auth-service.js";
import { notifyAnnouncement } from "../services/push-service.js";
import {
  createAnnouncement,
  readAnnouncements,
} from "../services/announcement-service.js";

// Stewards read global chat and operators read what they sent; no other role.
export async function getAnnouncements(_request: Request, response: Response) {
  const user = response.locals.user as AuthUser;
  if (user.role !== "STEWARD" && user.role !== "OPERATOR") {
    return response.status(403).json(errorBody(ERROR_CODES.ROLE_NOT_PERMITTED));
  }
  return response.json(await readAnnouncements(user));
}

// The route lets only operators through (requireRole), so stewards can read
// global chat but never send to it.
export async function postAnnouncement(request: Request, response: Response) {
  const user = response.locals.user as AuthUser;
  const result = await createAnnouncement(
    user,
    request.body as AnnouncementRequest,
  );

  if (result.kind === "refused") {
    return response.status(409).json(errorBody(result.code));
  }

  // A repeat was sent the first time, so it is not sent again.
  if (result.kind === "created") {
    const io = request.app.locals.io as Server | undefined;
    if (io) emitAnnouncement(io, result.lineGroup, result.announcement);
    void notifyAnnouncement(result.lineGroup);
  }

  return response
    .status(result.kind === "repeat" ? 200 : 201)
    .json(result.announcement);
}
