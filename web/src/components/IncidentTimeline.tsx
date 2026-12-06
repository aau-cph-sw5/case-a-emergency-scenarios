import { useEffect, useRef } from "react";
import { LINE_GROUP_LABELS } from "../../../shared/auth/line-groups";
import {
  describeIncidentEvent,
  formatCopenhagenTime,
  formatCopenhagenTimeOnDay,
  formatDuration,
} from "../analyst-format";
import { useIncidentEvents } from "../data/useIncidents";
import type { Incident } from "../incidents";
import { ActiveIncidentBadge, AnalystAlert } from "./IncidentParts";

// Matches the single-column breakpoint in AnalystDashboard.css.
const SINGLE_COLUMN_QUERY = "(max-width: 960px)";

export function IncidentTimeline({
  token,
  incident,
  stationNames,
  scrollKey = 0,
}: {
  token: string;
  incident: Incident | null;
  stationNames?: Record<string, string>;
  scrollKey?: number;
}) {
  const timeline = useIncidentEvents(token, incident);
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (!scrollKey) return;
    if (!window.matchMedia?.(SINGLE_COLUMN_QUERY).matches) return;
    headingRef.current?.scrollIntoView?.({ block: "start" });
  }, [scrollKey]);

  if (!incident) {
    return (
      <section
        className="analyst-card"
        aria-labelledby="analyst-timeline-heading"
      >
        <div className="analyst-empty-selection">
          <span className="operator-eyebrow">TIDSLINJE</span>
          <h2 id="analyst-timeline-heading">Vælg en hændelse</h2>
          <p>Vælg en hændelse i listen for at følge dens hændelsesforløb.</p>
        </div>
      </section>
    );
  }

  const { startedAt } = incident;
  const duration = formatDuration(startedAt, incident.endedAt);
  const isLoading = timeline.status === "loading";
  const showSnapshotNote =
    timeline.status === "ready"
      ? timeline.data.status === "ACTIVE"
      : incident.status === "ACTIVE";

  function renderTimeline() {
    switch (timeline.status) {
      case "idle":
        return null;
      case "loading":
        return (
          <p className="analyst-notice" role="status">
            Henter tidslinje…
          </p>
        );
      case "error":
        return (
          <AnalystAlert
            message={timeline.error}
            onRetry={() => {
              headingRef.current?.focus();
              timeline.retry();
            }}
          />
        );
      case "ready": {
        const { events } = timeline.data;
        if (events.length === 0) {
          return (
            <p className="analyst-notice" role="status">
              Ingen hændelser registreret for denne hændelse.
            </p>
          );
        }
        return (
          <>
            <div className="analyst-timeline-columns" aria-hidden="true">
              <span>Type og tid</span>
              <span>Aktør</span>
              <span>Hændelse</span>
            </div>
            <ol className="analyst-timeline" aria-label="Hændelsesforløb">
              {events.map((event, index) => {
                const described = describeIncidentEvent(event, stationNames);
                return (
                  <li
                    key={event.id}
                    className={`analyst-event analyst-event--${described.tone}`}
                  >
                    <span className="analyst-event-tag">
                      {described.category}
                    </span>
                    <div className="analyst-event-time">
                      <time
                        className="analyst-server-time"
                        dateTime={event.serverTime}
                      >
                        {formatCopenhagenTimeOnDay(
                          event.serverTime,
                          events[index - 1]?.serverTime ?? startedAt,
                        )}
                      </time>
                      {event.clientTime && (
                        <span className="analyst-client-time">
                          Enhedstid:{" "}
                          <time dateTime={event.clientTime}>
                            {formatCopenhagenTimeOnDay(
                              event.clientTime,
                              event.serverTime,
                            )}
                          </time>
                        </span>
                      )}
                    </div>
                    <span className="analyst-event-actor">
                      {described.actor}
                    </span>
                    <div className="analyst-event-body">
                      <p className="analyst-event-summary">
                        {described.summary}
                      </p>
                      {described.detail && (
                        <blockquote className="analyst-event-message">
                          {described.detail}
                        </blockquote>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
          </>
        );
      }
    }
  }

  return (
    <section
      className="analyst-card"
      aria-labelledby="analyst-timeline-heading"
    >
      <div className="analyst-timeline-header">
        <span className="operator-eyebrow">
          TIDSLINJE · {LINE_GROUP_LABELS[incident.lineGroup]}
        </span>
        <div className="analyst-timeline-title">
          <h2 id="analyst-timeline-heading" tabIndex={-1} ref={headingRef}>
            {incident.scenarioName}
          </h2>
          {incident.status === "ACTIVE" && <ActiveIncidentBadge />}
        </div>
        <dl className="analyst-summary">
          <div>
            <dt>Start</dt>
            <dd>{formatCopenhagenTime(incident.startedAt)}</dd>
          </div>
          <div>
            <dt>Slut</dt>
            <dd>
              {incident.endedAt
                ? formatCopenhagenTime(incident.endedAt)
                : "I gang"}
            </dd>
          </div>
          {duration !== null && (
            <div>
              <dt>Varighed</dt>
              <dd>{duration}</dd>
            </div>
          )}
          {timeline.status === "ready" && (
            <div>
              <dt>Registreringer</dt>
              <dd>{timeline.data.events.length}</dd>
            </div>
          )}
        </dl>
      </div>

      {showSnapshotNote && (
        <div className="analyst-notice analyst-notice--row">
          <p>
            Hændelsen er stadig i gang. Tidslinjen viser status fra da den blev
            hentet.
          </p>
          <button
            type="button"
            className="operator-retry"
            aria-disabled={isLoading || undefined}
            onClick={() => {
              if (!isLoading) timeline.retry();
            }}
          >
            Opdatér tidslinje
          </button>
        </div>
      )}

      {renderTimeline()}
    </section>
  );
}
