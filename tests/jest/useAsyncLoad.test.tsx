import { act, renderHook, waitFor } from "@testing-library/react-native";
import { describe, expect, it, jest } from "@jest/globals";
import { useAsyncLoad, type AsyncLoad } from "../../web/src/data/useAsyncLoad";
import { ApiError } from "../../web/src/get-json";
import { deferred } from "../helpers/deferred";

describe("useAsyncLoad", () => {
  it("stays idle when given a null loader", () => {
    const { result } = renderHook(() => useAsyncLoad<string>(null));
    expect(result.current.status).toBe("idle");
  });

  it("aborts the previous request when the loader changes and ignores a late fulfilment", async () => {
    const first = deferred<string>();
    const second = deferred<string>();
    const signals: AbortSignal[] = [];

    const loadA: AsyncLoad<string> = (signal) => {
      signals.push(signal);
      return first.promise;
    };
    const loadB: AsyncLoad<string> = (signal) => {
      signals.push(signal);
      return second.promise;
    };

    const { result, rerender } = renderHook(
      ({ load }: { load: AsyncLoad<string> | null }) => useAsyncLoad(load),
      { initialProps: { load: loadA as AsyncLoad<string> | null } },
    );

    expect(result.current.status).toBe("loading");
    expect(signals[0].aborted).toBe(false);

    rerender({ load: loadB });
    expect(signals[0].aborted).toBe(true);
    expect(signals[1].aborted).toBe(false);

    await act(async () => {
      second.resolve("second-result");
    });
    await waitFor(() => expect(result.current.status).toBe("ready"));
    expect(result.current).toMatchObject({
      status: "ready",
      data: "second-result",
    });

    // Resolving the aborted first request must not overwrite state or turn loading back on.
    await act(async () => {
      first.resolve("stale-result");
    });
    expect(result.current).toMatchObject({
      status: "ready",
      data: "second-result",
    });
  });

  it("ignores a late rejection from an aborted request", async () => {
    const first = deferred<string>();
    const second = deferred<string>();
    const loadA: AsyncLoad<string> = () => first.promise;
    const loadB: AsyncLoad<string> = () => second.promise;

    const { result, rerender } = renderHook(
      ({ load }: { load: AsyncLoad<string> }) => useAsyncLoad(load),
      { initialProps: { load: loadA } },
    );
    rerender({ load: loadB });

    await act(async () => {
      second.resolve("ok");
    });
    await waitFor(() => expect(result.current.status).toBe("ready"));

    await act(async () => {
      first.reject(new Error("late failure"));
    });
    expect(result.current).toMatchObject({ status: "ready", data: "ok" });
  });

  it("retries the same loader after an error", async () => {
    const load = jest
      .fn<AsyncLoad<string>>()
      .mockRejectedValueOnce(new ApiError("boom", 500))
      .mockResolvedValueOnce("recovered");

    const { result } = renderHook(() => useAsyncLoad(load));
    await waitFor(() => expect(result.current.status).toBe("error"));
    expect(result.current).toMatchObject({
      status: "error",
      error: "Serveren har et problem. Prøv igen om lidt.",
    });

    act(() => result.current.retry());
    await waitFor(() => expect(result.current.status).toBe("ready"));
    expect(result.current).toMatchObject({
      status: "ready",
      data: "recovered",
    });
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("formats errors with an inline formatter without triggering extra loads", async () => {
    const load = jest
      .fn<AsyncLoad<string>>()
      .mockRejectedValue(new ApiError("missing", 404));

    const { result, rerender } = renderHook(
      ({ prefix }: { prefix: string }) =>
        useAsyncLoad(load, (reason) =>
          reason instanceof ApiError && reason.status === 404
            ? `${prefix}: 404`
            : "Other",
        ),
      { initialProps: { prefix: "First" } },
    );
    await waitFor(() => expect(result.current.status).toBe("error"));
    expect(result.current).toMatchObject({
      status: "error",
      error: "First: 404",
    });

    rerender({ prefix: "Second" });
    expect(result.current).toMatchObject({
      status: "error",
      error: "Second: 404",
    });
    expect(load).toHaveBeenCalledTimes(1);
  });
});
