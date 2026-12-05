import { bigintToNumber, getDatabase, type Db } from "../db/client.js";
import {
  deploymentsFromReports,
  type Deployment,
  type DeploymentReport,
} from "./deployment-status.js";
import type { LineGroup } from "../../shared/auth/line-groups.js";
import type { ScenarioState } from "../../shared/types/v1/scenario-state.js";
import type { IncidentList } from "../../shared/types/v1/incident-list.js";

// How many stewards each station requires (#507). Optional in the contract for
// copies saved before 8.19.0, but the server always sends it.
export type Staffing = NonNullable<ScenarioState["staffing"]>;

export const ACTIVATION_STATUSES = ["ACTIVE", "CLOSED"] as const;
export type ActivationStatus = (typeof ACTIVATION_STATUSES)[number];

export type StoredActivation = {
  activationId: number;
  scenarioId: string;
  lineGroup: LineGroup;
  startedAt: string;
  endedAt: string | null;
  status: ActivationStatus;
  actor: string;
  sequence: number;
  deployments: Deployment[];
  staffing: Staffing;
};

export async function lockActivationLifecycle(db: Db): Promise<void> {
  await db`SELECT pg_advisory_xact_lock(4812421, 1)`;
}

export async function listActivations(
  status?: ActivationStatus,
  db: Db = getDatabase(),
  id?: number,
): Promise<StoredActivation[]> {
  const rows = await db<
    {
      id: number;
      scenarioId: string;
      lineGroup: LineGroup;
      activatedAt: Date;
      deactivatedAt: Date | null;
      actor: string;
      sequence: string;
      deployments: Deployment[];
      staffing: Staffing;
    }[]
  >`
    SELECT a.id, a.scenario_id, a.line_group, a.activated_at, a.deactivated_at,
      u.username AS actor, e.sequence,
      COALESCE((SELECT json_agg(json_build_object(
        'status', 'UNMANNED', 'staff', NULL, 'fulfills', st.code
      ) ORDER BY r.id)
      FROM station_requirements r JOIN stations st ON st.id = r.station_id
      WHERE r.scenario_version_id = a.scenario_version_id), '[]'::json) AS deployments,
      -- Summed per station: the seed import allows a station twice in a version.
      COALESCE((SELECT json_agg(json_build_object(
        'station', s.code, 'required', s.required
      ) ORDER BY s.first_id)
      FROM (SELECT st.code, SUM(r.minimum_staffing)::int AS required,
          MIN(r.id) AS first_id
        FROM station_requirements r JOIN stations st ON st.id = r.station_id
        WHERE r.scenario_version_id = a.scenario_version_id
        GROUP BY st.code) s), '[]'::json) AS staffing
    FROM incident_activations a
    JOIN users u ON u.id = a.activated_by
    JOIN incident_events e ON e.activation_id = a.id::text
      AND e.type = 'SCENARIO_ACTIVATED'
    WHERE (${id ?? null}::integer IS NULL OR a.id = ${id ?? null}::integer)
      AND (${status ?? null}::text IS NULL
      OR (${status ?? null} = 'ACTIVE' AND a.deactivated_at IS NULL)
      OR (${status ?? null} = 'CLOSED' AND a.deactivated_at IS NOT NULL))
    ORDER BY a.id
  `;
  const reports = await reportsDuring(
    db,
    rows.map((row) => row.id),
  );
  return rows.map((row) => ({
    activationId: row.id,
    scenarioId: row.scenarioId,
    lineGroup: row.lineGroup,
    startedAt: row.activatedAt.toISOString(),
    endedAt: row.deactivatedAt?.toISOString() ?? null,
    status: row.deactivatedAt ? "CLOSED" : "ACTIVE",
    actor: row.actor,
    sequence: bigintToNumber(row.sequence),
    // Derived from the stored reports, so they survive a restart (MET-A-015).
    deployments: deploymentsFromReports(
      row.deployments,
      reports.get(row.id) ?? [],
    ),
    staffing: row.staffing,
  }));
}

// The accepted position reports received while each activation was active,
// oldest first.
async function reportsDuring(
  db: Db,
  ids: number[],
): Promise<Map<number, DeploymentReport[]>> {
  const byActivation = new Map<number, DeploymentReport[]>();
  if (ids.length === 0) return byActivation;
  const rows = await db<
    {
      activationId: number;
      staff: string;
      station: string;
      event: DeploymentReport["step"];
      taskDone: boolean;
      reportedAt: Date;
    }[]
  >`
    SELECT a.id AS activation_id, p.staff, p.station, p.event, p.task_done,
      p.reported_at
    FROM incident_activations a
    JOIN position_reports p ON p.activation_id = a.id
    WHERE a.id IN ${db(ids)}
    ORDER BY p.received_at, p.id
  `;
  for (const row of rows) {
    const list = byActivation.get(row.activationId) ?? [];
    list.push({
      staff: row.staff,
      station: row.station,
      step: row.taskDone ? "TASK_DONE" : row.event,
      reportedAt: row.reportedAt.toISOString(),
    });
    byActivation.set(row.activationId, list);
  }
  return byActivation;
}

export async function findActivation(
  id: number,
  db: Db = getDatabase(),
): Promise<StoredActivation | undefined> {
  if (!Number.isInteger(id) || id < 1 || id > 2147483647) return undefined;
  return (await listActivations(undefined, db, id))[0];
}

export async function activationExists(
  id: number,
  db: Db = getDatabase(),
): Promise<boolean> {
  if (!Number.isInteger(id) || id < 1 || id > 2147483647) return false;
  const [row] = await db`SELECT 1 FROM incident_activations WHERE id = ${id}`;
  return row !== undefined;
}

// The id of the line group's active activation, if a scenario is active.
export async function findActiveActivationId(
  lineGroup: LineGroup,
  db: Db = getDatabase(),
): Promise<number | undefined> {
  const [row] = await db<{ id: number }[]>`
    SELECT id FROM incident_activations
    WHERE line_group = ${lineGroup} AND deactivated_at IS NULL
  `;
  return row?.id;
}

// The scenario shown for an activation must use the version captured at activation.
export async function findActiveScenarioVersion(
  id: number,
  scenarioId: string,
): Promise<number | undefined> {
  if (!Number.isInteger(id) || id < 1 || id > 2147483647) return undefined;
  const [row] = await getDatabase()<{ scenarioVersionId: number }[]>`
    SELECT scenario_version_id FROM incident_activations
    WHERE id = ${id} AND scenario_id = ${scenarioId} AND deactivated_at IS NULL
  `;
  return row?.scenarioVersionId;
}

export async function createActivation(
  db: Db,
  scenarioId: string,
  version: string,
  userId: number,
): Promise<number> {
  const [row] = await db<{ id: number }[]>`
    INSERT INTO incident_activations (scenario_id, scenario_version_id, line_group, activated_by, activated_at)
    SELECT s.scenario_id, v.id, s.line_group, ${userId}, clock_timestamp()
    FROM scenarios s JOIN scenario_versions v ON v.scenario_id = s.scenario_id
    WHERE s.scenario_id = ${scenarioId} AND v.version = ${version}
    RETURNING id
  `;
  if (!row)
    throw new Error(
      `Scenario ${scenarioId} version ${version} no longer exists`,
    );
  return row.id;
}

export async function closeActivation(db: Db, id: number): Promise<void> {
  await db`
    UPDATE incident_activations SET deactivated_at = clock_timestamp()
    WHERE id = ${id} AND deactivated_at IS NULL
  `;
}

export async function findActiveActivation(
  lineGroup: LineGroup,
  db: Db = getDatabase(),
): Promise<StoredActivation | undefined> {
  return (await listActivations("ACTIVE", db)).find(
    (activation) => activation.lineGroup === lineGroup,
  );
}

// from and to are calendar dates (YYYY-MM-DD), whole days in Europe/Copenhagen.
export type IncidentListFilter = {
  from?: string;
  to?: string;
  lineGroup?: LineGroup;
};

// The incidents an analyst can pick from, newest first, including incidents of
// deleted scenarios. An incident matches when its active period overlaps the
// days from to to.
export async function listIncidents(
  filter: IncidentListFilter = {},
  db: Db = getDatabase(),
): Promise<IncidentList> {
  const from = filter.from ?? null;
  const to = filter.to ?? null;
  const lineGroup = filter.lineGroup ?? null;
  const rows = await db<
    {
      id: number;
      scenarioId: string;
      name: string;
      scenarioVersionId: number;
      lineGroup: LineGroup;
      activatedAt: Date;
      deactivatedAt: Date | null;
    }[]
  >`
    SELECT a.id, a.scenario_id, s.name, a.scenario_version_id, a.line_group,
      a.activated_at, a.deactivated_at
    FROM incident_activations a
    JOIN scenarios s ON s.scenario_id = a.scenario_id
    WHERE (${lineGroup}::text IS NULL OR a.line_group = ${lineGroup})
      AND (${from}::date IS NULL OR a.deactivated_at IS NULL
        OR a.deactivated_at > ${from}::date::timestamp AT TIME ZONE 'Europe/Copenhagen')
      AND (${to}::date IS NULL
        OR a.activated_at < (${to}::date + 1)::timestamp AT TIME ZONE 'Europe/Copenhagen')
    ORDER BY a.activated_at DESC, a.id DESC
  `;
  return rows.map((row) => ({
    activationId: row.id,
    scenarioId: row.scenarioId,
    scenarioName: row.name,
    scenarioVersionId: row.scenarioVersionId,
    lineGroup: row.lineGroup,
    startedAt: row.activatedAt.toISOString(),
    endedAt: row.deactivatedAt?.toISOString() ?? null,
    status: row.deactivatedAt ? "CLOSED" : "ACTIVE",
  }));
}
