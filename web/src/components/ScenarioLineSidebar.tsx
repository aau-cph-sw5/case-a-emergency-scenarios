import type { Route } from "../admin-routes";
import type { LineGroupLabel } from "../../../shared/auth/line-groups";
type Props = {
  lineGroup: LineGroupLabel;
  editingScenario?: boolean;
  sourceVersion?: string;
  scenarioId: string;
  setScenarioId: (value: string) => void;
  scenarioName: string;
  setScenarioName: (value: string) => void;
  routes: Route[];
  editingLine: boolean;
  lineHasChanges: boolean;
  onGroup: () => void;
  onCreate: () => void;
  onEdit: (route: Route) => void;
  onRemove: (id: number) => void;
  onNext: () => void;
};
export function ScenarioLineSidebar({
  lineGroup,
  editingScenario,
  sourceVersion,
  scenarioId,
  setScenarioId,
  scenarioName,
  setScenarioName,
  routes,
  editingLine,
  lineHasChanges,
  onGroup,
  onCreate,
  onEdit,
  onRemove,
  onNext,
}: Props) {
  return (
    <aside className="admin-sidebar">
      <button className="admin-back" type="button" onClick={onGroup}>
        {editingScenario ? "← Tilbage" : "← Vælg linjegruppe"}
      </button>
      <h1>{editingScenario ? "Rediger scenarie" : "Opret scenarie"}</h1>
      {editingScenario && sourceVersion && (
        <p className="admin-muted">Redigerer version {sourceVersion}</p>
      )}
      <p className="admin-muted">Linjegruppe: {lineGroup}</p>
      <div className="admin-scenario-details">
        <label>
          Scenarie-ID
          <input
            disabled={editingScenario}
            value={scenarioId}
            onChange={(event) => setScenarioId(event.target.value)}
          />
        </label>
        <label>
          Scenarienavn
          <input
            value={scenarioName}
            onChange={(event) => setScenarioName(event.target.value)}
            required
          />
        </label>
      </div>
      <div className="admin-section-heading">
        <h2>Linjer</h2>
        {!editingScenario && (
          <button
            className="admin-primary"
            type="button"
            onClick={onCreate}
            disabled={editingLine}
          >
            Opret linje
          </button>
        )}
      </div>
      {routes.length === 0 ? (
        <p className="admin-muted">Ingen linjer oprettet endnu.</p>
      ) : (
        <ul className="admin-route-list">
          {routes.map((route) => (
            <li key={route.id}>
              <button
                type="button"
                className="admin-route-edit"
                onClick={() => onEdit(route)}
                disabled={editingLine && lineHasChanges}
                aria-label={`Rediger linje ${route.from} til ${route.to}`}
              >
                <span
                  className="admin-route-color"
                  style={{ backgroundColor: route.color }}
                />
                <span>
                  <strong>
                    {route.from} – {route.to}
                  </strong>
                  <small>
                    {route.type === "PENDULUM"
                      ? `Pendul · Spor ${route.track}`
                      : "Tosporsdrift"}{" "}
                    · DID {route.did} · {route.maximumTrains} tog
                  </small>
                </span>
              </button>
              {!editingScenario && (
                <button
                  type="button"
                  onClick={() => onRemove(route.id)}
                  disabled={editingLine}
                  aria-label={`Fjern linje ${route.from} til ${route.to}`}
                >
                  Fjern
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      <button
        className="admin-primary"
        type="button"
        disabled={
          (!editingScenario && routes.length === 0) ||
          editingLine ||
          !scenarioName.trim()
        }
        onClick={onNext}
      >
        Næste: bemanding
      </button>
    </aside>
  );
}
