import type { ScenarioState } from "../../shared/types/v1/scenario-state";
import type { StaffingChangeRequest } from "../../shared/types/v1/staffing-change-request";
import { sendJson } from "../data/get-json";
import { isScenarioState } from "../data/scenario-state";

// Sets how many stewards a station requires in the active scenario (#541).
// The server then sends "activations-changed", so the coverage loads the new
// number by itself; the activation returned here is only checked.
export function putStaffing(
  token: string,
  activationId: number,
  station: string,
  required: number,
  fetchSignal?: AbortSignal,
): Promise<ScenarioState> {
  const body: StaffingChangeRequest = { required };
  return sendJson(
    "PUT",
    `/api/v1/activations/${activationId}/staffing/${encodeURIComponent(station)}`,
    token,
    isScenarioState,
    body,
    fetchSignal,
  );
}
