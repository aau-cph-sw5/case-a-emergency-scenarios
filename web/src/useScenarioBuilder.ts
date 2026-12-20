import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { areaAroundStations } from "../../shared/scenario/affected-stations";
import {
  connectionKey,
  resolveSelectedStops,
  resolveSimpleStops,
  resolveStops,
} from "../../shared/network/network";
import { useNetwork } from "./data/useNetwork";
import {
  clearScenarioDraft,
  readScenarioDraft,
  writeScenarioDraft,
  type ScenarioDraft,
} from "./admin-draft";
import { ApiError, postJson, userMessage } from "./get-json";
import {
  validStaffingDays,
  type StationStaffing,
} from "./components/ScenarioStaffing";
import {
  groupLines,
  coverageCandidates,
  groupCrossovers,
  groupStations,
  roundtripTurnbacks,
  type Route,
} from "./admin-routes";
import { selectTurnbacks } from "../../shared/network/turnbacks";
import { fetchScenario, fetchScenarioVersion } from "./scenarios";
import { routeColors } from "./admin-line-colors";
import type { LineGroupLabel } from "../../shared/auth/line-groups";

type AdminView =
  "home" | "scenarios" | "group" | "editor" | "staffing" | "complete";

class ScenarioOpenError extends Error {}

function scenarioSnapshot(
  scenarioId: string,
  name: string,
  routes: Route[],
  staffing: StationStaffing[],
): string {
  return JSON.stringify({
    scenarioId,
    name,
    routes: routes.map(
      ({
        from,
        to,
        type,
        track,
        did,
        color,
        maximumTrains,
        stations,
        stops,
      }) => ({
        from,
        to,
        type,
        track,
        did,
        color,
        maximumTrains,
        stations,
        stops: stops ?? stations,
      }),
    ),
    staffing: staffing.map(
      ({ station, placement, minimumStaffing, tasks, windows }) => ({
        station,
        placement,
        minimumStaffing,
        tasks: tasks.map(({ instruction }) => instruction),
        windows: (windows ?? []).map(({ dayPattern, startTime, endTime }) => ({
          dayPattern,
          startTime,
          endTime,
        })),
      }),
    ),
  });
}

function isCreatedScenario(
  value: unknown,
): value is { scenarioId: string; version?: string } {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as { scenarioId?: unknown }).scenarioId === "string" &&
    ((value as { version?: unknown }).version === undefined ||
      typeof (value as { version?: unknown }).version === "string")
  );
}

function readAdminLocation(): {
  view: AdminView;
  lineGroup?: LineGroupLabel;
  editingLine?: boolean;
} {
  const path = window.location.pathname.replace(/\/$/, "");
  if (path === "/admin/scenarios") return { view: "scenarios" };
  if (path === "/admin/scenarios/new") return { view: "group" };
  const match = /^\/admin\/scenarios\/(?:new|editor)\/(M1_M2|M3_M4)$/.exec(
    path,
  );
  if (!match) return { view: "home" };
  return {
    view: "editor",
    lineGroup: match[1] === "M1_M2" ? "M1/M2" : "M3/M4",
    editingLine:
      new URLSearchParams(window.location.search).get("line") === "new",
  };
}

export function useScenarioBuilder(token: string) {
  const {
    network,
    error: networkError,
    retry: retryNetwork,
  } = useNetwork(token);
  const [initialDraft] = useState(() => {
    const draft = readScenarioDraft(token);
    const location = readAdminLocation();
    return location.view === "home" ||
      location.view === "scenarios" ||
      (location.lineGroup && draft?.lineGroup !== location.lineGroup)
      ? null
      : draft;
  });
  const [view, setView] = useState<AdminView>(() => {
    const location = readAdminLocation();
    return location.view === "editor" &&
      !location.editingLine &&
      initialDraft?.view === "staffing"
      ? "staffing"
      : location.view;
  });
  const [lineGroup, setLineGroup] = useState<LineGroupLabel>(
    () => readAdminLocation().lineGroup ?? initialDraft?.lineGroup ?? "M1/M2",
  );
  const [scenarioId, setScenarioId] = useState(
    () => initialDraft?.scenarioId ?? "",
  );
  const [scenarioName, setScenarioName] = useState(
    () => initialDraft?.scenarioName ?? "",
  );
  const [routes, setRoutes] = useState<Route[]>(
    () => initialDraft?.routes ?? [],
  );
  const [staffing, setStaffing] = useState<StationStaffing[]>(
    () => initialDraft?.staffing ?? [],
  );
  const [edit, setEdit] = useState<ScenarioDraft["edit"]>(
    () => initialDraft?.edit,
  );
  const [editError, setEditError] = useState<string | null>(null);
  const [loadingEdit, setLoadingEdit] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [createdId, setCreatedId] = useState("");
  const [createdVersion, setCreatedVersion] = useState<string | undefined>();
  const savingRef = useRef(false);
  const [editingLine, setEditingLine] = useState(
    () => readAdminLocation().editingLine ?? initialDraft?.editingLine ?? false,
  );
  const [editingRouteId, setEditingRouteId] = useState<number | null>(
    () => initialDraft?.editingRouteId ?? null,
  );
  const [from, setFrom] = useState(() => initialDraft?.from ?? "");
  const [to, setTo] = useState(() => initialDraft?.to ?? "");
  const [selectedStops, setSelectedStops] = useState<string[]>(
    () =>
      initialDraft?.selectedStops ??
      [initialDraft?.from, initialDraft?.to].filter(
        (station): station is string => Boolean(station),
      ),
  );
  const [manualType, setManualType] = useState<"PENDULUM" | "ROUNDTRIP" | null>(
    () => initialDraft?.manualType ?? null,
  );
  const [track, setTrack] = useState<1 | 2>(() => initialDraft?.track ?? 1);
  const [lineColor, setLineColor] = useState<string>(
    () => initialDraft?.lineColor ?? routeColors[0],
  );
  const [did, setDid] = useState(() => initialDraft?.did ?? "");
  const [maximumTrains, setMaximumTrains] = useState(
    () => initialDraft?.maximumTrains ?? "",
  );
  const [pathIndex, setPathIndex] = useState(
    () => initialDraft?.pathIndex ?? 0,
  );
  const nextIdRef = useRef(
    Math.max(-1, ...(initialDraft?.routes ?? []).map((route) => route.id)) + 1,
  );
  const currentUrlRef = useRef(window.location.href);
  const draftRoute =
    editingRouteId === null
      ? undefined
      : routes.find((route) => route.id === editingRouteId);
  const lineDraftChanged =
    editingLine &&
    (draftRoute
      ? from !== draftRoute.from ||
        to !== draftRoute.to ||
        JSON.stringify(selectedStops) !==
          JSON.stringify(draftRoute.stops ?? draftRoute.stations) ||
        manualType !== draftRoute.type ||
        (draftRoute.type === "PENDULUM" && track !== draftRoute.track) ||
        lineColor !== draftRoute.color ||
        did !== draftRoute.did ||
        maximumTrains !== String(draftRoute.maximumTrains) ||
        pathIndex !== 0
      : Boolean(
          from ||
          to ||
          selectedStops.length ||
          did ||
          maximumTrains ||
          manualType !== null ||
          track !== 1 ||
          lineColor !== routeColors[routes.length % routeColors.length] ||
          pathIndex !== 0,
        ));
  const scenarioChanged = edit
    ? edit.baseline === undefined ||
      scenarioSnapshot(scenarioId, scenarioName, routes, staffing) !==
        edit.baseline
    : Boolean(scenarioId || scenarioName || routes.length || staffing.length);
  const hasUnsavedChanges =
    view !== "home" &&
    view !== "complete" &&
    (scenarioChanged || lineDraftChanged);
  const [pendingDiscard, setPendingDiscard] = useState<{
    onConfirm: () => void;
    onCancel?: () => void;
  } | null>(null);
  const confirmDiscard = useCallback(
    (onConfirm: () => void, onCancel?: () => void) => {
      if (!hasUnsavedChanges) {
        onConfirm();
        return;
      }
      setPendingDiscard({ onConfirm, onCancel });
    },
    [hasUnsavedChanges],
  );
  function answerDiscard(leave: boolean) {
    const pending = pendingDiscard;
    setPendingDiscard(null);
    if (leave) pending?.onConfirm();
    else pending?.onCancel?.();
  }
  useEffect(() => {
    if (view !== "editor" && view !== "staffing") return;
    writeScenarioDraft(token, {
      lineGroup,
      view,
      editingLine,
      editingRouteId,
      scenarioId,
      scenarioName,
      edit,
      routes,
      staffing,
      selectedStops,
      from,
      to,
      manualType,
      track,
      lineColor,
      did,
      maximumTrains,
      pathIndex,
    });
  }, [
    token,
    lineGroup,
    view,
    editingLine,
    editingRouteId,
    scenarioId,
    scenarioName,
    edit,
    routes,
    staffing,
    selectedStops,
    from,
    to,
    manualType,
    track,
    lineColor,
    did,
    maximumTrains,
    pathIndex,
  ]);

  const discardDraft = useCallback(() => {
    clearScenarioDraft(token);
    setEdit(undefined);
    setScenarioId("");
    setScenarioName("");
    setRoutes([]);
    setStaffing([]);
    setSaveError(null);
    setEditingRouteId(null);
    setFrom("");
    setTo("");
    setSelectedStops([]);
    setManualType(null);
    setTrack(1);
    setLineColor(routeColors[0]);
    setDid("");
    setMaximumTrains("");
    setPathIndex(0);
    nextIdRef.current = 0;
  }, [token]);

  useEffect(() => {
    if (view === "home") clearScenarioDraft(token);
  }, [view, token]);

  useEffect(() => {
    const onPopState = () => {
      const location = readAdminLocation();
      const leavingDraft =
        location.view === "home" ||
        location.view === "scenarios" ||
        (location.view === "group" &&
          (view === "editor" || view === "staffing"));
      const proceed = () => {
        currentUrlRef.current = window.location.href;
        if (leavingDraft) discardDraft();
        if (location.lineGroup && location.lineGroup !== lineGroup) {
          setLineGroup(location.lineGroup);
          setRoutes([]);
          setStaffing([]);
          setFrom("");
          setTo("");
          setSelectedStops([]);
          setPathIndex(0);
        }
        setEditingLine(location.editingLine ?? false);
        setView(location.view);
      };
      if (!leavingDraft) return proceed();
      confirmDiscard(proceed, () =>
        window.history.pushState(null, "", currentUrlRef.current),
      );
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [lineGroup, discardDraft, confirmDiscard, view]);
  const lines = network?.lines ?? [];
  const baseLines = groupLines(lineGroup, lines);
  const turnbackSegments = network?.segments.filter(
    (segment) =>
      !(edit?.coveredSegments ?? []).some(
        (covered) =>
          covered.trackNumber === segment.trackNumber &&
          connectionKey(covered.stationA, covered.stationB) ===
            connectionKey(segment.stationA, segment.stationB),
      ),
  );
  const stationPositions = network?.positions ?? {};
  const stations = groupStations(lineGroup, lines);
  const mapViewBox = areaAroundStations(
    stations,
    90,
    (station) => stationPositions[station],
  );
  const m3Edges = lines.find((line) => line.name === "M3")?.connections ?? [];
  const ringOrder = m3Edges.map(([station]) => station);
  // The stations from one ring station to the next, always the way the ring
  // runs. A shortest route would cut back through the stations already picked
  // on the last leg back to the start, so a ring picked by a few stations
  // could never be closed.
  function ringLeg(from: string, to: string): string[] {
    const first = ringOrder.indexOf(from);
    const steps =
      (ringOrder.indexOf(to) - first + ringOrder.length) % ringOrder.length;
    return Array.from(
      { length: steps + 1 },
      (_, step) => ringOrder[(first + step) % ringOrder.length],
    );
  }
  function selectedPath(
    trackNumber: 1 | 2 | 12,
    stops = selectedStops,
  ): string[] | undefined {
    if (stops.length < 2) return undefined;
    const closedRing =
      lineGroup === "M3/M4" &&
      trackNumber === 12 &&
      stops.length > 3 &&
      stops[0] === stops.at(-1) &&
      stops.every((station) => ringOrder.includes(station));
    if (closedRing) {
      const route: string[] = [stops[0]];
      for (let i = 1; i < stops.length; i++) {
        route.push(...ringLeg(stops[i - 1], stops[i]).slice(1));
      }
      return route;
    }
    const result = resolveSimpleStops(
      stops,
      baseLines,
      network?.segments ?? [],
      trackNumber === 12 ? [1, 2] : [trackNumber],
    );
    return result.incomplete
      ? undefined
      : [stops[0], ...result.connections.map(([, station]) => station)];
  }
  const roundtripPath = selectedPath(12);
  const isFullRing = (route: string[] | undefined) =>
    Boolean(
      route &&
      route.length === m3Edges.length + 1 &&
      route[0] === route.at(-1) &&
      new Set(route.slice(0, -1)).size === m3Edges.length &&
      route
        .slice(1)
        .every((station, index) =>
          m3Edges.some(
            ([a, b]) =>
              (a === route[index] && b === station) ||
              (b === route[index] && a === station),
          ),
        ),
    );
  const ringClosed = isFullRing(roundtripPath);
  const ringStart = ringOrder.indexOf(selectedStops[0]);
  const ringSelection =
    ringStart < 0
      ? []
      : [
          ...ringOrder.slice(ringStart),
          ...ringOrder.slice(0, ringStart),
        ].filter((station) => selectedStops.includes(station));
  const ringStops = ringSelection.length
    ? [...ringSelection, ringSelection[0]]
    : [];
  const canCloseRing =
    lineGroup === "M3/M4" &&
    selectedStops.length > 2 &&
    selectedStops[0] !== selectedStops.at(-1) &&
    ringSelection.length === selectedStops.length;
  const roundtripTurn = roundtripTurnbacks(
    lineGroup,
    roundtripPath ?? [],
    baseLines,
    turnbackSegments,
  );
  const validRoundtrip = Boolean(
    roundtripPath && (ringClosed || (roundtripTurn.start && roundtripTurn.end)),
  );
  const type =
    manualType ??
    (selectedStops.length < 2 || validRoundtrip ? "ROUNDTRIP" : "PENDULUM");
  const chosenPath = type === "ROUNDTRIP" ? roundtripPath : selectedPath(track);
  const choices = chosenPath ? [chosenPath] : [];
  const routeRepeatsStations =
    selectedStops.length > 1 &&
    !chosenPath &&
    !resolveStops(
      selectedStops,
      baseLines,
      network?.segments ?? [],
      type === "ROUNDTRIP" ? [1, 2] : [track],
    ).incomplete;
  const ringStations =
    lines
      .find((line) => line.name === "M3")
      ?.connections.map(([station]) => station) ?? [];
  const fixedRoute =
    edit && editingRouteId !== null
      ? routes.find((route) => route.id === editingRouteId)
      : undefined;
  const path = fixedRoute?.stations ?? choices[pathIndex];
  const selectedRoute =
    editingRouteId === null
      ? undefined
      : routes.find((route) => route.id === editingRouteId);
  const lineHasChanges =
    !selectedRoute ||
    from !== selectedRoute.from ||
    to !== selectedRoute.to ||
    type !== selectedRoute.type ||
    (type === "PENDULUM" && track !== selectedRoute.track) ||
    did !== selectedRoute.did ||
    lineColor !== selectedRoute.color ||
    maximumTrains !== String(selectedRoute.maximumTrains) ||
    JSON.stringify(selectedStops) !==
      JSON.stringify(selectedRoute.stops ?? selectedRoute.stations) ||
    JSON.stringify(path) !== JSON.stringify(selectedRoute.stations);

  const coverage = coverageCandidates(
    lineGroup,
    lines,
    network?.segments ?? [],
    routes,
  );
  const turnbacks = roundtripTurnbacks(
    lineGroup,
    path ?? [],
    baseLines,
    turnbackSegments,
  );
  const roundtripAllowed = ringClosed || (turnbacks.start && turnbacks.end);
  const visibleRoutes = routes.filter(
    (route) => !editingLine || route.id !== editingRouteId,
  );
  const mapStops = [
    ...new Set(
      editingLine
        ? selectedStops
        : visibleRoutes.flatMap((route) => route.stops ?? route.stations),
    ),
  ];
  const preview = editingLine && path ? path : null;
  const backgroundLines = baseLines.map((line) => ({
    ...line,
    tracks: [1, 2],
  }));
  const backgroundColors = Object.fromEntries(
    baseLines.map((line) => [line.name, "#d8dddd"]),
  );
  const mapLines = [
    ...baseLines.map(({ name, connections }) => ({
      name,
      connections,
      tracks: [] as number[],
    })),
    ...visibleRoutes.map((route) => ({
      name: `route-${route.id}`,
      tracks: route.track === 12 ? [1, 2] : [route.track],
      connections: route.stations
        .slice(1)
        .map((station, index): [string, string] => [
          route.stations[index],
          station,
        ]),
    })),
    ...(preview
      ? [
          {
            name: "preview",
            tracks: type === "ROUNDTRIP" ? [1, 2] : [track],
            connections: preview
              .slice(1)
              .map((station, index): [string, string] => [
                preview[index],
                station,
              ]),
          },
        ]
      : []),
  ];
  const colors = Object.fromEntries([
    ...visibleRoutes.map((route) => [`route-${route.id}`, route.color]),
    ...(preview ? [["preview", lineColor]] : []),
  ]);
  const mapTurnbackExtensions: {
    from: string;
    toward: string;
    color: string;
  }[] = [];
  const turnbackColors = new Map<string, string>();
  function markTurnbacks(stations: string[], color: string) {
    const selected = selectTurnbacks(
      lineGroup,
      stations,
      baseLines,
      turnbackSegments,
    );
    for (const turn of [selected.start, selected.end]) {
      if (!turn) continue;
      turnbackColors.set(connectionKey(...turn.crossover.between), color);
      if (
        turn.extension &&
        !mapTurnbackExtensions.some(
          (item) =>
            item.from === turn.extension![0] &&
            item.toward === turn.extension![1] &&
            item.color === color,
        )
      )
        mapTurnbackExtensions.push({
          from: turn.extension[0],
          toward: turn.extension[1],
          color,
        });
    }
  }
  visibleRoutes.forEach((route) => {
    if (route.type === "ROUNDTRIP" && !route.displayIncomplete)
      markTurnbacks(route.stations, route.color);
  });
  if (preview && type === "ROUNDTRIP" && !fixedRoute?.displayIncomplete)
    markTurnbacks(preview, lineColor);
  const mapCrossovers = groupCrossovers(lineGroup).map((crossover) => ({
    stationA: crossover.between[0],
    stationB: crossover.between[1],
    color: turnbackColors.get(connectionKey(...crossover.between)) ?? "#252a2c",
  }));

  function navigate(
    nextView: AdminView,
    group?: LineGroupLabel,
    editing = false,
  ) {
    const url = new URL(window.location.href);
    const leavingDraft =
      nextView === "home" ||
      nextView === "scenarios" ||
      (nextView === "group" && (view === "editor" || view === "staffing"));
    const go = () => {
      url.pathname =
        nextView === "home"
          ? "/admin"
          : nextView === "scenarios"
            ? "/admin/scenarios"
            : nextView === "editor" && group
              ? `/admin/scenarios/editor/${group.replace("/", "_")}`
              : "/admin/scenarios/new";
      url.searchParams.delete("admin");
      url.searchParams.delete("lineGroup");
      if (nextView === "editor" && editing) url.searchParams.set("line", "new");
      else url.searchParams.delete("line");
      window.history.pushState(null, "", url);
      currentUrlRef.current = url.href;
      setView(nextView);
      setEditingLine(editing);
    };
    if (leavingDraft) {
      confirmDiscard(() => {
        discardDraft();
        go();
      });
    } else go();
  }

  async function beginEdit(id: string, versionId?: number) {
    if (!network || network.incomplete || loadingEdit) {
      setEditError("Metronetværket er ikke klar. Prøv igen.");
      return;
    }
    setLoadingEdit(true);
    setEditError(null);
    try {
      const scenario = await fetchScenario(token, id);
      const source =
        versionId === undefined
          ? scenario
          : await fetchScenarioVersion(token, id, versionId);
      const version = source.versions.find(
        (item) => item.version === source.currentVersion,
      );
      if (!version)
        throw new ScenarioOpenError(
          "Scenariets aktuelle version blev ikke fundet.",
        );
      const group: LineGroupLabel =
        scenario.lineGroup === "M1_M2" ? "M1/M2" : "M3/M4";
      const groupNetwork = groupLines(group, network.lines);
      const loadedRoutes: Route[] = version.operatingPlan.patterns.map(
        (pattern, index) => {
          const stops = [...pattern.route]
            .sort((a, b) => Number(a.sequence) - Number(b.sequence))
            .map((item) => item.station as string);
          if (
            stops.length < 2 ||
            stops.some((stop) => typeof stop !== "string")
          )
            throw new ScenarioOpenError(
              `Linje ${index + 1} har ikke mindst to gyldige stationer.`,
            );
          if (![1, 2, 12].includes(pattern.trackNumber))
            throw new ScenarioOpenError(
              `Linje ${index + 1} bruger et spor, som ikke understøttes i redigeringen.`,
            );
          const tracks =
            pattern.trackNumber === 12 ? [1, 2] : [pattern.trackNumber];
          const resolved = resolveStops(
            stops,
            groupNetwork,
            network.segments,
            tracks,
          );
          const displayIncomplete =
            resolved.incomplete || !resolved.connections.length;
          let display = resolved;
          // Only draw a connected prefix. Never bridge over an unknown point or
          // infer a turnback at the last known station of an incomplete route.
          if (displayIncomplete) {
            for (let count = stops.length - 1; count >= 2; count--) {
              const candidate = resolveStops(
                stops.slice(0, count),
                groupNetwork,
                network.segments,
                tracks,
              );
              if (!candidate.incomplete && candidate.connections.length) {
                display = candidate;
                break;
              }
            }
          }
          const stations =
            display.incomplete || !display.connections.length
              ? []
              : [
                  stops[0],
                  ...display.connections.map(([, station]) => station),
                ];
          return {
            id: index,
            from: stops[0],
            to: stops.at(-1)!,
            type: pattern.operationType,
            track: pattern.trackNumber as 1 | 2 | 12,
            did: pattern.did,
            color: pattern.color ?? routeColors[index % routeColors.length],
            maximumTrains: pattern.maximumTrains,
            stations,
            stops,
            displayIncomplete,
          };
        },
      );
      const loadedStaffing = version.stationRequirements.map((item) => ({
        station: item.station,
        placement: item.placement,
        minimumStaffing: item.minimumStaffing,
        tasks: (item.actions ?? []).map((action, index) => ({
          id: index,
          instruction: action.instruction,
        })),
        windows: (item.activeDuring ?? []).map((window, index) => ({
          id: index,
          ...window,
          originalDayPattern: window.dayPattern,
        })),
      }));
      setLineGroup(group);
      setScenarioId(scenario.scenarioId);
      setScenarioName(scenario.name);
      setRoutes(loadedRoutes);
      setStaffing(loadedStaffing);
      setEdit({
        scenarioId: scenario.scenarioId,
        expectedVersion: scenario.currentVersion,
        sourceVersion: source.currentVersion,
        ...(versionId !== undefined && { sourceVersionId: versionId }),
        coveredSegments: scenario.covers ?? [],
        baseline: scenarioSnapshot(
          scenario.scenarioId,
          scenario.name,
          loadedRoutes,
          loadedStaffing,
        ),
      });
      nextIdRef.current = loadedRoutes.length;
      navigate("editor", group);
    } catch (error) {
      setEditError(
        error instanceof ScenarioOpenError
          ? error.message
          : error instanceof ApiError
            ? userMessage(error)
            : "Scenariet kunne ikke åbnes. Kontrollér forbindelsen og prøv igen.",
      );
    } finally {
      setLoadingEdit(false);
    }
  }

  function selectGroup(group: LineGroupLabel) {
    if (group !== lineGroup) {
      setRoutes([]);
      setStaffing([]);
    }
    setLineGroup(group);
    setFrom("");
    setTo("");
    setSelectedStops([]);
    setPathIndex(0);
    navigate("editor", group);
  }

  function resetLineDraft() {
    setEditingRouteId(null);
    setFrom("");
    setTo("");
    setSelectedStops([]);
    setManualType(null);
    setTrack(1);
    setLineColor(routeColors[routes.length % routeColors.length]);
    setDid("");
    setMaximumTrains("");
    setPathIndex(0);
  }

  function startLine(station?: string) {
    resetLineDraft();
    if (station) {
      setFrom(station);
      setSelectedStops([station]);
    }
    navigate("editor", lineGroup, true);
  }

  function editLine(route: Route) {
    setEditingRouteId(route.id);
    const stops = route.stops ?? route.stations;
    const closed = stops.length > 1 && stops[0] === stops.at(-1);
    const path = closed
      ? undefined
      : resolveSelectedStops(
          stops,
          baseLines,
          network?.segments ?? [],
          route.type === "ROUNDTRIP" ? [1, 2] : [route.track],
        );
    const ordered = edit
      ? stops
      : path
        ? path.filter((stop) => stops.includes(stop))
        : stops;
    setFrom(ordered[0] ?? "");
    setTo(ordered.length > 1 ? ordered.at(-1)! : "");
    setSelectedStops(ordered);
    setManualType(route.type);
    setTrack(route.track === 2 ? 2 : 1);
    setLineColor(route.color);
    setDid(route.did);
    setMaximumTrains(String(route.maximumTrains));
    setPathIndex(0);
    navigate("editor", lineGroup, true);
  }

  function updateSelectedStops(stops: string[], routeChanged = true) {
    let orderedStops = stops;
    if (
      routeChanged &&
      manualType === "ROUNDTRIP" &&
      stops.length > 1 &&
      (stops.length !== selectedStops.length ||
        stops.some((stop, index) => stop !== selectedStops[index]))
    ) {
      const path = selectedPath(12, stops);
      const turns = roundtripTurnbacks(
        lineGroup,
        path ?? [],
        baseLines,
        turnbackSegments,
      );
      if (!path || (!isFullRing(path) && !(turns.start && turns.end))) {
        setManualType(null);
        const singleTrackPath = resolveSelectedStops(
          stops,
          baseLines,
          network?.segments ?? [],
          [track],
        );
        if (singleTrackPath)
          orderedStops = singleTrackPath.filter((stop) => stops.includes(stop));
      }
    }
    setSelectedStops(orderedStops);
    setFrom(orderedStops[0] ?? "");
    setTo(orderedStops.length > 1 ? orderedStops.at(-1)! : "");
    setPathIndex(0);
  }

  function clearSelectedStops() {
    updateSelectedStops([]);
  }

  function reorderStopsForTracks(tracks: number[]) {
    if (selectedStops.length < 2 || selectedStops[0] === selectedStops.at(-1)) {
      setPathIndex(0);
      return;
    }
    const path = resolveSelectedStops(
      selectedStops,
      baseLines,
      network?.segments ?? [],
      tracks,
    );
    if (path) {
      updateSelectedStops(
        path.filter((stop) => selectedStops.includes(stop)),
        false,
      );
    } else {
      setPathIndex(0);
    }
  }

  function changeOperationType(operation: "PENDULUM" | "ROUNDTRIP") {
    setManualType(operation);
    reorderStopsForTracks(operation === "ROUNDTRIP" ? [1, 2] : [track]);
  }

  function changeTrack(nextTrack: 1 | 2) {
    setTrack(nextTrack);
    reorderStopsForTracks([nextTrack]);
  }

  function selectStation(station: string) {
    if (!editingLine) {
      startLine(station);
      return;
    }
    const stops =
      selectedStops.length > 1 && selectedStops[0] === selectedStops.at(-1)
        ? selectedStops.slice(0, -1)
        : selectedStops;
    const next = stops.includes(station)
      ? stops.filter((item) => item !== station)
      : [...stops, station];
    if (ringClosed && ringOrder.includes(station) && next.length >= 3) {
      const start = next.includes(stops[0]) ? stops[0] : next[0];
      const startIndex = ringOrder.indexOf(start);
      const ordered = [
        ...ringOrder.slice(startIndex),
        ...ringOrder.slice(0, startIndex),
      ].filter((item) => next.includes(item));
      const closed = [...ordered, ordered[0]];
      if (isFullRing(selectedPath(12, closed))) {
        setSelectedStops(closed);
        setFrom(closed[0]);
        setTo(closed[0]);
        setPathIndex(0);
        return;
      }
    }
    if (next.length > 1) {
      const findPath = (tracks: number[]) =>
        resolveSelectedStops(next, baseLines, network?.segments ?? [], tracks);
      const best =
        findPath(type === "ROUNDTRIP" ? [1, 2] : [track]) ??
        (manualType === null ? findPath([track]) : undefined);
      if (best) {
        updateSelectedStops(best.filter((stop) => next.includes(stop)));
        return;
      }
    }
    updateSelectedStops(next);
  }

  function addLine(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const stations = fixedRoute?.stations ?? choices[pathIndex];
    const maxTrains = Number(maximumTrains);
    if (
      !stations ||
      !did.trim() ||
      maximumTrains === "" ||
      !Number.isInteger(maxTrains) ||
      maxTrains < 0 ||
      maxTrains > 2147483647 ||
      (!edit && type === "ROUNDTRIP" && !roundtripAllowed)
    )
      return;
    const id = editingRouteId ?? nextIdRef.current++;
    const updated = fixedRoute
      ? {
          ...fixedRoute,
          did: did.trim(),
          color: lineColor,
          maximumTrains: maxTrains,
        }
      : {
          id,
          from,
          to,
          type,
          track: type === "ROUNDTRIP" ? (12 as const) : track,
          did: did.trim(),
          color: lineColor,
          maximumTrains: maxTrains,
          stations,
          stops: selectedStops,
        };
    setRoutes((previous) =>
      editingRouteId === null
        ? [...previous, updated]
        : previous.map((route) =>
            route.id === editingRouteId ? updated : route,
          ),
    );
    resetLineDraft();
    navigate("editor", lineGroup);
  }

  async function saveScenario() {
    if (
      savingRef.current ||
      !network ||
      network.incomplete ||
      !scenarioId.trim() ||
      !scenarioName.trim() ||
      (!edit && routes.length === 0)
    )
      return;
    if (
      staffing.some((station) =>
        station.tasks.some((task) => !task.instruction.trim()),
      )
    ) {
      setSaveError("Udfyld eller fjern tomme opgaver før scenariet gemmes.");
      return;
    }
    if (
      staffing.some((station) =>
        (station.windows ?? []).some(
          (window) =>
            (!validStaffingDays(window.dayPattern) &&
              (!edit || window.dayPattern !== window.originalDayPattern)) ||
            !(
              edit
                ? /^([01]\d|2[0-3]):[0-5]\d$/
                : /^([01]\d|2[0-3]):(00|15|30|45)$/
            ).test(window.startTime) ||
            !(
              edit
                ? /^([01]\d|2[0-3]):[0-5]\d$/
                : /^([01]\d|2[0-3]):(00|15|30|45)$/
            ).test(window.endTime) ||
            window.startTime === window.endTime,
        ),
      )
    ) {
      setSaveError(
        "Vælg dage og forskellige tidspunkter i intervaller på 15 minutter.",
      );
      return;
    }
    savingRef.current = true;
    setSaving(true);
    setSaveError(null);
    try {
      const result = await postJson(
        edit
          ? `/api/v1/scenarios/${encodeURIComponent(edit.scenarioId)}/versions`
          : "/api/v1/scenarios",
        token,
        isCreatedScenario,
        edit
          ? {
              expectedVersion: edit.expectedVersion,
              ...(edit.sourceVersionId !== undefined && {
                sourceVersionId: edit.sourceVersionId,
              }),
              name: scenarioName.trim(),
              patterns: routes.map((route) => ({
                index: route.id,
                did: route.did,
                color: route.color,
                maximumTrains: route.maximumTrains,
              })),
              stationRequirements: staffing.map((station) => ({
                station: station.station,
                placement: station.placement.trim(),
                minimumStaffing: station.minimumStaffing,
                activeDuring: (station.windows ?? []).map((window) => ({
                  dayPattern: window.dayPattern.trim(),
                  startTime: window.startTime,
                  endTime: window.endTime,
                })),
                actions: station.tasks.map((task) => task.instruction.trim()),
              })),
            }
          : {
              scenarioId: scenarioId.trim(),
              name: scenarioName.trim(),
              lineGroup: lineGroup.replace("/", "_"),
              version: "1",
              revision: "1",
              patterns: routes.map((route) => ({
                operationType: route.type,
                trackNumber: route.track,
                did: route.did,
                color: route.color,
                maximumTrains: route.maximumTrains,
                stops: route.stops ?? route.stations,
              })),
              stationRequirements: staffing.map((station) => ({
                station: station.station,
                placement: station.placement.trim(),
                minimumStaffing: station.minimumStaffing,
                activeDuring: (station.windows ?? []).map((window) => ({
                  dayPattern: window.dayPattern.trim(),
                  startTime: window.startTime,
                  endTime: window.endTime,
                })),
                actions: station.tasks.map((task) => task.instruction.trim()),
              })),
              coveredSegmentIds: coverage
                .filter((segment) => !segment.used)
                .map((segment) => segment.id),
            },
      );
      clearScenarioDraft(token);
      setCreatedId(result.scenarioId);
      setCreatedVersion(result.version);
      setView("complete");
    } catch (error) {
      setSaveError(
        error instanceof ApiError &&
          error.status === 400 &&
          error.message === "Source version uses a different route or track."
          ? "Versionen kan ikke redigeres, fordi den har en anden rute eller et andet spor."
          : error instanceof ApiError && error.status === 409
            ? edit
              ? "Scenariet er blevet ændret. Åbn det igen og prøv på ny."
              : "Scenarie-ID findes allerede. Vælg et andet ID."
            : error instanceof ApiError && error.status === 400
              ? "Scenariet kunne ikke gemmes. Kontrollér linjer og bemanding, og prøv igen."
              : userMessage(error),
      );
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  function createAnother() {
    discardDraft();
    navigate("group");
  }

  return {
    network,
    networkError,
    retryNetwork,
    view,
    setView,
    lineGroup,
    scenarioId,
    setScenarioId,
    scenarioName,
    setScenarioName,
    routes,
    setRoutes,
    staffing,
    setStaffing,
    saving,
    saveError,
    createdId,
    createdVersion,
    edit,
    beginEdit,
    editError,
    loadingEdit,
    editingLine,
    editingRouteId,
    lineHasChanges,
    from,
    setFrom,
    to,
    setTo,
    selectedStops,
    setSelectedStops,
    setManualType,
    changeOperationType,
    track,
    changeTrack,
    lineColor,
    setLineColor,
    did,
    setDid,
    maximumTrains,
    setMaximumTrains,
    pathIndex,
    setPathIndex,
    baseLines,
    stationPositions,
    stations,
    mapViewBox,
    ringStops,
    canCloseRing,
    type,
    choices,
    path,
    routeRepeatsStations,
    ringStations,
    roundtripAllowed,
    backgroundLines,
    backgroundColors,
    mapLines,
    unshownRoutes: edit
      ? routes
          .filter(
            (route) => route.displayIncomplete || route.stations.length === 0,
          )
          .map((route) => route.id + 1)
      : [],
    colors,
    mapCrossovers,
    mapTurnbackExtensions,
    mapStops,
    turnbacks,
    discardDraft,
    confirmDiscard,
    pendingDiscard,
    answerDiscard,
    navigate,
    selectGroup,
    resetLineDraft,
    startLine,
    editLine,
    updateSelectedStops,
    clearSelectedStops,
    selectStation,
    addLine,
    saveScenario,
    createAnother,
  };
}
