import type { Network } from "../types/v1/network.js";

const object = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

export function isNetwork(value: unknown): value is Network {
  if (
    !object(value) ||
    !Array.isArray(value.stations) ||
    !Array.isArray(value.segments) ||
    !Array.isArray(value.normalPatterns)
  )
    return false;
  return (
    value.stations.every(
      (station: unknown) =>
        object(station) &&
        typeof station.code === "string" &&
        typeof station.name === "string" &&
        (station.x === null ||
          (typeof station.x === "number" && Number.isFinite(station.x))) &&
        (station.y === null ||
          (typeof station.y === "number" && Number.isFinite(station.y))),
    ) &&
    value.segments.every(
      (segment: unknown) =>
        object(segment) &&
        Number.isInteger(segment.id) &&
        (segment.trackNumber === 1 || segment.trackNumber === 2) &&
        typeof segment.stationA === "string" &&
        typeof segment.stationB === "string",
    ) &&
    value.normalPatterns.every(
      (pattern: unknown) =>
        object(pattern) &&
        typeof pattern.line === "string" &&
        ["M1", "M2", "M3", "M4"].includes(pattern.line) &&
        typeof pattern.routeCode === "string" &&
        (pattern.operationType === "PENDULUM" ||
          pattern.operationType === "ROUNDTRIP") &&
        Number.isInteger(pattern.maximumTrains) &&
        typeof pattern.maximumTrains === "number" &&
        pattern.maximumTrains >= 0 &&
        typeof pattern.did === "string" &&
        (pattern.color === undefined ||
          (typeof pattern.color === "string" &&
            /^#[0-9a-fA-F]{6}$/.test(pattern.color))) &&
        (pattern.trackNumber === 1 ||
          pattern.trackNumber === 2 ||
          pattern.trackNumber === 12) &&
        Array.isArray(pattern.stops) &&
        pattern.stops.every((stop: unknown) => typeof stop === "string"),
    ) &&
    (value.crossovers === undefined ||
      (Array.isArray(value.crossovers) &&
        value.crossovers.every(
          (crossover: unknown) =>
            object(crossover) &&
            Number.isInteger(crossover.id) &&
            Number.isInteger(crossover.fromSegmentId) &&
            Number.isInteger(crossover.toSegmentId) &&
            typeof crossover.fromPosition === "number" &&
            crossover.fromPosition >= 0 &&
            crossover.fromPosition <= 1 &&
            typeof crossover.toPosition === "number" &&
            crossover.toPosition >= 0 &&
            crossover.toPosition <= 1 &&
            (crossover.x === null ||
              (typeof crossover.x === "number" &&
                Number.isFinite(crossover.x))) &&
            (crossover.y === null ||
              (typeof crossover.y === "number" &&
                Number.isFinite(crossover.y))),
        )))
  );
}

type Pair = [string, string];
export const connectionKey = (a: string, b: string) =>
  JSON.stringify(a < b ? [a, b] : [b, a]);
export type MapNetwork = {
  stationNames?: Record<string, string>;
  positions: Record<string, [number, number]>;
  lines: {
    name: string;
    color?: string;
    tracks: number[];
    connections: Pair[];
    connectionTracks?: Record<string, number[]>;
  }[];
  segments: Network["segments"];
  crossovers?: { stationA: string; stationB: string; position: number }[];
  incomplete: boolean;
  ringStations: string[];
};

export function buildMapNetwork(network: Network): MapNetwork {
  const positions: Record<string, [number, number]> = Object.create(null);
  const stationNames: Record<string, string> = Object.create(null);
  for (const station of network.stations) {
    stationNames[station.code] = station.name;
    if (station.x !== null && station.y !== null)
      positions[station.code] = [station.x, station.y];
  }
  const lines = new Map<
    string,
    {
      name: string;
      color?: string;
      tracks: number[];
      connections: Pair[];
      connectionTracks: Record<string, number[]>;
    }
  >();
  let incomplete = false;
  for (const pattern of network.normalPatterns) {
    let line = lines.get(pattern.line);
    if (!line) {
      line = {
        name: pattern.line,
        color: pattern.color,
        tracks: [],
        connections: [],
        connectionTracks: Object.create(null),
      };
      lines.set(pattern.line, line);
    }
    if (pattern.stops.length < 2) incomplete = true;
    const permitted =
      pattern.trackNumber === 12 ? [1, 2] : [pattern.trackNumber];
    for (const track of permitted)
      if (!line.tracks.includes(track)) line.tracks.push(track);
    for (let i = 1; i < pattern.stops.length; i++) {
      const a = pattern.stops[i - 1];
      const b = pattern.stops[i];
      const exists = network.segments.some(
        (segment) =>
          permitted.includes(segment.trackNumber) &&
          ((segment.stationA === a && segment.stationB === b) ||
            (segment.stationA === b && segment.stationB === a)),
      );
      if (!exists || !positions[a] || !positions[b]) {
        incomplete = true;
        continue;
      }
      if (
        permitted.some(
          (track) =>
            !network.segments.some(
              (segment) =>
                segment.trackNumber === track &&
                ((segment.stationA === a && segment.stationB === b) ||
                  (segment.stationA === b && segment.stationB === a)),
            ),
        )
      )
        incomplete = true;
      const key = connectionKey(a, b);
      const edgeTracks = line.connectionTracks[key] ?? [];
      for (const track of permitted) {
        if (
          !edgeTracks.includes(track) &&
          network.segments.some(
            (segment) =>
              segment.trackNumber === track &&
              ((segment.stationA === a && segment.stationB === b) ||
                (segment.stationA === b && segment.stationB === a)),
          )
        )
          edgeTracks.push(track);
      }
      line.connectionTracks[key] = edgeTracks;
      if (
        !line.connections.some(
          ([x, y]) => (x === a && y === b) || (x === b && y === a),
        )
      )
        line.connections.push([a, b]);
    }
  }
  if (["M1", "M2", "M3", "M4"].some((line) => !lines.has(line)))
    incomplete = true;

  const segmentsById = new Map(
    network.segments.map((segment) => [segment.id, segment]),
  );
  const crossovers = (network.crossovers ?? []).flatMap((crossover) => {
    const segment = segmentsById.get(crossover.fromSegmentId);
    return segment
      ? [
          {
            stationA: segment.stationA,
            stationB: segment.stationB,
            position: crossover.fromPosition,
          },
        ]
      : [];
  });
  return {
    stationNames,
    positions,
    lines: [...lines.values()],
    segments: network.segments,
    crossovers,
    incomplete,
    ringStations:
      lines.get("M3")?.connections.map(([station]) => station) ?? [],
  };
}

export function edgeAllowed(
  line: MapNetwork["lines"][number],
  segments: MapNetwork["segments"] | undefined,
  tracks: number[],
  a: string,
  b: string,
): boolean {
  const lineTracks =
    line.connectionTracks?.[connectionKey(a, b)] ?? line.tracks;
  return tracks.every(
    (track) =>
      lineTracks.includes(track) &&
      (!segments ||
        segments.some(
          (segment) =>
            segment.trackNumber === track &&
            ((segment.stationA === a && segment.stationB === b) ||
              (segment.stationA === b && segment.stationB === a)),
        )),
  );
}

function availableEdges(
  lines: MapNetwork["lines"],
  segments: MapNetwork["segments"],
  tracks: number[],
): Pair[] {
  const edges: Pair[] = [];
  for (const line of lines) {
    for (const [a, b] of line.connections) {
      if (!edgeAllowed(line, segments, tracks, a, b)) continue;
      if (!edges.some(([x, y]) => (x === a && y === b) || (x === b && y === a)))
        edges.push([a, b]);
    }
  }
  edges.sort(([a, b], [c, d]) =>
    connectionKey(a, b) < connectionKey(c, d)
      ? -1
      : connectionKey(a, b) > connectionKey(c, d)
        ? 1
        : 0,
  );
  return edges;
}

// Find the shortest non-repeating path that visits every selected stop.
export function resolveSelectedStops(
  stops: string[],
  lines: MapNetwork["lines"],
  segments: MapNetwork["segments"],
  tracks: number[],
): string[] | undefined {
  if (stops.length === 0) return [];
  const selected = new Set(stops);
  const edges = availableEdges(lines, segments, tracks);
  const queue = [...selected].map((station) => [station]);
  for (let cursor = 0; cursor < queue.length; cursor++) {
    const path = queue[cursor];
    if (
      path.filter((station) => selected.has(station)).length === selected.size
    )
      return path;
    const current = path[path.length - 1];
    for (const [a, b] of edges) {
      const next = a === current ? b : b === current ? a : undefined;
      if (next && !path.includes(next)) queue.push([...path, next]);
    }
  }
  return undefined;
}

// Find the shortest complete route through the ordered stops without doubling back.
export function resolveSimpleStops(
  stops: string[],
  lines: MapNetwork["lines"],
  segments: MapNetwork["segments"],
  tracks: number[],
): { connections: Pair[]; incomplete: boolean } {
  if (stops.length < 2) return { connections: [], incomplete: false };
  const edges = availableEdges(lines, segments, tracks);
  const queue = [{ path: [stops[0]], nextStop: 1 }];
  for (let cursor = 0; cursor < queue.length; cursor++) {
    const { path, nextStop } = queue[cursor];
    const current = path[path.length - 1];
    for (const [a, b] of edges) {
      const next = a === current ? b : b === current ? a : undefined;
      if (!next) continue;
      const closingRing =
        next === path[0] &&
        nextStop === stops.length - 1 &&
        next === stops[nextStop] &&
        path.length > 2;
      if (path.includes(next) && !closingRing) continue;
      if (next !== stops[nextStop] && stops.slice(nextStop + 1).includes(next))
        continue;
      const updated = [...path, next];
      const followingStop = next === stops[nextStop] ? nextStop + 1 : nextStop;
      if (followingStop === stops.length) {
        return {
          connections: updated
            .slice(1)
            .map((station, index) => [updated[index], station]),
          incomplete: false,
        };
      }
      queue.push({ path: updated, nextStop: followingStop });
    }
  }
  return { connections: [], incomplete: true };
}

// Prefer a route that visits stops in order; keep legacy looping routes readable.
export function resolveStops(
  stops: string[],
  lines: MapNetwork["lines"],
  segments: MapNetwork["segments"],
  tracks: number[],
): { connections: Pair[]; incomplete: boolean } {
  const simple = resolveSimpleStops(stops, lines, segments, tracks);
  if (!simple.incomplete) return simple;
  const edges = availableEdges(lines, segments, tracks);
  const connections: Pair[] = [];
  for (let i = 1; i < stops.length; i++) {
    const start = stops[i - 1];
    const end = stops[i];
    if (start === end) continue;
    if (
      edges.some(
        ([a, b]) => (a === start && b === end) || (a === end && b === start),
      )
    ) {
      connections.push([start, end]);
      continue;
    }
    const findPath = (): string[] | null => {
      const queue = [start];
      const previous = new Map<string, string | null>([[start, null]]);
      for (let cursor = 0; cursor < queue.length; cursor++) {
        const station = queue[cursor];
        if (station === end) break;
        for (const [a, b] of edges) {
          const next = a === station ? b : b === station ? a : undefined;
          if (next !== undefined && !previous.has(next)) {
            previous.set(next, station);
            queue.push(next);
          }
        }
      }
      if (!previous.has(end)) return null;
      const path: string[] = [];
      for (
        let station: string | null = end;
        station !== null;
        station = previous.get(station) ?? null
      )
        path.push(station);
      return path.reverse();
    };
    const path = findPath();
    if (!path) return { connections: [], incomplete: true };
    for (let step = 1; step < path.length; step++)
      connections.push([path[step - 1], path[step]]);
  }
  return { connections, incomplete: false };
}
