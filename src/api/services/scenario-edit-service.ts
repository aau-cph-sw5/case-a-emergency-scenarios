import { getDatabase } from "../db/client.js";
import type { CreateScenarioRequest } from "../../shared/types/v1/create-scenario-request.js";
import type { UpdateScenarioRequest } from "../../shared/types/v1/update-scenario-request.js";
import { insertAdministrationLog } from "../repositories/administration-log-repository.js";
import { insertScenario } from "../repositories/create-scenario-repository.js";
import {
  createEditedVersion,
  markScenarioDeleted,
  restoreDeletedScenario,
  hasActiveScenario,
  selectScenarioVersion,
} from "../repositories/scenario-edit-repository.js";
import { lockActivationLifecycle } from "../repositories/activation-repository.js";

export async function createScenario(
  actorUserId: number,
  input: CreateScenarioRequest,
) {
  await getDatabase().begin(async (tx) => {
    await insertScenario(tx, input);
    await insertAdministrationLog(
      tx,
      "SCENARIO_CREATED",
      actorUserId,
      input.scenarioId.trim(),
    );
  });
}

export async function editScenario(
  actorUserId: number,
  id: string,
  input: UpdateScenarioRequest,
): Promise<string> {
  return getDatabase().begin(async (tx) => {
    const version = await createEditedVersion(tx, id, input);
    await insertAdministrationLog(tx, "SCENARIO_UPDATED", actorUserId, id);
    return version;
  });
}

export async function selectCurrentScenarioVersion(
  actorUserId: number,
  id: string,
  versionId: number,
  expectedVersion: string,
) {
  return getDatabase().begin(async (tx) => {
    const version = await selectScenarioVersion(
      tx,
      id,
      versionId,
      expectedVersion,
    );
    if (version !== expectedVersion) {
      await insertAdministrationLog(tx, "SCENARIO_UPDATED", actorUserId, id);
    }
    return version;
  });
}

export async function restoreScenario(actorUserId: number, id: string) {
  return getDatabase().begin(async (tx) => {
    await lockActivationLifecycle(tx);
    const scenario = await restoreDeletedScenario(tx, id);
    if (scenario) {
      await insertAdministrationLog(tx, "SCENARIO_RESTORED", actorUserId, id);
    }
    return scenario;
  });
}

export async function deleteScenario(
  actorUserId: number,
  id: string,
): Promise<"ok" | "active" | "missing"> {
  return getDatabase().begin(async (tx) => {
    await lockActivationLifecycle(tx);
    if (await hasActiveScenario(tx, id)) return "active";
    if (!(await markScenarioDeleted(tx, id))) return "missing";
    await insertAdministrationLog(tx, "SCENARIO_DELETED", actorUserId, id);
    return "ok";
  });
}
