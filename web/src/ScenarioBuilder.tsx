import type { ReactNode } from "react";
import { AdminScenarioList } from "./components/AdminScenarioList";
import MapRender from "../../shared/MapRenderer";
import { ConfirmDialog } from "./components/ConfirmDialog";
import { useScenarioBuilder } from "./useScenarioBuilder";
import { ScenarioStaffing } from "./components/ScenarioStaffing";
import { ScenarioLineSidebar } from "./components/ScenarioLineSidebar";
import { ScenarioLineMap } from "./components/ScenarioLineMap";
import { ScenarioLineForm } from "./components/ScenarioLineForm";
import { TopBar } from "./components/TopBar";
import { operatorCssVars } from "../../shared/Theme";
import "./AdminDashboard.css";

export function ScenarioBuilder({
  token,
  onLogout,
  onUsers,
  homeActions,
}: {
  token: string;
  onLogout: () => void;
  onUsers: () => void;
  homeActions?: ReactNode;
}) {
  const builder = useScenarioBuilder(token);
  const { network, networkError, retryNetwork, view, setView, lineGroup } =
    builder;
  const {
    scenarioId,
    setScenarioId,
    scenarioName,
    setScenarioName,
    routes,
    setRoutes,
    staffing,
    setStaffing,
    saving,
    saveError,
    createdId,
    createdVersion,
    edit,
    beginEdit,
    editError,
    loadingEdit,
  } = builder;
  const {
    editingLine,
    editingRouteId,
    lineHasChanges,
    from,
    setFrom,
    to,
    setTo,
    selectedStops,
    setSelectedStops,
    setManualType,
    changeOperationType,
    track,
    changeTrack,
    lineColor,
    setLineColor,
    did,
    setDid,
    maximumTrains,
    setMaximumTrains,
    pathIndex,
    setPathIndex,
  } = builder;
  const {
    baseLines,
    stationPositions,
    stations,
    mapViewBox,
    ringStops,
    canCloseRing,
    type,
    choices,
    path,
    routeRepeatsStations,
    ringStations,
    roundtripAllowed,
    backgroundLines,
    backgroundColors,
    mapLines,
    unshownRoutes,
    colors,
    mapCrossovers,
    mapTurnbackExtensions,
    mapStops,
    turnbacks,
  } = builder;
  const {
    discardDraft,
    confirmDiscard,
    pendingDiscard,
    answerDiscard,
    navigate,
    selectGroup,
    resetLineDraft,
    startLine,
    editLine,
    updateSelectedStops,
    clearSelectedStops,
    selectStation,
    addLine,
    saveScenario,
    createAnother,
  } = builder;
  return (
    <main className="admin-dashboard" style={operatorCssVars}>
      <TopBar
        name="Admin"
        onLogout={() => {
          confirmDiscard(() => {
            discardDraft();
            setView("home");
            onLogout();
          });
        }}
      />
      {pendingDiscard && (
        <ConfirmDialog
          message="Vil du forlade scenariet? Dine ændringer bliver slettet."
          confirmLabel="Forlad scenariet"
          onConfirm={() => answerDiscard(true)}
          onCancel={() => answerDiscard(false)}
        />
      )}
      {view === "home" && (
        <div className="admin-content">
          <section className="admin-home">
            <h1>Admin</h1>
            <p className="admin-home-intro">Vælg, hvad du vil administrere.</p>
            <div className="admin-home-actions">
              <button
                className="admin-home-card"
                type="button"
                onClick={() => navigate("scenarios")}
              >
                <strong>Scenarier</strong>
                <span>Opret og administrer scenarier</span>
              </button>
              <button
                className="admin-home-card"
                type="button"
                onClick={onUsers}
              >
                <strong>Brugere</strong>
                <span>Administrer brugere og roller</span>
              </button>
              {homeActions}
            </div>
          </section>
        </div>
      )}
      {view === "scenarios" && (
        <div className="admin-content">
          <section className="admin-scenarios">
            <button
              className="admin-back"
              type="button"
              onClick={() => navigate("home")}
            >
              ← Tilbage
            </button>
            {editError && <p role="alert">{editError}</p>}
            {loadingEdit && <p role="status">Åbner scenarie…</p>}
            <AdminScenarioList
              token={token}
              onEdit={(id, versionId) => void beginEdit(id, versionId)}
              onCreate={() => navigate("group")}
              loadingEdit={loadingEdit}
              network={network}
            />
          </section>
        </div>
      )}
      {view === "complete" && (
        <div className="admin-content" role="status">
          <h1>{edit ? "Scenarie opdateret" : "Scenarie oprettet"}</h1>
          <p>
            Scenarie {createdId}
            {createdVersion ? ` · version ${createdVersion}` : ""} er gemt.
          </p>
          <button
            type="button"
            className="admin-primary"
            onClick={createAnother}
          >
            Opret et nyt scenarie
          </button>
          <button
            type="button"
            className="admin-secondary"
            onClick={() => navigate("scenarios")}
          >
            Tilbage til scenarier
          </button>
        </div>
      )}
      {view === "group" && (
        <div className="admin-content">
          <section className="admin-group">
            <button
              className="admin-back"
              type="button"
              onClick={() => navigate("scenarios")}
            >
              ← Tilbage
            </button>
            <h1>Opret scenarie</h1>
            <p>Vælg linjegruppe</p>
            {routes.length > 0 && (
              <p className="admin-muted">
                Vælger du en anden linjegruppe, fjernes de oprettede linjer.
              </p>
            )}
            <div className="admin-group-choices">
              <button type="button" onClick={() => selectGroup("M1/M2")}>
                M1 / M2
              </button>
              <button type="button" onClick={() => selectGroup("M3/M4")}>
                M3 / M4
              </button>
            </div>
          </section>
        </div>
      )}
      {view === "staffing" && (
        <ScenarioStaffing
          unshownRoutes={unshownRoutes}
          stations={[
            ...new Set(baseLines.flatMap((line) => line.connections.flat())),
          ]}
          stationNames={network?.stationNames}
          stoppingStations={routes.flatMap(
            (route) => route.stops ?? route.stations,
          )}
          renderMap={(onStationPress, markedStations) => (
            <div className="admin-map" aria-label={`Metrokort ${lineGroup}`}>
              <p className="admin-map-legend">
                <span aria-hidden="true">●</span> Station med stop · Rød:
                bemanding
              </p>
              <div className="admin-map-background" aria-hidden="true">
                <MapRender
                  lines={backgroundLines}
                  colors={backgroundColors}
                  showLineButtons={false}
                  viewBox={mapViewBox}
                  positions={stationPositions}
                  ringStations={ringStations}
                  availableSegments={network?.segments}
                  crossovers={[]}
                />
              </div>
              <div className="admin-map-foreground">
                <MapRender
                  lines={mapLines}
                  colors={colors}
                  showLineButtons={false}
                  viewBox={mapViewBox}
                  positions={stationPositions}
                  ringStations={ringStations}
                  availableSegments={network?.segments}
                  crossovers={mapCrossovers}
                  turnbackExtensions={mapTurnbackExtensions}
                  markedStations={markedStations}
                  stopStations={mapStops}
                  highlightColor="#b42420"
                  onStationPress={onStationPress}
                />
              </div>
            </div>
          )}
          staffing={staffing}
          setStaffing={setStaffing}
          onBack={() => setView("editor")}
          scenarioId={scenarioId}
          setScenarioId={setScenarioId}
          editingScenario={Boolean(edit)}
          onSave={() => void saveScenario()}
          saving={saving}
          saveError={saveError}
        />
      )}
      {view === "editor" && !network && (
        <div className="admin-content" role="alert">
          <button
            className="admin-back"
            type="button"
            onClick={() => navigate("group")}
          >
            ← Vælg linjegruppe
          </button>
          <p>{networkError ?? "Indlæser metronetværk…"}</p>
          {networkError && (
            <button
              className="admin-secondary"
              type="button"
              onClick={retryNetwork}
            >
              Prøv igen
            </button>
          )}
        </div>
      )}
      {view === "editor" && network?.incomplete && (
        <div className="admin-content" role="alert">
          <button
            className="admin-back"
            type="button"
            onClick={() => navigate("group")}
          >
            ← Vælg linjegruppe
          </button>
          <p>
            Metronetværket er ufuldstændigt. Kontrollér netværksdata og prøv
            igen.
          </p>
          <button
            className="admin-secondary"
            type="button"
            onClick={retryNetwork}
          >
            Prøv igen
          </button>
        </div>
      )}
      {view === "editor" && network && !network.incomplete && (
        <div className="admin-workspace">
          <ScenarioLineSidebar
            lineGroup={lineGroup}
            editingScenario={Boolean(edit)}
            sourceVersion={edit?.sourceVersion}
            scenarioId={scenarioId}
            setScenarioId={setScenarioId}
            scenarioName={scenarioName}
            setScenarioName={setScenarioName}
            routes={routes}
            editingLine={editingLine}
            lineHasChanges={lineHasChanges}
            onGroup={() => navigate(edit ? "scenarios" : "group")}
            onCreate={() => startLine()}
            onEdit={editLine}
            onRemove={(id) =>
              setRoutes((previous) =>
                previous.filter((route) => route.id !== id),
              )
            }
            onNext={() => setView("staffing")}
          />
          <ScenarioLineMap
            unshownRoutes={unshownRoutes}
            editingScenario={Boolean(edit)}
            lineGroup={lineGroup}
            editingLine={editingLine}
            from={from}
            to={to}
            selectedStops={selectedStops}
            path={path}
            canCloseRing={canCloseRing}
            onSelectAll={() => {
              if (path) setSelectedStops(path);
            }}
            onCloseRing={() => {
              setSelectedStops(ringStops);
              setFrom(ringStops[0]);
              setTo(ringStops[0]);
              setManualType("ROUNDTRIP");
              setPathIndex(0);
            }}
            onClear={clearSelectedStops}
            backgroundLines={backgroundLines}
            mapLines={mapLines}
            backgroundColors={backgroundColors}
            colors={colors}
            mapViewBox={mapViewBox}
            stationPositions={stationPositions}
            ringStations={ringStations}
            availableSegments={network.segments}
            mapCrossovers={mapCrossovers}
            mapTurnbackExtensions={mapTurnbackExtensions}
            mapStops={mapStops}
            selectStation={selectStation}
          />
          <aside className="admin-form-panel">
            <h2>
              {editingLine
                ? editingRouteId === null
                  ? "Opret linje"
                  : "Rediger linje"
                : "Linjedetaljer"}
            </h2>
            {editingLine ? (
              <ScenarioLineForm
                editingScenario={Boolean(edit)}
                from={from}
                to={to}
                stations={stations}
                stationNames={network.stationNames}
                updateSelectedStops={updateSelectedStops}
                type={type}
                setManualType={changeOperationType}
                track={track}
                setTrack={changeTrack}
                lineColor={lineColor}
                setLineColor={setLineColor}
                did={did}
                setDid={setDid}
                maximumTrains={maximumTrains}
                setMaximumTrains={setMaximumTrains}
                pathIndex={pathIndex}
                setPathIndex={setPathIndex}
                choices={edit && path ? [path] : choices}
                path={path}
                routeRepeatsStations={routeRepeatsStations}
                roundtripAllowed={roundtripAllowed}
                turnbacks={turnbacks}
                editingRouteId={editingRouteId}
                lineHasChanges={lineHasChanges}
                addLine={addLine}
                onCancel={() => {
                  resetLineDraft();
                  navigate("editor", lineGroup);
                }}
              />
            ) : (
              <p className="admin-muted">
                Klik på en station på kortet, eller vælg Opret linje.
              </p>
            )}
          </aside>
        </div>
      )}
    </main>
  );
}
