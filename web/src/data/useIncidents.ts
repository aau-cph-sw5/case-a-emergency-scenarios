import { useMemo } from "react";
import type { IncidentEvents } from "../../../shared/types/v1/incident-events";
import type { IncidentList } from "../../../shared/types/v1/incident-list";
import {
  fetchIncidentEvents,
  fetchIncidents,
  incidentError,
  type Incident,
  type IncidentFilter,
} from "../incidents";
import {
  useAsyncLoad,
  type AsyncLoad,
  type AsyncLoadState,
} from "./useAsyncLoad";

export type IncidentTimelineData = {
  events: IncidentEvents;
  status: Incident["status"];
};

export function useIncidents(
  token: string,
  filter: IncidentFilter | null,
): AsyncLoadState<IncidentList> {
  const enabled = filter !== null;
  const from = filter?.from;
  const to = filter?.to;
  const lineGroup = filter?.lineGroup;

  const load = useMemo<AsyncLoad<IncidentList> | null>(
    () =>
      enabled
        ? (signal) => fetchIncidents(token, { from, to, lineGroup }, signal)
        : null,
    [token, enabled, from, to, lineGroup],
  );
  return useAsyncLoad(load, incidentError);
}

export function useIncidentEvents(
  token: string,
  incident: Pick<Incident, "activationId" | "status"> | null,
): AsyncLoadState<IncidentTimelineData> {
  const activationId = incident?.activationId ?? null;
  const status = incident?.status ?? null;

  const load = useMemo<AsyncLoad<IncidentTimelineData> | null>(
    () =>
      activationId === null || status === null
        ? null
        : (signal) =>
            fetchIncidentEvents(token, activationId, signal).then((events) => ({
              events,
              status,
            })),
    [token, activationId, status],
  );
  return useAsyncLoad(load, incidentError);
}
