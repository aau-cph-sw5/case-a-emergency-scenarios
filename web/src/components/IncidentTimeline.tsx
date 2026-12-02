import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import {
  card,
  colors,
  palette,
  panelRadius,
  spacing,
  text,
} from "../../../shared/Theme";
import { formatDuration } from "../../../shared/components/statusBar";
import type { IncidentEvents } from "../../../shared/types/v1/incident-events";
import type { ScenarioState } from "../../../shared/types/v1/scenario-state";
import { isActivationList } from "../activations";
import { getJson, userMessage } from "../get-json";

type IncidentEvent = IncidentEvents[number];

// (The keys must match the event types defined in incident-log.md)
const EVENT_LABELS: Record<string, string> = {
  SCENARIO_ACTIVATED: "Scenarie aktiveret",
  SCENARIO_STOOD_DOWN: "Scenarie afsluttet",
  POSITION_REPORTED: "",
  STATION_MESSAGE_WRITTEN: "Stationsbesked",
};

// The different types of POSITION_REPORTED.
// (The keys must match the payload-event also defined in incident-log.md)
const POSITION_REPORTED_LABELS: Record<string, string> = {
  EN_ROUTE: "På vej",
  ARRIVED: "Ankommet",
  CANCELLED: "På vej (Annulleret)",
  CHECKED_OUT: "Tjekket ud",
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

// The station involved in the steward's report, returned as a string.
function stewardReportStation(event: IncidentEvent) {
  if (event.type !== "POSITION_REPORTED") {
    return null;
  }
  return String(event.payload.stationId);
}

// The colour of the dot for each type of steward report.
const POSITION_REPORTED_COLOR: Record<string, string> = {
  EN_ROUTE: colors.statusYellow,
  ARRIVED: colors.statusGreen,
  CANCELLED: colors.statusRed,
  CHECKED_OUT: colors.text,
};

function eventColor(event: IncidentEvent) {
  if (event.type !== "POSITION_REPORTED") {
    return colors.text;
  }
  if (event.payload.taskDone === true) {
    return colors.statusGreen;
  }
  return POSITION_REPORTED_COLOR[String(event.payload.event)] ?? colors.text;
}

const VIEWS = [
  { key: "list", label: "Liste" },
  { key: "graphic", label: "Grafisk" },
] as const;

function isEventList(data: unknown): data is IncidentEvents {
  return Array.isArray(data);
}

function formatTime(iso: string) {
  return new Date(iso).toLocaleString("da-DK");
}

function formatTimeOnly(iso: string) {
  return new Date(iso).toLocaleTimeString("da-DK");
}

// This function creates a "stylized" event, for the "Grafisk" timeline-option.
// So it is called once per event.
function GraphicStyleEvent({
  event,
  prevEvent,
  isFirst,
  isLast,
}: {
  event: IncidentEvent;
  prevEvent?: IncidentEvent;
  isFirst: boolean;
  isLast: boolean;
}) {
  return (
    <View style={{ flexDirection: "row" }}>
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
          flex: 1,
          paddingLeft: spacing.large,
          paddingBottom: spacing.large,
        }}
      >
        {!(isFirst && isLast) && (
          <View
            style={{
              // The line between dots
              position: "absolute",
              left: -1,
              width: 2,
              top: isFirst ? 11 : 0,
              bottom: isLast ? undefined : 0,
              height: isLast ? 11 : undefined,
              backgroundColor: colors.subtleBorder,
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
            borderRadius: event.type === "POSITION_REPORTED" ? 8 : 0,
            backgroundColor: eventColor(event),
          }}
        />
        <Text style={[text.title, { fontSize: 14 }]}>
          {EVENT_LABELS[event.type] ?? event.type}
          {stewardReportAction(event) &&
            stewardReportAction(event) + " " + stewardReportStation(event)}
        </Text>
        <Text>Af {event.actorRole ?? event.actorType}</Text>
      </View>
    </View>
  );
}

// The "Incident Timeline" is the timeline described in (MET-A-024),
// where an incident can be chosen to see its sequence of events.
export function IncidentTimeline({ token }: { token: string }) {
  const [activations, setActivations] = useState<ScenarioState[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [events, setEvents] = useState<IncidentEvents | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<"list" | "graphic">("list");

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

  return (
    <View
      style={{
        flex: 1,
        minHeight: 0,
        flexDirection: "row",
        gap: spacing.large,
      }}
    >
      <View style={{ width: 260 }}>
        <Text style={text.title}>Hændelser</Text>
        <ul className="scenario-list" style={{ flex: 1 }}>
          {newestFirst.map((activation) => (
            <li key={activation.activationId}>
              <button
                type="button"
                className={
                  activation.activationId === selectedId
                    ? "scenario-option is-selected"
                    : "scenario-option"
                }
                onClick={() => {
                  setSelectedId(activation.activationId);
                  setEvents(null);
                  setError(null);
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
      </View>

      <View style={{ flex: 1, gap: spacing.small }}>
        <View
          style={{
            flexDirection: "row",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <View
            style={{
              flexDirection: "row",
              alignItems: "baseline",
              gap: spacing.medium,
            }}
          >
            <Text style={text.title}>Tidslinje</Text>
            {selected && (
              <Text style={[text.title, { fontWeight: "400" }]}>
                {selected.scenarioId}, {formatTime(selected.startedAt)}
              </Text>
            )}
          </View>
          <View style={{ flexDirection: "row", gap: spacing.small }}>
            {VIEWS.map((option) => (
              <button
                key={option.key}
                type="button"
                aria-pressed={view === option.key}
                onClick={() => setView(option.key)}
                style={{
                  padding: `${spacing.small}px ${spacing.medium}px`,
                  border: `1px solid ${colors.border}`,
                  borderRadius: panelRadius,
                  background:
                    view === option.key
                      ? palette.metroBlack
                      : colors.background,
                  color: view === option.key ? colors.textInverse : colors.text,
                  cursor: "pointer",
                }}
              >
                {option.label}
              </button>
            ))}
          </View>
        </View>

        {selected && (
          <View
            style={[
              card,
              {
                alignSelf: "flex-start",
                flexDirection: "row",
                alignItems: "baseline",
                gap: spacing.small,
              },
            ]}
          >
            <Text style={text.label}>VARIGHED</Text>
            <Text style={{ fontWeight: "700" }}>
              {selected.endedAt
                ? formatDuration(selected.startedAt, new Date(selected.endedAt))
                : "Stadig aktiv"}
            </Text>
          </View>
        )}
        <div style={{ flex: 1, minHeight: 0, overflowY: "auto" }}>
          {error && <Text style={{ color: colors.statusRed }}>{error}</Text>}
          {events?.length === 0 && <Text>Ingen hændelser registreret.</Text>}
          {view === "list" &&
            events?.map((event) => (
              <View
                key={event.sequence}
                style={{ flexDirection: "row", gap: spacing.medium }}
              >
                <Text style={{ width: 70 }}>
                  {formatTimeOnly(event.serverTime)}
                </Text>
                <Text style={{ width: 90 }}>
                  {event.actorRole ?? event.actorType}
                </Text>
                <Text style={{ width: 215, fontWeight: "700" }}>
                  {EVENT_LABELS[event.type] ?? event.type}
                  {stewardReportAction(event)}
                </Text>
                <Text style={{ fontWeight: "600" }}>
                  {stewardReportStation(event)}
                </Text>
              </View>
            ))}
          {view === "graphic" && (
            <View>
              {events?.map((event, index, allEvents) => (
                <GraphicStyleEvent
                  key={event.sequence}
                  event={event}
                  prevEvent={index > 0 ? allEvents[index - 1] : undefined}
                  isFirst={index === 0}
                  isLast={index === allEvents.length - 1}
                />
              ))}
            </View>
          )}
        </div>
      </View>
    </View>
  );
}
