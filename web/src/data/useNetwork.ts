import { useMemo } from "react";
import {
  buildMapNetwork,
  isNetwork,
  type MapNetwork,
} from "../../../shared/network/network";
import { getJson } from "../get-json";
import { useAsyncLoad } from "./useAsyncLoad";

export function useNetwork(token: string): {
  network: MapNetwork | null;
  error: string | null;
  retry: () => void;
} {
  const load = useMemo(
    () => (signal: AbortSignal) =>
      getJson("/api/v1/network", token, isNetwork, signal).then(
        buildMapNetwork,
      ),
    [token],
  );
  const state = useAsyncLoad(load);
  return {
    network: state.status === "ready" ? state.data : null,
    error: state.status === "error" ? state.error : null,
    retry: state.retry,
  };
}
