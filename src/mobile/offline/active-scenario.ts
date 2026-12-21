// No react-native imports here, so the unit tests can import this file.
// The one place the steward app fetches the active scenario (#157), so the
// offline copy (MET-A-005) can wrap it.
import { FormatError, HttpError, getJson } from "../../shared/http/client";
import { isLineGroup } from "../../shared/auth/line-groups";
import type { Scenario, TrackSegment } from "../../shared/types/v1/scenario";
import type { ScenarioState } from "../../shared/types/v1/scenario-state";

// The types are generated from contracts/v1 (npm run generate:types), so the
// contract stays the single source of truth.
export type { ScenarioState, TrackSegment };
export type ScenarioDefinition = Scenario;
export type Deployment = ScenarioState["deployments"][number];
export type ScenarioVersion = Scenario["versions"][number];
export type OperatingPattern =
  ScenarioVersion["operatingPlan"]["patterns"][number];
export type SnapshotOperatingPattern = Pick<
  OperatingPattern,
  "operationType" | "routeCode" | "trackNumber" | "did" | "route" | "color"
>;
export type StationRequirement = ScenarioVersion["stationRequirements"][number];
export type PassengerInformation = NonNullable<
  ScenarioVersion["passengerInformation"]
>[number];

export type ActiveScenario =
  | { active: false }
  | { active: true; state: ScenarioState; scenario: ScenarioDefinition };

function isDeployment(data: unknown): data is Deployment {
  if (typeof data !== "object" || data === null) return false;
  const { status, fulfills } = data as Record<string, unknown>;
  return (
    (status === "UNMANNED" ||
      status === "PENDING" ||
      status === "MANNED" ||
      status === "TASK_DONE" ||
      status === "CHECKED_OUT") &&
    typeof fulfills === "string"
  );
}

export function isScenarioState(data: unknown): data is ScenarioState {
  if (typeof data !== "object" || data === null) return false;
  const state = data as Record<string, unknown>;
  return (
    Number.isInteger(state.activationId) &&
    (state.activationId as number) > 0 &&
    typeof state.scenarioId === "string" &&
    typeof state.startedAt === "string" &&
    (state.status === "ACTIVE" || state.status === "CLOSED") &&
    typeof state.actor === "string" &&
    Array.isArray(state.deployments) &&
    state.deployments.every(isDeployment)
  );
}

// The server answers null while no scenario is active.
const isScenarioStateOrNull = (data: unknown): data is ScenarioState | null =>
  data === null || isScenarioState(data);

export function isRecord(data: unknown): data is Record<string, unknown> {
  return typeof data === "object" && data !== null && !Array.isArray(data);
}

const HEX_COLOR = /^#[0-9A-Fa-f]{6}$/;

// Checked down to the fields kept in the offline copy and drawn on the map,
// so a malformed pattern is refused before it is saved or rendered.
export function isSnapshotOperatingPattern(
  data: unknown,
): data is SnapshotOperatingPattern {
  if (!isRecord(data)) return false;
  const { operationType, routeCode, trackNumber, did, route, color } = data;
  return (
    (operationType === "PENDULUM" || operationType === "ROUNDTRIP") &&
    typeof routeCode === "string" &&
    Number.isInteger(trackNumber) &&
    typeof did === "string" &&
    Array.isArray(route) &&
    route.every(isRecord) &&
    (color === undefined ||
      (typeof color === "string" && HEX_COLOR.test(color)))
  );
}

export function isOperatingPattern(data: unknown): data is OperatingPattern {
  if (!isRecord(data)) return false;
  const { maximumTrains } = data;
  return (
    isSnapshotOperatingPattern(data) &&
    typeof maximumTrains === "number" &&
    Number.isInteger(maximumTrains) &&
    maximumTrains >= 0
  );
}

// Checked down to the fields the steward view renders, so a malformed entry
// is refused here instead of being saved and crashing the view.
export function isStationRequirement(
  data: unknown,
): data is StationRequirement {
  if (!isRecord(data)) return false;
  const { station, placement, minimumStaffing, activeDuring, actions } = data;
  return (
    typeof station === "string" &&
    typeof placement === "string" &&
    typeof minimumStaffing === "number" &&
    (activeDuring === undefined ||
      (Array.isArray(activeDuring) &&
        activeDuring.every(
          (window) =>
            isRecord(window) &&
            typeof window.dayPattern === "string" &&
            typeof window.startTime === "string" &&
            typeof window.endTime === "string",
        ))) &&
    (actions === undefined ||
      (Array.isArray(actions) &&
        actions.every(
          (action) =>
            isRecord(action) &&
            typeof action.sequence === "number" &&
            typeof action.instruction === "string",
        )))
  );
}

// The steward view renders the message, so a malformed entry is refused here
// instead of being saved and crashing the view.
export function isPassengerInformation(
  data: unknown,
): data is PassengerInformation {
  if (!isRecord(data)) return false;
  const { channel, language, message } = data;
  return (
    (channel === "PA" || channel === "PID") &&
    typeof language === "string" &&
    typeof message === "string"
  );
}

function isScenarioVersion(data: unknown): data is ScenarioVersion {
  if (!isRecord(data)) return false;
  return (
    typeof data.version === "string" &&
    typeof data.revision === "string" &&
    isRecord(data.operatingPlan) &&
    Array.isArray(data.operatingPlan.patterns) &&
    data.operatingPlan.patterns.every(isOperatingPattern) &&
    Array.isArray(data.stationRequirements) &&
    data.stationRequirements.every(isStationRequirement) &&
    (data.passengerInformation === undefined ||
      (Array.isArray(data.passengerInformation) &&
        data.passengerInformation.every(isPassengerInformation)))
  );
}

export function isScenarioDefinition(
  data: unknown,
): data is ScenarioDefinition {
  if (!isRecord(data)) return false;
  return (
    typeof data.scenarioId === "string" &&
    typeof data.name === "string" &&
    isLineGroup(data.lineGroup) &&
    typeof data.currentVersion === "string" &&
    Array.isArray(data.versions) &&
    data.versions.every(isScenarioVersion)
  );
}

// Fetches the active scenario state and, only if a scenario is active, its
// definition. No crisis means nothing more is fetched.
export async function loadActiveScenario(
  apiBaseUrl: string,
  token: string,
  fetchImpl: typeof fetch = fetch,
): Promise<ActiveScenario> {
  for (let attempt = 0; attempt < 2; attempt++) {
    const state = await getJson(
      apiBaseUrl,
      "/api/v1/scenario-state",
      token,
      isScenarioStateOrNull,
      fetchImpl,
    );
    if (state === null || state.status !== "ACTIVE") {
      return { active: false };
    }
    let scenario: ScenarioDefinition;
    try {
      scenario = await getJson(
        apiBaseUrl,
        `/api/v1/scenarios/${encodeURIComponent(state.scenarioId)}?activationId=${state.activationId}`,
        token,
        isScenarioDefinition,
        fetchImpl,
      );
    } catch (error) {
      // An activation may be stood down between the state and scenario reads.
      if (attempt === 0 && error instanceof HttpError && error.status === 404) {
        continue;
      }
      throw error;
    }
    // State and scenario are saved together as the offline copy, so another
    // scenario must not end up under this activation.
    if (scenario.scenarioId !== state.scenarioId) {
      throw new FormatError(
        "a scenario whose id does not match scenario-state",
      );
    }
    // Without its current version there is nothing for the steward to read, and
    // saving it would replace a good copy with an empty one.
    if (
      !scenario.versions.some(
        (version) => version.version === scenario.currentVersion,
      )
    ) {
      throw new FormatError("a scenario without its current version");
    }
    return { active: true, state, scenario };
  }
  throw new Error("Could not load the active scenario");
}
