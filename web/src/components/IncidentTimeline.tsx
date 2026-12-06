import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { card, colors, palette, spacing, text } from "../../../shared/Theme";
import { formatDuration } from "../../../shared/components/statusBar";
import type { IncidentEvents } from "../../../shared/types/v1/incident-events";
import type { ScenarioState } from "../../../shared/types/v1/scenario-state";
import { isActivationList } from "../activations";
import { getJson, userMessage } from "../get-json";
import { isRole } from "../../../shared/auth/roles";
import { ROLE_LABELS } from "../users";
import { AnalystSections } from "./AnalystSections";

type IncidentEvent = IncidentEvents[number];

// (The keys must match the event types defined in incident-log.md)
const EVENT_LABELS: Record<string, string> = {
  SCENARIO_ACTIVATED: "Scenarie aktiveret",
  SCENARIO_STOOD_DOWN: "Scenarie afsluttet",
  ANNOUNCEMENT_SENT: "Fælles meddelelse sendt",
};

// The different types of POSITION_REPORTED.
// (The keys must match the payload-event also defined in incident-log.md)
const POSITION_REPORTED_LABELS: Record<string, string> = {
  EN_ROUTE: "På vej til",
  ARRIVED: "Ankommet til",
  CANCELLED: "(Annulleret) På vej til",
  CHECKED_OUT: "Tjekket ud fra",
};

// Returns the action as a string or null if there is none.
function stewardReportAction(event: IncidentEvent) {
  if (event.type !== "POSITION_REPORTED") {
    return null;
  }
  if (event.payload.taskDone === true) {
    return "Opgave udført";
  }
  return POSITION_REPORTED_LABELS[String(event.payload.event)] ?? null;
}

// The station involved in an event, returned as a string.
function eventStation(event: IncidentEvent) {
  if (event.type === "POSITION_REPORTED") {
    return String(event.payload.stationId);
  }
  if (event.type === "STATION_MESSAGE_WRITTEN") {
    return String(event.payload.station);
  }
  return null;
}

// The actor creating the event (Just the type of actor, not the id)
function eventActor(event: IncidentEvent) {
  // Station messages have no actorRole, so we use the sender in the payload instead.
  if (event.payload.sender === "STATION") {
    return ROLE_LABELS.STEWARD;
  }
  if (event.payload.sender === "CONTROL_ROOM") {
    return ROLE_LABELS.OPERATOR;
  }
  if (isRole(event.actorRole)) {
    return ROLE_LABELS[event.actorRole];
  }
  return "System";
}

function eventLabel(event: IncidentEvent) {
  if (event.type === "POSITION_REPORTED") {
    return stewardReportAction(event) ?? "Position rapporteret";
  }
  if (event.type === "STATION_MESSAGE_WRITTEN") {
    if (event.payload.sender === "STATION") {
      return "Besked fra";
    }
    if (event.payload.sender === "CONTROL_ROOM") {
      return "Besked til";
    }
    return "Stationsbesked";
  }
  return EVENT_LABELS[event.type] ?? event.type;
}

function messageText(event: IncidentEvent) {
  if (
    event.type === "STATION_MESSAGE_WRITTEN" ||
    event.type === "ANNOUNCEMENT_SENT"
  ) {
    return String(event.payload.text);
  }
  return null;
}

// The colour of the dot for each type of steward report.
const POSITION_REPORTED_COLOR: Record<string, string> = {
  EN_ROUTE: colors.statusYellow,
  ARRIVED: colors.statusGreen,
  CANCELLED: colors.statusRed,
  CHECKED_OUT: colors.text,
};

function eventMarkerColor(event: IncidentEvent) {
  if (
    event.type === "STATION_MESSAGE_WRITTEN" ||
    event.type === "ANNOUNCEMENT_SENT"
  ) {
    return palette.metroLineFour;
  }
  if (event.type !== "POSITION_REPORTED") {
    return colors.text;
  }
  if (event.payload.taskDone === true) {
    return colors.statusGreen;
  }
  return POSITION_REPORTED_COLOR[String(event.payload.event)] ?? colors.text;
}

function eventMarkerStyle(event: IncidentEvent) {
  if (
    event.type === "SCENARIO_ACTIVATED" ||
    event.type === "SCENARIO_STOOD_DOWN"
  ) {
    return {
      borderRadius: 0,
      borderWidth: 3,
      borderColor: colors.text,
      backgroundColor: colors.background,
    };
  }
  return { borderRadius: 8, backgroundColor: eventMarkerColor(event) };
}

const detailSectionRow = {
  flexDirection: "row" as const,
  justifyContent: "space-between" as const,
  paddingVertical: spacing.small,
  borderBottomWidth: 1,
  borderBottomColor: palette.optionGrey,
};

function isEventList(data: unknown): data is IncidentEvents {
  return Array.isArray(data);
}

function formatTime(iso: string) {
  return new Date(iso).toLocaleString("da-DK", {
    timeZone: "Europe/Copenhagen",
  });
}

function formatTimeOnly(iso: string) {
  return new Date(iso).toLocaleTimeString("da-DK", {
    timeZone: "Europe/Copenhagen",
  });
}

function formatDateOnly(iso: string) {
  return new Date(iso).toLocaleDateString("da-DK", {
    timeZone: "Europe/Copenhagen",
  });
}

function csvExportField(value: string | null) {
  return `"${(value ?? "").replace(/"/g, '""')}"`;
}

function copenhagenTime(iso: string | null) {
  if (iso === null) {
    return "";
  }
  return new Date(iso).toLocaleString("sv-SE", {
    timeZone: "Europe/Copenhagen",
  });
}

function singleLine(text: string | null) {
  if (text === null) {
    return null;
  }
  return text.replace(/\s*\n\s*/g, " ").trim();
}

function quoteString(text: string | null) {
  if (text === null) {
    return null;
  }
  return `"${text}"`;
}

function downloadCsvExport(events: IncidentEvents, fileName: string) {
  const rows = [
    [
      "Servertid (KBH tid)",
      "Klienttid (KBH tid)",
      "Aktør",
      "Begivenhed",
      "Station",
      "Besked",
    ],
    ...events.map((event) => [
      copenhagenTime(event.serverTime),
      copenhagenTime(event.clientTime),
      eventActor(event),
      eventLabel(event),
      eventStation(event),
      quoteString(singleLine(messageText(event))),
    ]),
  ];
  const csv = rows.map((row) => row.map(csvExportField).join(";")).join("\n");
  const link = document.createElement("a");
  link.href =
    "data:text/csv;charset=utf-8," + encodeURIComponent("\uFEFF" + csv);
  link.download = fileName;
  link.click();
}

// This function creates a single event for the timeline.
function GraphicStyleEvent({
  event,
  prevEvent,
  isFirst,
  isLast,
  isSelected,
  onSelect,
}: {
  event: IncidentEvent;
  prevEvent?: IncidentEvent;
  isFirst: boolean;
  isLast: boolean;
  isSelected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      className="analyst-event"
      aria-pressed={isSelected}
      onClick={onSelect}
    >
      <View style={{ width: 80, paddingTop: 3 }}>
        <Text>{formatTimeOnly(event.serverTime)}</Text>
        {prevEvent && (
          <Text style={text.small}>
            +{formatDuration(prevEvent.serverTime, new Date(event.serverTime))}
          </Text>
        )}
      </View>
      <View
        style={{
          width: 260,
          paddingLeft: spacing.large,
        }}
      >
        {!(isFirst && isLast) && (
          <View
            style={{
              // The line between dots
              position: "absolute",
              left: -1,
              width: 2,
              top: isFirst ? 11 : -spacing.medium,
              bottom: isLast ? undefined : -spacing.medium - 1,
              height: isLast ? spacing.medium + 11 : undefined,
              backgroundColor: palette.networkGrey,
            }}
          />
        )}
        <View
          style={{
            // The circle for the event (or square for activation/stand_down)
            position: "absolute",
            left: -8,
            top: 3,
            width: 16,
            height: 16,
            ...eventMarkerStyle(event),
          }}
        />
        <Text style={[text.title, { fontSize: 14 }]}>
          {eventLabel(event)} {eventStation(event)}
        </Text>
        <Text>{eventActor(event)}</Text>
      </View>
      <Text
        style={{ flex: 1, minWidth: 0, alignSelf: "flex-start" }}
        numberOfLines={2}
      >
        {messageText(event)}
      </Text>
    </button>
  );
}

export function IncidentTimeline({ token }: { token: string }) {
  const [activations, setActivations] = useState<ScenarioState[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [events, setEvents] = useState<IncidentEvents | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selectedSequence, setSelectedSequence] = useState<number | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    getJson("/api/v1/activations", token, isActivationList, controller.signal)
      .then(setActivations)
      .catch((err) => {
        if (!controller.signal.aborted) setError(userMessage(err));
      });
    return () => controller.abort();
  }, [token]);

  useEffect(() => {
    if (selectedId === null) return;
    const controller = new AbortController();
    getJson(
      `/api/v1/activations/${selectedId}/events`,
      token,
      isEventList,
      controller.signal,
    )
      .then(setEvents)
      .catch((err) => {
        if (!controller.signal.aborted) setError(userMessage(err));
      });
    return () => controller.abort();
  }, [token, selectedId]);

  const newestFirst = [...activations].sort(
    (a, b) => b.activationId - a.activationId,
  );
  const selected = activations.find((a) => a.activationId === selectedId);
  const selectedEvent = events?.find((e) => e.sequence === selectedSequence);

  return (
    <AnalystSections
      incidents={
        <>
          <h2 className="analyst-heading">Hændelser</h2>
          <ul className="scenario-list" style={{ flex: 1 }}>
            {newestFirst.map((activation) => (
              <li key={activation.activationId}>
                <button
                  type="button"
                  className="scenario-option"
                  aria-pressed={activation.activationId === selectedId}
                  onClick={() => {
                    // Clicking the incident that is already shown changes nothing.
                    if (activation.activationId === selectedId) return;
                    setSelectedId(activation.activationId);
                    setEvents(null);
                    setError(null);
                    setSelectedSequence(null);
                  }}
                >
                  {activation.scenarioId}
                  <br />
                  {formatTime(activation.startedAt)}
                  {activation.status === "ACTIVE" && " (aktiv)"}
                </button>
              </li>
            ))}
          </ul>
        </>
      }
      timeline={
        <View style={{ flex: 1, gap: spacing.small }}>
          <View
            style={{
              flexDirection: "row",
              alignItems: "baseline",
              gap: spacing.medium,
              borderBottomWidth: 3,
              borderBottomColor: palette.metroBlack,
            }}
          >
            <h2 className="analyst-heading">Tidslinje</h2>
            {selected && (
              <Text style={[text.title, { fontWeight: "400" }]}>
                {selected.scenarioId}, {formatTime(selected.startedAt)}
              </Text>
            )}
            {selected && (
              <View
                style={[
                  card,
                  {
                    paddingVertical: 2,
                    flexDirection: "row",
                    alignItems: "baseline",
                    gap: spacing.small,
                  },
                ]}
              >
                <Text style={text.label}>VARIGHED</Text>
                <Text style={{ fontWeight: "700" }}>
                  {selected.endedAt
                    ? formatDuration(
                        selected.startedAt,
                        new Date(selected.endedAt),
                      )
                    : "Stadig aktiv"}
                </Text>
              </View>
            )}
            {selected && events && (
              <button
                type="button"
                className="analyst-export"
                onClick={() =>
                  downloadCsvExport(
                    events,
                    `tidslinje-${selected.scenarioId}-${selected.activationId}.csv`,
                  )
                }
              >
                Eksporter som CSV
              </button>
            )}
          </View>
          {events && events.length > 0 && (
            <View
              style={{
                flexDirection: "row",
                gap: spacing.medium,
                paddingHorizontal: spacing.medium,
              }}
            >
              <Text style={[text.label, { width: 80 }]}>Servertid</Text>
              <Text
                style={[text.label, { width: 260, paddingLeft: spacing.large }]}
              >
                Begivenhed og aktør
              </Text>
            </View>
          )}
          <div style={{ flex: 1, minHeight: 0, overflowY: "auto" }}>
            {error && <Text style={{ color: colors.statusRed }}>{error}</Text>}
            {events?.length === 0 && <Text>Ingen hændelser registreret.</Text>}
            {events?.map((event, index, allEvents) => (
              <GraphicStyleEvent
                key={event.sequence}
                event={event}
                prevEvent={index > 0 ? allEvents[index - 1] : undefined}
                isFirst={index === 0}
                isLast={index === allEvents.length - 1}
                isSelected={event.sequence === selectedSequence}
                onSelect={() => setSelectedSequence(event.sequence)}
              />
            ))}
          </div>
        </View>
      }
      details={
        <View style={{ gap: spacing.small }}>
          <View
            style={{
              borderBottomWidth: 3,
              borderBottomColor: palette.metroBlack,
            }}
          >
            <h2 className="analyst-heading">Detaljer</h2>
          </View>
          {selectedEvent ? (
            <>
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: spacing.small,
                }}
              >
                <View
                  style={{
                    width: 16,
                    height: 16,
                    ...eventMarkerStyle(selectedEvent),
                  }}
                />
                <Text style={{ fontWeight: "700" }}>
                  {eventLabel(selectedEvent)} {eventStation(selectedEvent)}
                </Text>
              </View>
              <View style={detailSectionRow}>
                <Text style={{ color: palette.mutedGrey }}>Aktør</Text>
                <Text>{eventActor(selectedEvent)}</Text>
              </View>
              <View style={detailSectionRow}>
                <Text style={{ color: palette.mutedGrey }}>Dato</Text>
                <Text>{formatDateOnly(selectedEvent.serverTime)}</Text>
              </View>
              <View style={detailSectionRow}>
                <Text style={{ color: palette.mutedGrey }}>Servertid</Text>
                <Text>{formatTimeOnly(selectedEvent.serverTime)}</Text>
              </View>
              {selectedEvent.clientTime && (
                <View style={detailSectionRow}>
                  <Text style={{ color: palette.mutedGrey }}>Klienttid</Text>
                  <Text>{formatTimeOnly(selectedEvent.clientTime)}</Text>
                </View>
              )}
              {messageText(selectedEvent) && (
                <>
                  <Text style={[text.label, { marginTop: spacing.medium }]}>
                    Beskedens indhold
                  </Text>
                  <Text
                    style={{
                      padding: spacing.medium,
                      backgroundColor: palette.wellGrey,
                    }}
                  >
                    {messageText(selectedEvent)}
                  </Text>
                </>
              )}
            </>
          ) : (
            <Text>Vælg en begivenhed i hændelsens tidslinje.</Text>
          )}
        </View>
      }
    />
  );
}
