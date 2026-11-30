import type { Db } from "../db/client.js";
import type { UpdateScenarioRequest } from "../../shared/types/v1/update-scenario-request.js";

export class ScenarioEditConflict extends Error {}
export class InvalidScenarioEdit extends Error {}
export class ScenarioVersionNotFound extends Error {}
export class ScenarioVersionRouteMismatch extends Error {}

async function nextVersion(db: Db, scenarioId: string): Promise<string> {
  const versions = await db<
    { version: string }[]
  >`SELECT version FROM scenario_versions WHERE scenario_id = ${scenarioId}`;
  const majors = versions.flatMap(({ version }) => {
    const match = /^(\d+)(?:\.\d+)*$/.exec(version.trim());
    return match ? [Number(match[1])] : [];
  });
  if (majors.some((major) => !Number.isSafeInteger(major)))
    throw new InvalidScenarioEdit("Cannot determine the next version.");
  const next = Math.max(0, ...majors) + 1;
  if (!Number.isSafeInteger(next))
    throw new InvalidScenarioEdit("Cannot determine the next version.");
  return String(next);
}

async function sameTopology(
  db: Db,
  firstId: number,
  secondId: number,
): Promise<boolean> {
  const topology = (versionId: number) => db<
    {
      operationType: string;
      routeCode: string;
      trackNumber: number;
      stops: number[];
    }[]
  >`
    SELECT op.operation_type, op.route_code, op.track_number,
      COALESCE((SELECT array_agg(ls.station_id ORDER BY ls.sequence) FROM line_stops ls WHERE ls.operating_pattern_id = op.id), ARRAY[]::int[]) AS stops
    FROM operating_patterns op WHERE op.scenario_version_id = ${versionId} ORDER BY op.id
  `;
  return (
    JSON.stringify(await topology(firstId)) ===
    JSON.stringify(await topology(secondId))
  );
}

export async function createEditedVersion(
  db: Db,
  scenarioId: string,
  input: UpdateScenarioRequest,
): Promise<string> {
  const [current] = await db<
    {
      id: number;
      version: string;
      lineGroup: string;
    }[]
  >`
    SELECT v.id, v.version, s.line_group FROM scenarios s
    JOIN scenario_versions v ON v.id = s.current_version_id
    WHERE s.scenario_id = ${scenarioId} AND s.deleted_at IS NULL FOR UPDATE OF s
  `;
  if (!current || current.version !== input.expectedVersion)
    throw new ScenarioEditConflict();
  const sourceId = input.sourceVersionId ?? current.id;
  const [source] = await db<
    { id: number; operatingPlanName: string | null }[]
  >`SELECT id, operating_plan_name FROM scenario_versions WHERE scenario_id = ${scenarioId} AND id = ${sourceId}`;
  if (!source) throw new InvalidScenarioEdit("Source version not found.");
  if (
    source.id !== current.id &&
    !(await sameTopology(db, source.id, current.id))
  )
    throw new InvalidScenarioEdit(
      "Source version uses a different route or track.",
    );
  const newVersion = await nextVersion(db, scenarioId);
  const patterns = await db<
    { id: number }[]
  >`SELECT id FROM operating_patterns WHERE scenario_version_id = ${source.id} ORDER BY id`;
  const stations = await db<{ id: number; code: string }[]>`
    SELECT s.id, s.code FROM stations s
    WHERE EXISTS (
      SELECT 1 FROM line_stops ls JOIN operating_patterns op ON op.id = ls.operating_pattern_id
      WHERE ls.station_id = s.id AND (
        (op.normal_line IN ('M1', 'M2') AND ${current.lineGroup} = 'M1_M2') OR
        (op.normal_line IN ('M3', 'M4') AND ${current.lineGroup} = 'M3_M4')
      )
    ) OR EXISTS (
      SELECT 1 FROM station_requirements r WHERE r.station_id = s.id AND r.scenario_version_id = ${source.id}
    )
  `;
  const stationIds = new Map(
    stations.map((station) => [station.code, station.id]),
  );
  if (
    input.patterns.length !== patterns.length ||
    new Set(input.patterns.map((item) => item.index)).size !==
      patterns.length ||
    input.patterns.some((item) => item.index >= patterns.length) ||
    new Set(input.stationRequirements.map((item) => item.station)).size !==
      input.stationRequirements.length ||
    input.stationRequirements.some(
      (item) =>
        !stationIds.has(item.station) ||
        (item.activeDuring ?? []).some(
          (window) => window.startTime === window.endTime,
        ),
    )
  )
    throw new InvalidScenarioEdit("Invalid staffing stations or times.");
  const [version] = await db<{ id: number }[]>`
    INSERT INTO scenario_versions (scenario_id, version, revision, operating_plan_name)
    VALUES (${scenarioId}, ${newVersion}, 'Edited', ${source.operatingPlanName}) RETURNING id
  `;
  for (const [index, pattern] of patterns.entries()) {
    const change = input.patterns.find((item) => item.index === index)!;
    const [copy] = await db<{ id: number }[]>`
      INSERT INTO operating_patterns (scenario_version_id, operation_type, route_code, track_number, maximum_trains, did, color, description)
      SELECT ${version.id}, operation_type, route_code, track_number, ${change.maximumTrains}, ${change.did.trim()}, ${change.color}, description
      FROM operating_patterns WHERE id = ${pattern.id} RETURNING id
    `;
    await db`INSERT INTO line_stops (operating_pattern_id, station_id, sequence) SELECT ${copy.id}, station_id, sequence FROM line_stops WHERE operating_pattern_id = ${pattern.id}`;
  }
  for (const requirement of input.stationRequirements) {
    const [created] = await db<{ id: number }[]>`
      INSERT INTO station_requirements (scenario_version_id, station_id, placement, minimum_staffing)
      VALUES (${version.id}, ${stationIds.get(requirement.station)!}, ${requirement.placement.trim()}, ${requirement.minimumStaffing}) RETURNING id
    `;
    for (const window of requirement.activeDuring ?? [])
      await db`INSERT INTO staffing_windows (station_requirement_id, day_pattern, start_time, end_time) VALUES (${created.id}, ${window.dayPattern.trim()}, ${window.startTime}, ${window.endTime})`;
    for (const [index, instruction] of requirement.actions.entries())
      await db`INSERT INTO actions (station_requirement_id, sequence, instruction) VALUES (${created.id}, ${index + 1}, ${instruction.trim()})`;
  }
  await db`INSERT INTO passenger_information (scenario_version_id, channel, language, message) SELECT ${version.id}, channel, language, message FROM passenger_information WHERE scenario_version_id = ${source.id}`;
  await db`UPDATE scenarios SET current_version_id = ${version.id}, name = ${input.name.trim()} WHERE scenario_id = ${scenarioId}`;
  return newVersion;
}

export async function markScenarioDeleted(
  db: Db,
  scenarioId: string,
): Promise<boolean> {
  const rows =
    await db`UPDATE scenarios SET deleted_at = clock_timestamp() WHERE scenario_id = ${scenarioId} AND deleted_at IS NULL RETURNING scenario_id`;
  return rows.length > 0;
}

export async function selectScenarioVersion(
  db: Db,
  scenarioId: string,
  sourceId: number,
  expectedVersion: string,
): Promise<string> {
  const [current] = await db<{ id: number; version: string }[]>`
    SELECT v.id, v.version FROM scenarios s JOIN scenario_versions v ON v.id = s.current_version_id
    WHERE s.scenario_id = ${scenarioId} AND s.deleted_at IS NULL FOR UPDATE OF s
  `;
  if (!current) throw new ScenarioVersionNotFound();
  if (current.version !== expectedVersion) throw new ScenarioEditConflict();
  const [source] = await db<{ id: number; version: string }[]>`
    SELECT id, version FROM scenario_versions WHERE scenario_id = ${scenarioId} AND id = ${sourceId}
  `;
  if (!source) throw new ScenarioVersionNotFound();
  if (!(await sameTopology(db, source.id, current.id)))
    throw new ScenarioVersionRouteMismatch();
  await db`UPDATE scenarios SET current_version_id = ${source.id} WHERE scenario_id = ${scenarioId}`;
  return source.version;
}

export async function restoreDeletedScenario(
  db: Db,
  scenarioId: string,
): Promise<{ lineGroup: "M1_M2" | "M3_M4" } | undefined> {
  const [row] = await db<
    { lineGroup: "M1_M2" | "M3_M4" }[]
  >`UPDATE scenarios SET deleted_at = NULL WHERE scenario_id = ${scenarioId} AND deleted_at IS NOT NULL RETURNING line_group AS "lineGroup"`;
  return row;
}

export async function isScenarioAvailable(
  db: Db,
  scenarioId: string,
): Promise<boolean> {
  const rows =
    await db`SELECT 1 FROM scenarios WHERE scenario_id = ${scenarioId} AND deleted_at IS NULL`;
  return rows.length > 0;
}

export async function hasActiveScenario(
  db: Db,
  scenarioId: string,
): Promise<boolean> {
  const rows =
    await db`SELECT 1 FROM incident_activations WHERE scenario_id = ${scenarioId} AND deactivated_at IS NULL`;
  return rows.length > 0;
}
