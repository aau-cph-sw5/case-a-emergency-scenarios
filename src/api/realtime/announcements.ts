import type { Server } from "socket.io";
import type { LineGroup } from "../../shared/auth/line-groups.js";
import type { AnnouncementEvent } from "../../shared/socket/events.js";
import type { Announcement } from "../../shared/types/v1/announcement.js";
import { roleRoom } from "./socket-server.js";

// Global chat: a new announcement goes to every steward of the line
// group, and to its operators so every control-room screen shows it too.
export function emitAnnouncement(
  io: Server,
  lineGroup: LineGroup,
  announcement: Announcement,
) {
  const event: AnnouncementEvent = {
    announcement,
    sentAt: new Date().toISOString(),
  };
  io.to(roleRoom("STEWARD", lineGroup))
    .to(roleRoom("OPERATOR", lineGroup))
    .emit("announcement", event);
}
