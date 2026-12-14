import { useEffect, useState } from "react";
import {
  fetchDeletedScenarios,
  fetchScenarios,
  type ScenarioSummary,
} from "../data/scenarios";
import { userMessage } from "../data/get-json";
import { ScenarioVersionHistory } from "./ScenarioVersionHistory";
import type { MapNetwork } from "../../shared/network/network";

export function AdminScenarioList({
  token,
  onEdit,
  onCreate,
  loadingEdit,
  network,
}: {
  token: string;
  onEdit: (scenarioId: string, versionId?: number) => void;
  onCreate: () => void;
  loadingEdit: boolean;
  network: MapNetwork | null;
}) {
  const [items, setItems] = useState<ScenarioSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [showDeleted, setShowDeleted] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null);
  const [historyId, setHistoryId] = useState<string | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    (showDeleted ? fetchDeletedScenarios : fetchScenarios)(
      token,
      controller.signal,
    ).then(
      (result) => {
        if (!controller.signal.aborted) setItems(result);
      },
      (reason: unknown) => {
        if (!controller.signal.aborted) setError(userMessage(reason));
      },
    );
    return () => controller.abort();
  }, [token, showDeleted]);
  function changeView(deleted: boolean) {
    if (deleted === showDeleted) return;
    setItems(null);
    setError(null);
    setHistoryId(null);
    setShowDeleted(deleted);
  }
  async function remove(scenarioId: string, name: string) {
    if (removing || !window.confirm(`Vil du slette scenariet ${name}?`)) return;
    setError(null);
    setRemoving(scenarioId);
    try {
      const response = await fetch(
        `/api/v1/scenarios/${encodeURIComponent(scenarioId)}`,
        { method: "DELETE", headers: { Authorization: `Bearer ${token}` } },
      );
      if (response.status === 409) {
        setError("Et aktivt scenarie kan ikke slettes.");
        return;
      }
      if (!response.ok) throw new Error();
      setItems(
        (previous) =>
          previous?.filter((item) => item.scenarioId !== scenarioId) ?? null,
      );
      setHistoryId(null);
    } catch {
      setError("Scenariet kunne ikke slettes. Prøv igen.");
    } finally {
      setRemoving(null);
    }
  }
  async function restore(scenarioId: string) {
    if (removing) return;
    setError(null);
    setRemoving(scenarioId);
    try {
      const response = await fetch(
        `/api/v1/scenarios/${encodeURIComponent(scenarioId)}/restore`,
        {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
        },
      );
      if (!response.ok) throw new Error();
      setItems(
        (previous) =>
          previous?.filter((item) => item.scenarioId !== scenarioId) ?? null,
      );
    } catch {
      setError("Scenariet kunne ikke gendannes. Prøv igen.");
    } finally {
      setRemoving(null);
    }
  }
  const needle = query.trim().toLocaleLowerCase("da");
  const visible = (items ?? [])
    .filter(({ name, scenarioId }) =>
      `${name} ${scenarioId}`.toLocaleLowerCase("da").includes(needle),
    )
    .sort((a, b) => {
      const order = a.name.localeCompare(b.name, "da", {
        numeric: true,
        sensitivity: "base",
      });
      return (
        order ||
        a.scenarioId.localeCompare(b.scenarioId, "da", { numeric: true })
      );
    });
  const selectedScenario = items?.find((item) => item.scenarioId === historyId);
  if (selectedScenario)
    return (
      <section className="admin-scenario-overview">
        <button
          className="admin-back"
          type="button"
          onClick={() => setHistoryId(null)}
        >
          ← Tilbage til scenarier
        </button>
        <div className="admin-scenario-heading">
          <div>
            <h1>{selectedScenario.name}</h1>
            <p>
              Scenarie-ID: {selectedScenario.scenarioId}
              {selectedScenario.lineGroup
                ? ` · ${selectedScenario.lineGroup.replace("_", "/")}`
                : ""}
            </p>
          </div>
        </div>
        <ScenarioVersionHistory
          token={token}
          scenarioId={selectedScenario.scenarioId}
          network={network}
          onEditVersion={(versionId) =>
            onEdit(selectedScenario.scenarioId, versionId)
          }
          onVersionSelected={(version) => {
            setItems(
              (previous) =>
                previous?.map((item) =>
                  item.scenarioId === selectedScenario.scenarioId
                    ? { ...item, currentVersion: version }
                    : item,
                ) ?? null,
            );
          }}
        />
      </section>
    );
  return (
    <section
      aria-label="Eksisterende scenarier"
      className="admin-scenario-list"
    >
      <div className="admin-scenario-heading">
        <div>
          <h1>Scenarier</h1>
          <p>Opret, rediger og administrer scenarier.</p>
        </div>
        <button className="admin-primary" type="button" onClick={onCreate}>
          Opret scenarie
        </button>
      </div>
      <div className="admin-scenario-panel">
        <div className="admin-scenario-tabs" aria-label="Vis scenarier">
          <button
            type="button"
            aria-pressed={!showDeleted}
            disabled={removing !== null || loadingEdit}
            onClick={() => changeView(false)}
          >
            Scenarier
          </button>
          <button
            type="button"
            aria-pressed={showDeleted}
            disabled={removing !== null || loadingEdit}
            onClick={() => changeView(true)}
          >
            Slettede scenarier
          </button>
        </div>
        <div className="admin-scenario-toolbar">
          <label>
            Søg efter navn eller ID
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Søg efter scenarie"
            />
          </label>
        </div>
        {error && <p role="alert">{error}</p>}
        {!error && items === null && <p role="status">Henter scenarier…</p>}
        {items && (
          <p className="admin-scenario-count" aria-live="polite">
            {visible.length} af {items.length} scenarier
          </p>
        )}
        {items?.length === 0 && (
          <p className="admin-scenario-empty">
            {showDeleted
              ? "Ingen slettede scenarier."
              : "Ingen scenarier endnu. Opret et scenarie for at komme i gang."}
          </p>
        )}
        {items && items.length > 0 && visible.length === 0 && (
          <p className="admin-scenario-empty">
            Ingen scenarier matcher din søgning.
          </p>
        )}
        {visible.length > 0 && (
          <ul className="admin-scenario-items">
            {visible.map((scenario) => (
              <li key={scenario.scenarioId}>
                <div className="admin-scenario-item-info">
                  <strong>{scenario.name}</strong>
                  <span>Scenarie-ID: {scenario.scenarioId}</span>
                  <div className="admin-scenario-meta">
                    {scenario.lineGroup && (
                      <span className="admin-scenario-tag">
                        Linjegruppe:{" "}
                        <b>{scenario.lineGroup.replace("_", "/")}</b>
                      </span>
                    )}
                    {scenario.currentVersion && (
                      <span className="admin-scenario-tag">
                        Version: <b>{scenario.currentVersion}</b>
                      </span>
                    )}
                  </div>
                </div>
                <div className="admin-scenario-item-actions">
                  {showDeleted ? (
                    <button
                      type="button"
                      className="admin-scenario-edit"
                      disabled={removing !== null}
                      onClick={() => void restore(scenario.scenarioId)}
                      aria-label={`Gendan scenarie ${scenario.name}`}
                    >
                      {removing === scenario.scenarioId
                        ? "Gendanner…"
                        : "Gendan"}
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        disabled={loadingEdit || removing !== null}
                        aria-expanded={historyId === scenario.scenarioId}
                        aria-label={`Vis scenarie ${scenario.name}`}
                        onClick={() =>
                          setHistoryId(
                            historyId === scenario.scenarioId
                              ? null
                              : scenario.scenarioId,
                          )
                        }
                      >
                        Vis scenarie
                      </button>
                      <button
                        type="button"
                        className="admin-scenario-edit"
                        disabled={loadingEdit || removing !== null}
                        onClick={() => onEdit(scenario.scenarioId)}
                        aria-label={`Rediger scenarie ${scenario.name}`}
                      >
                        Rediger
                      </button>
                      <button
                        type="button"
                        className="admin-scenario-delete"
                        disabled={loadingEdit || removing !== null}
                        onClick={() =>
                          void remove(scenario.scenarioId, scenario.name)
                        }
                        aria-label={`Slet scenarie ${scenario.name}`}
                      >
                        {removing === scenario.scenarioId ? "Sletter…" : "Slet"}
                      </button>
                    </>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
