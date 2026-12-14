import {
  isAnnouncement,
  isAnnouncementList,
} from "../../shared/chat/announcements";
import type { AnnouncementRequest } from "../../shared/types/v1/announcement-request";
import { ApiError, getJson, postJson, userMessage } from "../data/get-json";

export {
  isAnnouncement,
  isAnnouncementEvent,
} from "../../shared/chat/announcements";

// Global chat: one-way announcements to all stewards of the line group.
const announcementsPath = "/api/v1/announcements";

export function fetchAnnouncements(token: string, signal: AbortSignal) {
  return getJson(announcementsPath, token, isAnnouncementList, signal);
}

export function sendAnnouncement(token: string, request: AnnouncementRequest) {
  return postJson(announcementsPath, token, isAnnouncement, request);
}

export function announcementError(error: unknown): string {
  if (error instanceof ApiError && error.status === 403) {
    return "Kun operatører kan sende til global chat.";
  }
  return userMessage(error);
}
