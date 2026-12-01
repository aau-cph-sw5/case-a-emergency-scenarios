import { getDatabase } from "../db/client.js";
import { lockActivationLifecycle } from "../repositories/activation-repository.js";
import {
  markScenarioDeleted,
  restoreDeletedScenario,
  hasActiveScenario,
} from "../repositories/scenario-edit-repository.js";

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
