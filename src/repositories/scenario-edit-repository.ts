import type { Db } from "../db/client.js";

export async function markScenarioDeleted(
  db: Db,
  scenarioId: string,
): Promise<boolean> {
  const rows =
    await db`UPDATE scenarios SET deleted_at = clock_timestamp() WHERE scenario_id = ${scenarioId} AND deleted_at IS NULL RETURNING scenario_id`;
  return rows.length > 0;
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
