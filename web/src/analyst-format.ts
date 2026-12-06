import { isLineGroup, LINE_GROUP_LABELS } from "../../shared/auth/line-groups";
import { isRole, type Role } from "../../shared/auth/roles";
import type { IncidentEvents } from "../../shared/types/v1/incident-events";
import type { PositionReport } from "../../shared/types/v1/position-report";

type IncidentEvent = IncidentEvents[number];

export type EventTone = "scenario" | "green" | "yellow" | "blue" | "neutral";

export type DescribedEvent = {
  actor: string;
  category: string;
  summary: string;
  detail?: string;
  tone: EventTone;
};

const COPENHAGEN_FORMATTER = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/Copenhagen",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

function copenhagenParts(iso: string) {
  const parts: Partial<Record<Intl.DateTimeFormatPartTypes, string>> = {};
  for (const part of COPENHAGEN_FORMATTER.formatToParts(new Date(iso))) {
    parts[part.type] = part.value;
  }
  return {
    day: `${parts.day}.${parts.month}.${parts.year}`,
    clock: `${parts.hour}:${parts.minute}:${parts.second}`,
  };
}

// Formats an ISO timestamp in Europe/Copenhagen as DD.MM.YYYY HH:mm:ss.
export function formatCopenhagenTime(iso: string): string {
  const { day, clock } = copenhagenParts(iso);
  return `${day} ${clock}`;
}

// Formats an ISO timestamp as HH:mm:ss when it falls on the same Copenhagen
// day as `reference`, and with the date in front when it does not.
export function formatCopenhagenTimeOnDay(
  iso: string,
  reference: string,
): string {
  const time = copenhagenParts(iso);
  return time.day === copenhagenParts(reference).day
    ? time.clock
    : `${time.day} ${time.clock}`;
}

export function formatDuration(
  startedAt: string,
  endedAt: string | null,
): string | null {
  if (!endedAt) return null;
  const totalSeconds = Math.max(
    0,
    Math.round((Date.parse(endedAt) - Date.parse(startedAt)) / 1000),
  );
  if (totalSeconds < 60) return `${totalSeconds} sek.`;
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (hours > 0) {
    return minutes > 0 ? `${hours} t. ${minutes} min.` : `${hours} t.`;
  }
  return seconds > 0 ? `${minutes} min. ${seconds} sek.` : `${minutes} min.`;
}

function stringField(
  payload: Record<string, unknown>,
  key: string,
): string | undefined {
  const value = payload[key];
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

function stationName(
  payload: Record<string, unknown>,
  key: string,
  stationNames?: Record<string, string>,
): string | undefined {
  const code = stringField(payload, key);
  return code ? (stationNames?.[code] ?? code) : undefined;
}

const ROLE_ACTORS: Record<Role, string> = {
  OPERATOR: "Kontrolrum",
  STEWARD: "Steward",
  ADMIN: "Admin",
  ANALYST: "Analytiker",
};

// Actor label from role or actorType only; actorId is never displayed.
function roleActor(event: IncidentEvent): string {
  if (isRole(event.actorRole)) {
    return ROLE_ACTORS[event.actorRole];
  }
  return event.actorType === "SYSTEM" ? "System" : "Ukendt aktør";
}

function unknownEvent(event: IncidentEvent): DescribedEvent {
  return {
    actor: roleActor(event),
    category: "Hændelse",
    summary: event.type,
    tone: "neutral",
  };
}

type PositionEventAction = {
  text: string;
  preposition: string;
  tone: EventTone;
};

const POSITION_V3 = {
  EN_ROUTE: { text: "På vej", preposition: "til", tone: "yellow" },
  ARRIVED: { text: "Ankommet", preposition: "ved", tone: "green" },
  CANCELLED: { text: "Annulleret", preposition: "ved", tone: "neutral" },
  CHECKED_OUT: { text: "Tjekket ud", preposition: "fra", tone: "neutral" },
} satisfies Record<NonNullable<PositionReport["event"]>, PositionEventAction>;

function isPositionV3Event(value: string): value is keyof typeof POSITION_V3 {
  return Object.hasOwn(POSITION_V3, value);
}

function scenarioEvent(event: IncidentEvent, summary: string): DescribedEvent {
  return {
    actor: roleActor(event),
    category: "Scenarie",
    summary,
    tone: "scenario",
  };
}

function staffingEvent(
  event: IncidentEvent,
  stationNames: Record<string, string> | undefined,
  text: string,
  tone: EventTone,
  preposition = "ved",
): DescribedEvent {
  const station = stationName(event.payload, "stationId", stationNames);
  return {
    actor: roleActor(event),
    category: "Bemanding",
    summary: station ? `${text} ${preposition} ${station}` : text,
    tone,
  };
}

function messageEvent(
  event: IncidentEvent,
  actor: string,
  summary: string,
): DescribedEvent {
  return {
    actor,
    category: "Besked",
    summary,
    detail: stringField(event.payload, "text"),
    tone: "blue",
  };
}

type EventHandler = (
  event: IncidentEvent,
  stationNames?: Record<string, string>,
) => DescribedEvent | null;

// Mirrors the "Known event types" table in docs/reference/incident-log.md.
const EVENT_HANDLERS: Record<string, Record<number, EventHandler>> = {
  SCENARIO_ACTIVATED: {
    1: (event) => scenarioEvent(event, "Scenarie aktiveret"),
  },
  SCENARIO_STOOD_DOWN: {
    1: (event) => scenarioEvent(event, "Scenarie deaktiveret"),
  },
  POSITION_REPORTED: {
    1: (event, stationNames) =>
      staffingEvent(event, stationNames, "Position rapporteret", "neutral"),
    2: (event, stationNames) =>
      event.payload.taskDone === true
        ? staffingEvent(event, stationNames, "Opgave udført", "green")
        : staffingEvent(event, stationNames, "Position rapporteret", "neutral"),
    3: (event, stationNames) => {
      if (event.payload.taskDone === true) {
        return staffingEvent(event, stationNames, "Opgave udført", "green");
      }
      const code = stringField(event.payload, "event");
      const action =
        code && isPositionV3Event(code) ? POSITION_V3[code] : undefined;
      return action
        ? staffingEvent(
            event,
            stationNames,
            action.text,
            action.tone,
            action.preposition,
          )
        : null;
    },
  },
  STATION_MESSAGE_WRITTEN: {
    1: (event, stationNames) => {
      const station = stationName(event.payload, "station", stationNames);
      return messageEvent(
        event,
        station ?? "Station",
        station ? `Besked ved ${station}` : "Stationsbesked",
      );
    },
    2: (event, stationNames) => {
      const station = stationName(event.payload, "station", stationNames);
      if (event.payload.sender === "STATION") {
        return messageEvent(
          event,
          station ?? "Station",
          station ? `Besked fra ${station}` : "Besked fra station",
        );
      }
      if (event.payload.sender === "CONTROL_ROOM") {
        return messageEvent(
          event,
          "Kontrolrum",
          station ? `Besked til ${station}` : "Besked til station",
        );
      }
      return null;
    },
  },
  ANNOUNCEMENT_SENT: {
    1: (event) => {
      const lineSuffix = isLineGroup(event.line)
        ? ` (${LINE_GROUP_LABELS[event.line]})`
        : "";
      return {
        actor: roleActor(event),
        category: "Meddelelse",
        summary: `Meddelelse til alle stewards${lineSuffix}`,
        detail: stringField(event.payload, "text"),
        tone: "blue",
      };
    },
  },
};

// Describes one incident log event according to the payload table in
// docs/reference/incident-log.md. Unknown types or versions render neutrally.
export function describeIncidentEvent(
  event: IncidentEvent,
  stationNames?: Record<string, string>,
): DescribedEvent {
  const byVersion = Object.hasOwn(EVENT_HANDLERS, event.type)
    ? EVENT_HANDLERS[event.type]
    : undefined;
  const handler =
    byVersion && Object.hasOwn(byVersion, event.schemaVersion)
      ? byVersion[event.schemaVersion]
      : undefined;
  return handler?.(event, stationNames) ?? unknownEvent(event);
}
