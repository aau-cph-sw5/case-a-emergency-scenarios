import { useEffect, useRef, useState, type FormEvent } from "react";
import { FormatError } from "../../../shared/api/http";
import {
  isSendableText,
  MAX_MESSAGE_LENGTH,
  messageLength,
} from "../../../shared/station-messages/validate";
import type { AnnouncementRequest } from "../../../shared/types/v1/announcement-request";
import { announcementError } from "../announcements";
import { useAnnouncements } from "../data/useAnnouncements";
import { ApiError } from "../get-json";

const writtenDateTime = new Intl.DateTimeFormat("da-DK", {
  dateStyle: "short",
  timeStyle: "short",
});

// Global chat: the operator's one-way announcements to every steward
// of the line group. Unlike a station chat it needs no active scenario, and
// the stewards cannot answer.
export function GlobalChat({
  token,
  canSend,
}: {
  token: string;
  canSend: boolean;
}) {
  const { announcements, error, reload, send } = useAnnouncements(token);
  const listRef = useRef<HTMLOListElement>(null);

  useEffect(() => {
    if (listRef.current)
      listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [announcements]);

  return (
    <div className="operator-globalchat">
      <h3>Global chat</h3>
      <p className="operator-globalchat-note">
        Meddelelse til alle stewards i linjegruppen. Stewards kan ikke svare.
      </p>
      {error && (
        <p role="alert">
          Kunne ikke hente meddelelser. {error}{" "}
          <button type="button" onClick={reload}>
            Prøv igen
          </button>
        </p>
      )}
      {announcements === null ? (
        !error && <p>Henter meddelelser.</p>
      ) : announcements.length === 0 ? (
        <p>Ingen meddelelser endnu.</p>
      ) : (
        <ol
          ref={listRef}
          aria-label="Global chat-meddelelser"
          aria-live="polite"
        >
          {announcements.map(({ id, senderName, text, writtenAt }) => (
            <li key={id} className="operator-chat-outgoing">
              <div className="operator-chat-message">
                <strong>{senderName}</strong>
                <div className="operator-chat-bubble">
                  <p>{text}</p>
                </div>
                <time dateTime={writtenAt}>
                  {writtenDateTime.format(new Date(writtenAt))}
                </time>
              </div>
            </li>
          ))}
        </ol>
      )}
      <AnnouncementComposer canSend={canSend} send={send} />
    </div>
  );
}

function AnnouncementComposer({
  canSend,
  send,
}: {
  canSend: boolean;
  send: (request: AnnouncementRequest) => Promise<unknown>;
}) {
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const lastRequestRef = useRef<AnnouncementRequest | null>(null);
  const tooLong = messageLength(draft) > MAX_MESSAGE_LENGTH;
  const ready = canSend && !sending && isSendableText(draft);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ready) return;
    setSending(true);
    setError(null);
    try {
      const request = lastRequestRef.current ?? {
        clientMessageId: crypto.randomUUID(),
        text: draft,
        writtenAt: new Date().toISOString(),
      };
      lastRequestRef.current = request;
      await send(request);
      lastRequestRef.current = null;
      setDraft("");
    } catch (e) {
      if (
        e instanceof FormatError ||
        (e instanceof ApiError && (e.status === 400 || e.status === 409))
      ) {
        lastRequestRef.current = null;
      }
      setError(announcementError(e));
    } finally {
      setSending(false);
    }
  }

  return (
    <form onSubmit={(event) => void submit(event)}>
      <textarea
        aria-label="Meddelelse til alle stewards"
        aria-invalid={tooLong}
        placeholder="Skriv til alle stewards…"
        rows={2}
        value={draft}
        disabled={sending}
        onChange={(event) => {
          lastRequestRef.current = null;
          setError(null);
          setDraft(event.target.value);
        }}
      />
      <button type="submit" disabled={!ready}>
        {sending ? "Sender…" : "Send til alle"}
      </button>
      {tooLong && (
        <p role="alert">
          Meddelelsen må højst fylde {MAX_MESSAGE_LENGTH} tegn.
        </p>
      )}
      {error && <p role="alert">{error}</p>}
    </form>
  );
}
