import { getDatabase } from "../db/client.js";
import type { UpdateScenarioRequest } from "../../shared/types/v1/update-scenario-request.js";
import {
  createEditedVersion,
  markScenarioDeleted,
  restoreDeletedScenario,
  hasActiveScenario,
  selectScenarioVersion,
} from "../repositories/scenario-edit-repository.js";
import { lockActivationLifecycle } from "../repositories/activation-repository.js";

export async function editScenario(
  id: string,
  input: UpdateScenarioRequest,
): Promise<string> {
  return getDatabase().begin(async (tx) => createEditedVersion(tx, id, input));
}

export async function selectCurrentScenarioVersion(
  id: string,
  versionId: number,
  expectedVersion: string,
) {
  return getDatabase().begin(async (tx) =>
    selectScenarioVersion(tx, id, versionId, expectedVersion),
  );
}

export async function restoreScenario(id: string) {
  return getDatabase().begin(async (tx) => {
    await lockActivationLifecycle(tx);
    return restoreDeletedScenario(tx, id);
  });
}

export async function deleteScenario(
  id: string,
): Promise<"ok" | "active" | "missing"> {
  return getDatabase().begin(async (tx) => {
    await lockActivationLifecycle(tx);
    if (await hasActiveScenario(tx, id)) return "active";
    return (await markScenarioDeleted(tx, id)) ? "ok" : "missing";
  });
}
