import { renderHook, waitFor } from "@testing-library/react-native";
import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import {
  useIncidentEvents,
  useIncidents,
} from "../../web/src/data/useIncidents";
import { ApiError } from "../../web/src/get-json";
import {
  fetchIncidentEvents,
  fetchIncidents,
  type Incident,
  type IncidentFilter,
} from "../../web/src/incidents";
import { makeIncidentEvent } from "../helpers/incident-events";

jest.mock("../../web/src/incidents", () => {
  const actual = jest.requireActual<typeof import("../../web/src/incidents")>(
    "../../web/src/incidents",
  );
  return {
    ...actual,
    fetchIncidents: jest.fn(),
    fetchIncidentEvents: jest.fn(),
  };
});

const sampleIncident: Incident = {
  activationId: 10,
  scenarioId: "DEMO-001",
  scenarioName: "Signalfejl",
  scenarioVersionId: 1,
  lineGroup: "M1_M2",
  startedAt: "2026-07-14T22:30:00.000Z",
  endedAt: null,
  status: "ACTIVE",
};

beforeEach(() => {
  jest.resetAllMocks();
});

describe("useIncidents", () => {
  it("stays idle when filter is null", () => {
    const { result } = renderHook(() => useIncidents("tok", null));
    expect(result.current.status).toBe("idle");
    expect(fetchIncidents).not.toHaveBeenCalled();
  });

  it("memoises the loader by primitive filter fields across re-renders", async () => {
    jest.mocked(fetchIncidents).mockResolvedValue([sampleIncident]);

    const { result, rerender } = renderHook(
      ({ filter }: { filter: IncidentFilter | null }) =>
        useIncidents("tok", filter),
      {
        initialProps: {
          filter: {
            from: "2026-07-14",
            to: "2026-07-15",
            lineGroup: "M1_M2",
          } as IncidentFilter | null,
        },
      },
    );

    await waitFor(() => expect(result.current.status).toBe("ready"));
    expect(fetchIncidents).toHaveBeenCalledTimes(1);

    // Passing a new filter object with identical primitives must not refetch.
    rerender({
      filter: { from: "2026-07-14", to: "2026-07-15", lineGroup: "M1_M2" },
    });
    expect(fetchIncidents).toHaveBeenCalledTimes(1);

    // Changing one primitive field triggers a new fetch.
    rerender({
      filter: { from: "2026-07-14", to: "2026-07-16", lineGroup: "M1_M2" },
    });
    await waitFor(() => expect(fetchIncidents).toHaveBeenCalledTimes(2));
  });

  it("formats errors with incidentError", async () => {
    jest
      .mocked(fetchIncidents)
      .mockRejectedValueOnce(new ApiError("not found", 404));

    const { result } = renderHook(() => useIncidents("tok", {}));
    await waitFor(() => expect(result.current.status).toBe("error"));
    expect(result.current).toMatchObject({
      status: "error",
      error: "Hændelsen findes ikke længere.",
    });
  });
});

describe("useIncidentEvents", () => {
  it("stays idle when incident is null", () => {
    const { result } = renderHook(() => useIncidentEvents("tok", null));
    expect(result.current.status).toBe("idle");
    expect(fetchIncidentEvents).not.toHaveBeenCalled();
  });

  it("memoises by activationId and status, and reloads when status changes", async () => {
    const activeEvent = makeIncidentEvent({ id: "e-1" });
    const standDownEvent = makeIncidentEvent({
      id: "e-2",
      sequence: 2,
      type: "SCENARIO_STOOD_DOWN",
    });
    jest
      .mocked(fetchIncidentEvents)
      .mockResolvedValueOnce([activeEvent])
      .mockResolvedValueOnce([activeEvent, standDownEvent]);

    const { result, rerender } = renderHook(
      ({
        incident,
      }: {
        incident: Pick<Incident, "activationId" | "status"> | null;
      }) => useIncidentEvents("tok", incident),
      {
        initialProps: {
          incident: {
            activationId: 10,
            status: "ACTIVE",
          } as Pick<Incident, "activationId" | "status"> | null,
        },
      },
    );

    await waitFor(() => expect(result.current.status).toBe("ready"));
    expect(result.current).toMatchObject({
      status: "ready",
      data: { events: [activeEvent], status: "ACTIVE" },
    });

    // A new object with the same id and status must not refetch.
    rerender({ incident: { activationId: 10, status: "ACTIVE" } });
    expect(fetchIncidentEvents).toHaveBeenCalledTimes(1);

    // Transitioning from ACTIVE to CLOSED reloads events for CLOSED.
    rerender({ incident: { activationId: 10, status: "CLOSED" } });
    await waitFor(() => expect(fetchIncidentEvents).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(result.current.status).toBe("ready"));
    expect(result.current).toMatchObject({
      status: "ready",
      data: { events: [activeEvent, standDownEvent], status: "CLOSED" },
    });
  });

  it("formats 404 errors with incidentError", async () => {
    jest
      .mocked(fetchIncidentEvents)
      .mockRejectedValueOnce(new ApiError("gone", 404));

    const { result } = renderHook(() =>
      useIncidentEvents("tok", { activationId: 10, status: "CLOSED" }),
    );
    await waitFor(() => expect(result.current.status).toBe("error"));
    expect(result.current).toMatchObject({
      status: "error",
      error: "Hændelsen findes ikke længere.",
    });
  });
});
