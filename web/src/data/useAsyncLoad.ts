import { useCallback, useEffect, useState } from "react";
import { userMessage } from "../get-json";

export type AsyncLoad<T> = (signal: AbortSignal) => Promise<T>;

export type AsyncLoadState<T> =
  | { status: "idle"; retry: () => void }
  | { status: "loading"; retry: () => void }
  | { status: "error"; error: string; retry: () => void }
  | { status: "ready"; data: T; retry: () => void };

type LoadResult<T> = {
  load: AsyncLoad<T>;
  attempt: number;
} & ({ data: T } | { reason: unknown });

// Runs load whenever its reference changes, and again on retry. Passing null stays idle.
export function useAsyncLoad<T>(
  load: AsyncLoad<T> | null,
  formatError: (reason: unknown) => string = userMessage,
): AsyncLoadState<T> {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<LoadResult<T> | null>(null);
  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  useEffect(() => {
    if (!load) return;
    const controller = new AbortController();
    load(controller.signal).then(
      (data) => {
        if (!controller.signal.aborted) setResult({ load, attempt, data });
      },
      (reason: unknown) => {
        if (!controller.signal.aborted) setResult({ load, attempt, reason });
      },
    );
    return () => controller.abort();
  }, [load, attempt]);

  if (load === null) return { status: "idle", retry };
  if (result === null || result.load !== load || result.attempt !== attempt) {
    return { status: "loading", retry };
  }
  return "data" in result
    ? { status: "ready", data: result.data, retry }
    : { status: "error", error: formatError(result.reason), retry };
}
