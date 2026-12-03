import type { AnnouncementEvent } from "../../shared/socket/events";
import type { Announcement } from "../../shared/types/v1/announcement";
import type { AnnouncementRequest } from "../../shared/types/v1/announcement-request";
import { ApiError, getJson, postJson, userMessage } from "./get-json";

// Global chat: one-way announcements to all stewards of the line group.
const announcementsPath = "/api/v1/announcements";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export function isAnnouncement(value: unknown): value is Announcement {
  return (
    isRecord(value) &&
    Number.isSafeInteger(value.id) &&
    typeof value.clientMessageId === "string" &&
    typeof value.senderName === "string" &&
    typeof value.text === "string" &&
    typeof value.writtenAt === "string" &&
    typeof value.receivedAt === "string"
  );
}

export function isAnnouncementEvent(
  value: unknown,
): value is AnnouncementEvent {
  return isRecord(value) && isAnnouncement(value.announcement);
}

export function fetchAnnouncements(token: string, signal: AbortSignal) {
  return getJson(
    announcementsPath,
    token,
    (value): value is Announcement[] =>
      Array.isArray(value) && value.every(isAnnouncement),
    signal,
  );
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
