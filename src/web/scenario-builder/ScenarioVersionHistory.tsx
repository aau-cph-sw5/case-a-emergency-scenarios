import { useEffect, useState } from "react";
import type { Scenario } from "../../shared/types/v1/scenario";
import type { ScenarioVersionHistory as History } from "../../shared/types/v1/scenario-version-history";
import { ApiError, getJson, postJson, userMessage } from "../data/get-json";
import type { MapNetwork } from "../../shared/network/network";
import { ScenarioMapView } from "../map/MetroMap";

function isHistory(value: unknown): value is History {
  return (
    Array.isArray(value) &&
    value.every(
      (item) =>
        Number.isSafeInteger(item?.id) &&
        typeof item?.version === "string" &&
        typeof item?.revision === "string" &&
        typeof item?.isCurrent === "boolean",
    )
  );
}
function isScenario(value: unknown): value is Scenario {
  const item = value as Partial<Scenario> | null;
  return (
    typeof item?.scenarioId === "string" &&
    Array.isArray(item.versions) &&
    item.versions.length > 0
  );
}
function isSelectionResult(
  value: unknown,
): value is { scenarioId: string; version: string } {
  const item = value as { scenarioId?: unknown; version?: unknown } | null;
  return (
    typeof item?.scenarioId === "string" && typeof item.version === "string"
  );
}

export function ScenarioVersionHistory({
  token,
  scenarioId,
  onVersionSelected,
  network,
  onEditVersion,
}: Readonly<{
  token: string;
  scenarioId: string;
  onVersionSelected: (version: string) => void;
  network: MapNetwork | null;
  onEditVersion: (versionId: number) => void;
}>) {
  const [history, setHistory] = useState<History | null>(null);
  const [preview, setPreview] = useState<Scenario | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const base = `/api/v1/scenarios/${encodeURIComponent(scenarioId)}/versions`;
  useEffect(() => {
    const controller = new AbortController();
    getJson(base, token, isHistory, controller.signal).then(
      async (versions) => {
        if (controller.signal.aborted) return;
        setHistory(versions);
        const current = versions.find((item) => item.isCurrent);
        if (!current) return;
        try {
          const result = await getJson(
            `${base}/${current.id}`,
            token,
            isScenario,
            controller.signal,
          );
          if (!controller.signal.aborted) {
            setSelected(current.id);
            setPreview(result);
          }
        } catch (reason) {
          if (!controller.signal.aborted) setError(userMessage(reason));
        }
      },
      (reason: unknown) => {
        if (!controller.signal.aborted) setError(userMessage(reason));
      },
    );
    return () => controller.abort();
  }, [base, token]);
  async function view(id: number) {
    setError(null);
    setBusy(true);
    try {
      const result = await getJson(`${base}/${id}`, token, isScenario);
      setSelected(id);
      setPreview(result);
    } catch (reason) {
      setError(userMessage(reason));
    } finally {
      setBusy(false);
    }
  }
  async function selectVersion(id: number, version: string) {
    const current = history?.find((item) => item.isCurrent);
    if (
      !current ||
      !window.confirm(
        `Vælg version ${version} som den version, der bruges? Aktive scenarier fortsætter med deres oprindelige version.`,
      )
    )
      return;
    setError(null);
    setBusy(true);
    try {
      const selectedPreview =
        selected === id
          ? preview
          : await getJson(`${base}/${id}`, token, isScenario);
      const result = await postJson(
        `${base}/${id}/select`,
        token,
        isSelectionResult,
        { expectedVersion: current.version },
      );
      setHistory(
        (previous) =>
          previous?.map((item) => ({ ...item, isCurrent: item.id === id })) ??
          null,
      );
      setSelected(id);
      setPreview(selectedPreview);
      onVersionSelected(result.version);
    } catch (reason) {
      setError(
        reason instanceof ApiError && reason.status === 409
          ? "Versionen kan ikke vælges. Scenariet kan være ændret, eller versionen kan have en anden rute eller et andet spor."
          : userMessage(reason),
      );
    } finally {
      setBusy(false);
    }
  }
  const version = preview?.versions[0];
  return (
    <div className="admin-version-history">
      <h3>Versioner</h3>
      <p>
        Navn og dækkede spor er fælles for alle versioner. Vælg den version, der
        skal bruges.
      </p>
      {error && <p role="alert">{error}</p>}
      {!history && !error && <p role="status">Henter versioner…</p>}
      {history && (
        <ul className="admin-version-list">
          {history.map((item) => (
            <li key={item.id}>
              <div className="admin-version-info">
                <strong>Version {item.version}</strong>
                {item.isCurrent && (
                  <span className="admin-scenario-tag">Anvendes</span>
                )}
              </div>
              <div className="admin-version-actions">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void view(item.id)}
                  aria-pressed={selected === item.id}
                  aria-label={`Vis version ${item.version}`}
                >
                  {selected === item.id ? "Valgt" : "Vis"}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onEditVersion(item.id)}
                  aria-label={`Rediger version ${item.version}`}
                >
                  Rediger
                </button>
                {!item.isCurrent && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void selectVersion(item.id, item.version)}
                    aria-label={`Brug version ${item.version}`}
                  >
                    Brug version
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      {history && selected === null && !error && (
        <p role="status">Henter version…</p>
      )}
      {version && selected !== null && (
        <div className="admin-version-preview">
          <h4>Kort · Version {version.version}</h4>
          {network ? (
            <div className="admin-version-map">
              <ScenarioMapView
                scenario={preview!}
                scenarioId={scenarioId}
                lineGroup={preview!.lineGroup === "M1_M2" ? "M1/M2" : "M3/M4"}
                deployments={null}
                mapNetwork={network}
                showColourSwitch={false}
              />
            </div>
          ) : (
            <p role="status">Indlæser metronetværk…</p>
          )}
        </div>
      )}
    </div>
  );
}
