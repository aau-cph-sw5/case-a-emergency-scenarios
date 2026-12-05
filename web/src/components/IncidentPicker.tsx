import { useEffect, useRef, useState } from "react";
import {
  isLineGroup,
  LINE_GROUP_LABELS,
  LINE_GROUPS,
  type LineGroup,
} from "../../../shared/auth/line-groups";
import { formatCopenhagenTime, formatDuration } from "../analyst-format";
import { useIncidents } from "../data/useIncidents";
import type { Incident } from "../incidents";
import { ActiveIncidentBadge, AnalystAlert } from "./IncidentParts";

function IncidentRow({
  incident,
  selected,
  onSelect,
}: {
  incident: Incident;
  selected: boolean;
  onSelect: (incident: Incident) => void;
}) {
  const duration = formatDuration(incident.startedAt, incident.endedAt);
  const startText = formatCopenhagenTime(incident.startedAt);
  const endText = incident.endedAt
    ? formatCopenhagenTime(incident.endedAt)
    : "I gang";

  return (
    <li>
      <button
        type="button"
        className="scenario-option analyst-incident-option"
        aria-pressed={selected}
        onClick={() => onSelect(incident)}
      >
        <span className="analyst-incident-top">
          <span className="analyst-incident-name">{incident.scenarioName}</span>
          <span className="analyst-badges">
            <span className="analyst-badge">
              {LINE_GROUP_LABELS[incident.lineGroup]}
            </span>
            {incident.status === "ACTIVE" && <ActiveIncidentBadge />}
          </span>
        </span>
        <span className="analyst-incident-meta">
          <span>Start: {startText}</span>
          <span>Slut: {endText}</span>
          {duration !== null && <span>Varighed: {duration}</span>}
        </span>
      </button>
    </li>
  );
}

export function IncidentPicker({
  token,
  selectedId,
  onSelect,
  onSelectedRefresh,
}: {
  token: string;
  selectedId: number | null;
  onSelect: (incident: Incident) => void;
  onSelectedRefresh?: (incident: Incident) => void;
}) {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [lineGroup, setLineGroup] = useState<"" | LineGroup>("");
  const headingRef = useRef<HTMLHeadingElement>(null);

  const invalidRange = Boolean(from && to && from > to);
  const hasFilters = Boolean(from || to || lineGroup);
  const incidentsState = useIncidents(
    token,
    invalidRange
      ? null
      : {
          from: from || undefined,
          to: to || undefined,
          lineGroup: lineGroup || undefined,
        },
  );

  const loadedIncidents =
    incidentsState.status === "ready" ? incidentsState.data : null;

  useEffect(() => {
    if (!loadedIncidents || selectedId === null || !onSelectedRefresh) return;
    const match = loadedIncidents.find(
      (item) => item.activationId === selectedId,
    );
    if (match) onSelectedRefresh(match);
  }, [loadedIncidents, selectedId, onSelectedRefresh]);

  function renderBody() {
    if (invalidRange) {
      return <AnalystAlert message="Fra-dato må ikke ligge efter til-dato." />;
    }
    switch (incidentsState.status) {
      case "idle":
        return null;
      case "loading":
        return (
          <p className="analyst-notice" role="status">
            Henter hændelser…
          </p>
        );
      case "error":
        return (
          <AnalystAlert
            message={incidentsState.error}
            onRetry={() => {
              headingRef.current?.focus();
              incidentsState.retry();
            }}
          />
        );
      case "ready": {
        const incidents = incidentsState.data;
        if (incidents.length === 0) {
          return (
            <p className="analyst-notice" role="status">
              {hasFilters
                ? "Ingen hændelser matcher de valgte filtre."
                : "Ingen hændelser registreret."}
            </p>
          );
        }
        return (
          <>
            <p className="scenario-count">
              {incidents.length === 1
                ? "1 hændelse"
                : `${incidents.length} hændelser`}
            </p>
            <ul className="scenario-list">
              {incidents.map((incident) => (
                <IncidentRow
                  key={incident.activationId}
                  incident={incident}
                  selected={selectedId === incident.activationId}
                  onSelect={onSelect}
                />
              ))}
            </ul>
          </>
        );
      }
    }
  }

  return (
    <section className="analyst-card" aria-labelledby="analyst-picker-heading">
      <span className="operator-eyebrow">HÆNDELSESLOG</span>
      <h1 id="analyst-picker-heading" tabIndex={-1} ref={headingRef}>
        Hændelser
      </h1>

      <div className="analyst-filters">
        <div className="analyst-field">
          <label htmlFor="analyst-line-group">Linjegruppe</label>
          <select
            id="analyst-line-group"
            value={lineGroup}
            onChange={(event) => {
              const value = event.target.value;
              setLineGroup(isLineGroup(value) ? value : "");
            }}
          >
            <option value="">Alle</option>
            {LINE_GROUPS.map((group) => (
              <option key={group} value={group}>
                {LINE_GROUP_LABELS[group]}
              </option>
            ))}
          </select>
        </div>

        <div className="analyst-filter-dates">
          <div className="analyst-field">
            <label htmlFor="analyst-from">Fra dato</label>
            <input
              id="analyst-from"
              type="date"
              value={from}
              max={to || undefined}
              onChange={(event) => setFrom(event.target.value)}
            />
          </div>
          <div className="analyst-field">
            <label htmlFor="analyst-to">Til dato</label>
            <input
              id="analyst-to"
              type="date"
              value={to}
              min={from || undefined}
              onChange={(event) => setTo(event.target.value)}
            />
          </div>
        </div>

        {hasFilters && (
          <button
            type="button"
            className="operator-retry"
            onClick={() => {
              setFrom("");
              setTo("");
              setLineGroup("");
            }}
          >
            Nulstil filtre
          </button>
        )}
      </div>

      {renderBody()}
    </section>
  );
}
