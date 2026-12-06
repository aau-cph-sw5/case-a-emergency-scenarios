import { useEffect, useRef, useState } from "react";
import {
  ADMINISTRATION_LOG_ACTIONS,
  ADMINISTRATION_LOG_TIME_ZONE,
  isAdministrationLogAction,
} from "../../../shared/administration-logs";
import type { AdministrationLogEntry } from "../../../shared/types/v1/administration-log-entry";
import {
  fetchAdministrationLogs,
  type LogFilters,
  type LogRequest,
} from "../administration-logs";
import { ApiError, userMessage } from "../get-json";

const ACTION_LABELS: Record<AdministrationLogEntry["action"], string> = {
  ACCOUNT_CREATED: "Bruger oprettet",
  ACCOUNT_UPDATED: "Bruger redigeret",
  ACCOUNT_DELETED: "Bruger slettet",
  SCENARIO_CREATED: "Scenarie oprettet",
  SCENARIO_UPDATED: "Scenarie redigeret",
  SCENARIO_DELETED: "Scenarie slettet",
  SCENARIO_RESTORED: "Scenarie gendannet",
};

const dateTime = new Intl.DateTimeFormat("da-DK", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: ADMINISTRATION_LOG_TIME_ZONE,
});

const NO_FILTERS: LogFilters = { action: "", date: "" };
const EMPTY_PAGE = { entries: [] as AdministrationLogEntry[], hasMore: false };

type Result = typeof EMPTY_PAGE &
  (
    | { status: "loading" | "ready" }
    | { status: "error"; message: string; canRetry: boolean }
  );

export function AdministrationLog({ token }: { token: string }) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [request, setRequest] = useState<LogRequest>(NO_FILTERS);
  const [result, setResult] = useState<Result>({
    ...EMPTY_PAGE,
    status: "loading",
  });

  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void fetchAdministrationLogs(token, request, controller.signal).then(
      ({ entries, hasMore }) => {
        if (controller.signal.aborted) return;
        setResult((previous) => ({
          status: "ready",
          entries:
            request.beforeId === undefined
              ? entries
              : [...previous.entries, ...entries],
          hasMore,
        }));
      },
      (error: unknown) => {
        if (controller.signal.aborted) return;
        const accessDenied =
          error instanceof ApiError &&
          (error.status === 401 || error.status === 403);
        setResult((previous) => ({
          ...(accessDenied ? EMPTY_PAGE : previous),
          status: "error",
          message: userMessage(error),
          canRetry: !accessDenied,
        }));
      },
    );
    return () => controller.abort();
  }, [request, token]);

  const { action, date } = request;
  const { entries, hasMore, status } = result;
  const filtered = Boolean(action || date);
  const lastEntry = entries.at(-1);

  function load(next: LogRequest) {
    setResult((previous) => ({
      ...(next.beforeId === undefined ? EMPTY_PAGE : previous),
      status: "loading",
    }));
    setRequest({ ...next });
  }

  return (
    <section
      className="administration-log"
      aria-labelledby="administration-log-heading"
    >
      <h1 id="administration-log-heading" tabIndex={-1} ref={headingRef}>
        Aktivitetslog
      </h1>
      <div
        className="administration-log-filters"
        role="group"
        aria-label="Filtre"
      >
        <label>
          Handling
          <select
            value={action}
            onChange={(event) => {
              const value = event.currentTarget.value;
              load({
                action: isAdministrationLogAction(value) ? value : "",
                date,
              });
            }}
          >
            <option value="">Alle handlinger</option>
            {ADMINISTRATION_LOG_ACTIONS.map((value) => (
              <option key={value} value={value}>
                {ACTION_LABELS[value]}
              </option>
            ))}
          </select>
        </label>
        <label>
          Dato
          <input
            type="date"
            min="0001-01-01"
            max="9999-12-31"
            value={date}
            onInput={(event) => {
              if (!event.currentTarget.validity.valid) return;
              load({ action, date: event.currentTarget.value });
            }}
          />
        </label>
        <button
          type="button"
          className="admin-secondary"
          disabled={!filtered}
          onClick={() => load(NO_FILTERS)}
        >
          Nulstil filtre
        </button>
      </div>

      {entries.length > 0 && (
        <div
          className="administration-log-table"
          role="region"
          aria-label="Logposter"
          tabIndex={0}
          aria-busy={status === "loading"}
        >
          <table>
            <thead>
              <tr>
                <th scope="col">Handling</th>
                <th scope="col">Administrator</th>
                <th scope="col">Dato og tid</th>
                <th scope="col">Bruger eller scenarie</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((entry) => (
                <tr key={entry.id}>
                  <td>{ACTION_LABELS[entry.action]}</td>
                  <td>{entry.actorUsername}</td>
                  <td>
                    <time dateTime={entry.occurredAt}>
                      {dateTime.format(new Date(entry.occurredAt))}
                    </time>
                  </td>
                  <td>
                    {entry.action.startsWith("ACCOUNT_")
                      ? "Bruger #"
                      : "Scenarie "}
                    {entry.targetId}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {status === "loading" && (
        <p role="status">
          {lastEntry ? "Henter flere logposter…" : "Henter aktivitetsloggen…"}
        </p>
      )}
      {status === "ready" && !lastEntry && (
        <p role="status">
          {filtered
            ? "Ingen logposter matcher filtrene."
            : "Der er endnu ingen logposter."}
        </p>
      )}
      {result.status === "error" && (
        <div className="administration-log-feedback">
          <p role="alert">
            Aktivitetsloggen kunne ikke hentes. {result.message}
          </p>
          {result.canRetry && (
            <button
              type="button"
              className="admin-secondary"
              onClick={() => load(request)}
            >
              Prøv igen
            </button>
          )}
        </div>
      )}
      {hasMore && lastEntry && status !== "error" && (
        <button
          type="button"
          className="admin-secondary"
          disabled={status === "loading"}
          onClick={() => load({ action, date, beforeId: lastEntry.id })}
        >
          Vis flere logposter
        </button>
      )}
    </section>
  );
}
