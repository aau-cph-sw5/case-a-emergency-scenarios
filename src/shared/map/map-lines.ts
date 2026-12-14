// No react-native or Theme imports here, so tests/unit can import this file in Node.
import { LINE_GROUP_LINES, type LineGroup } from "../auth/line-groups";
import {
  connectionKey,
  resolveStops,
  type MapNetwork,
} from "../network/network";
import {
  coversAsMapLine,
  samePiece,
  type CoveredSegment,
} from "./affected-stations";

export const CLOSED_LINE = "Spærret";

export type MapRouteStop = {
  sequence?: unknown;
  station?: unknown;
};

export type MapOperatingPattern = {
  did: string;
  routeCode?: string;
  trackNumber: number;
  // Optional: the steward's offline copy keeps only what the map draws.
  maximumTrains?: number;
  // Only Metro's M1/M2 operating plans give a headway.
  headwaySeconds?: number;
  color?: string;
  route: readonly MapRouteStop[];
};

export type MapScenario = {
  lineGroup: LineGroup;
  currentVersion: string;
  covers?: readonly CoveredSegment[];
  versions: readonly {
    version: string;
    operatingPlan: {
      patterns: readonly MapOperatingPattern[];
    };
  }[];
};

type MapLine = MapNetwork["lines"][number];

export type ScenarioLinesResult = {
  lines: MapNetwork["lines"];
  closedLine: MapLine | null;
  missingRoutes: boolean;
  trainCounts: Record<string, number>;
  // Seconds between trains per DID, for the DIDs that have one.
  headways: Record<string, number>;
  routeCodes: Record<string, string>;
};

// One value per DID, leaving out the patterns that do not have it.
function perDid<T>(
  patterns: readonly MapOperatingPattern[],
  value: (pattern: MapOperatingPattern) => T | undefined,
): Record<string, T> {
  return Object.fromEntries(
    patterns.flatMap((pattern) => {
      const found = value(pattern);
      return found === undefined ? [] : [[pattern.did, found]];
    }),
  );
}

// Sorts route stops by numeric sequence (non-numbers default to 0) and returns
// their station codes, or null if fewer than two stops or any station is invalid.
export function routeStops(route: readonly MapRouteStop[]): string[] | null {
  if (route.length < 2) return null;
  const sorted = [...route].sort(
    (a, b) =>
      (typeof a.sequence === "number" ? a.sequence : 0) -
      (typeof b.sequence === "number" ? b.sequence : 0),
  );
  const stations: string[] = [];
  for (const stop of sorted) {
    if (typeof stop.station !== "string") return null;
    stations.push(stop.station);
  }
  return stations;
}

// Drops stops the network does not reach, such as shafts, so the route bridges them.
export function mappedStops(
  stops: readonly string[] | null,
  lines: readonly Pick<MapLine, "connections">[],
): string[] | null {
  if (stops === null) return null;
  const reached = new Set(lines.flatMap((line) => line.connections.flat()));
  const kept = stops.filter((station) => reached.has(station));
  return kept.length < 2 ? null : kept;
}

// A route takes the colour of the single Metro line that contains all of its
// connections. Empty routes, routes shared by multiple lines, or routes that
// match no line use fallbackColor.
export function routeColor(
  route: Pick<MapLine, "connections">,
  lines: readonly Pick<MapLine, "connections" | "color">[],
  fallbackColor: string,
): string {
  if (route.connections.length === 0) return fallbackColor;
  const fits = lines.filter((line) =>
    route.connections.every((connection) =>
      line.connections.some((other) => samePiece(connection, other)),
    ),
  );
  return fits.length === 1 && fits[0].color ? fits[0].color : fallbackColor;
}

// Covered segments that no running route already draws on the same track,
// built as one map line with per-track metadata.
export function closedStretchLine(
  covers: readonly CoveredSegment[] | undefined,
  running: readonly Pick<
    MapLine,
    "tracks" | "connections" | "connectionTracks"
  >[],
): MapLine | null {
  const drawn = (stationA: string, stationB: string, trackNumber: number) => {
    const key = connectionKey(stationA, stationB);
    return running.some(
      (line) =>
        (line.connectionTracks?.[key] ?? line.tracks).includes(trackNumber) &&
        line.connections.some((piece) =>
          samePiece(piece, [stationA, stationB]),
        ),
    );
  };
  const open = (covers ?? []).filter(
    (cover) => !drawn(cover.stationA, cover.stationB, cover.trackNumber),
  );
  if (open.length === 0) return null;
  return coversAsMapLine(CLOSED_LINE, open);
}

// Resolves the scenario's current operating patterns and remaining closed
// stretch for the selected line group.
export function scenarioLines(
  scenario: MapScenario,
  groupLines: MapNetwork["lines"],
  segments: MapNetwork["segments"],
): ScenarioLinesResult {
  const expectedLines = LINE_GROUP_LINES[scenario.lineGroup];
  if (!groupLines.some((line) => expectedLines.includes(line.name))) {
    return {
      lines: [],
      closedLine: null,
      missingRoutes: false,
      trainCounts: {},
      headways: {},
      routeCodes: {},
    };
  }

  const current = scenario.versions.find(
    (version) => version.version === scenario.currentVersion,
  );
  const patterns = (current?.operatingPlan.patterns ?? []).filter(
    (pattern) => pattern.did.trim() !== "",
  );

  let missingRoutes = false;
  const routes: MapNetwork["lines"] = [...patterns]
    .sort((a, b) => a.did.localeCompare(b.did, undefined, { numeric: true }))
    .map((pattern) => {
      const tracks =
        pattern.trackNumber === 12 ? [1, 2] : [pattern.trackNumber];
      const stops = mappedStops(routeStops(pattern.route), groupLines);
      let connections: MapLine["connections"] = [];
      if (stops === null) {
        missingRoutes = true;
      } else {
        const result = resolveStops(stops, groupLines, segments, tracks);
        if (result.incomplete) missingRoutes = true;
        connections = result.connections;
      }
      return {
        name: pattern.did,
        color: pattern.color,
        tracks,
        connections,
      };
    });

  return {
    lines: routes,
    closedLine: closedStretchLine(scenario.covers, routes),
    missingRoutes: missingRoutes || routes.length === 0,
    trainCounts: perDid(patterns, (pattern) => pattern.maximumTrains),
    headways: perDid(patterns, (pattern) => pattern.headwaySeconds),
    routeCodes: perDid(patterns, (pattern) => pattern.routeCode),
  };
}
