import { useCallback, useEffect, useState } from "react";
import type { Announcement } from "../../../shared/types/v1/announcement";
import type { AnnouncementRequest } from "../../../shared/types/v1/announcement-request";
import {
  announcementError,
  fetchAnnouncements,
  isAnnouncementEvent,
  sendAnnouncement,
} from "../announcements";
import { useLiveContext } from "./liveData";

function merged(current: Announcement[], added: Announcement[]) {
  const byId = new Map(current.map((item) => [item.id, item]));
  for (const item of added) byId.set(item.id, item);
  return [...byId.values()].sort((a, b) => a.id - b.id);
}

// The line group's global chat. It does not depend on an active
// scenario. It is fetched again on every (re)connect, and new announcements,
// also from other operators, arrive over the socket.
export function useAnnouncements(token: string) {
  const { socket } = useLiveContext();
  const [announcements, setAnnouncements] = useState<Announcement[] | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const reload = useCallback(() => setRevision((value) => value + 1), []);

  useEffect(() => {
    let request: AbortController | undefined;

    function refresh() {
      request?.abort();
      const controller = new AbortController();
      request = controller;
      fetchAnnouncements(token, controller.signal).then(
        (loaded) => {
          if (controller.signal.aborted) return;
          setAnnouncements(merged([], loaded));
          setError(null);
        },
        (failure: unknown) => {
          if (!controller.signal.aborted) setError(announcementError(failure));
        },
      );
    }

    function onAnnouncement(event: unknown) {
      if (!isAnnouncementEvent(event)) return;
      setAnnouncements((current) =>
        merged(current ?? [], [event.announcement]),
      );
    }

    socket?.on("connect", refresh);
    socket?.on("announcement", onAnnouncement);
    refresh();
    return () => {
      request?.abort();
      socket?.off("connect", refresh);
      socket?.off("announcement", onAnnouncement);
    };
  }, [token, socket, revision]);

  async function send(request: AnnouncementRequest) {
    const sent = await sendAnnouncement(token, request);
    setAnnouncements((current) => merged(current ?? [], [sent]));
    return sent;
  }

  return { announcements, error, reload, send };
}
