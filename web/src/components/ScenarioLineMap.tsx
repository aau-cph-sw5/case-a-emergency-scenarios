import MapRender from "../../../shared/MapRenderer";
import type { LineGroupLabel } from "../../../shared/auth/line-groups";
type MapProps = Parameters<typeof MapRender>[0];
type Props = {
  lineGroup: LineGroupLabel;
  unshownRoutes?: number[];
  editingScenario?: boolean;
  editingLine: boolean;
  from: string;
  to: string;
  selectedStops: string[];
  path?: string[];
  canCloseRing: boolean;
  onSelectAll: () => void;
  onCloseRing: () => void;
  onClear: () => void;
  backgroundLines: MapProps["lines"];
  mapLines: MapProps["lines"];
  backgroundColors: MapProps["colors"];
  colors: MapProps["colors"];
  mapViewBox?: string;
  stationPositions: MapProps["positions"];
  ringStations: string[];
  availableSegments: MapProps["availableSegments"];
  mapCrossovers: MapProps["crossovers"];
  mapTurnbackExtensions?: MapProps["turnbackExtensions"];
  mapStops: string[];
  selectStation: (station: string) => void;
};
export function ScenarioLineMap({
  lineGroup,
  unshownRoutes = [],
  editingScenario,
  editingLine,
  from,
  to,
  selectedStops,
  path,
  canCloseRing,
  onSelectAll,
  onCloseRing,
  onClear,
  backgroundLines,
  mapLines,
  backgroundColors,
  colors,
  mapViewBox,
  stationPositions,
  ringStations,
  availableSegments,
  mapCrossovers,
  mapTurnbackExtensions,
  mapStops,
  selectStation,
}: Props) {
  return (
    <section className="admin-map-panel" aria-label="Kort">
      <h2>Oversigt</h2>
      <p className="admin-map-instruction" aria-live="polite">
        {editingScenario
          ? "Ruten kan ikke ændres under redigering."
          : !editingLine
            ? "Klik på en station for at starte en linje."
            : !from
              ? "Vælg linjens startstation på kortet."
              : !to
                ? `Start: ${from}. Klik på næste station, hvor toget skal standse.`
                : `Valgt: ${selectedStops.join(" → ")}. Klik på en station for at vælge eller fjerne den.`}
      </p>
      {mapTurnbackExtensions && mapTurnbackExtensions.length > 0 && (
        <p className="admin-map-instruction">
          Vending efter endestationen:{" "}
          {mapTurnbackExtensions
            .map((turn) => `${turn.from} mod ${turn.toward}`)
            .join(", ")}
          . Vendingen sker før næste station, som ikke tilføjes som stop.
          Kontrollér, at sporskiftet kan benyttes.
        </p>
      )}
      {unshownRoutes.length > 0 && (
        <p className="admin-notice" role="status">
          Linje {unshownRoutes.join(", ")} kan kun vises delvist eller slet ikke
          på kortet. Den gemte rute forbliver uændret, når du gemmer.
        </p>
      )}
      <div className="admin-map" aria-label={`Metrokort ${lineGroup}`}>
        <p className="admin-map-legend">
          <span aria-hidden="true">●</span>{" "}
          {editingLine ? "Stop på linjen" : "Station med stop"}
        </p>
        {editingLine && selectedStops.length > 0 && (
          <div className="admin-selected-stops">
            {!editingScenario &&
              path?.some((station) => !selectedStops.includes(station)) && (
                <button type="button" onClick={onSelectAll}>
                  Vælg alle
                </button>
              )}
            <details>
              <summary>{new Set(selectedStops).size} stationer valgt</summary>
              <p>{selectedStops.join(" → ")}</p>
            </details>
            {!editingScenario && canCloseRing && (
              <button type="button" onClick={onCloseRing}>
                Luk M3-ringen
              </button>
            )}
            {!editingScenario && (
              <button type="button" onClick={onClear}>
                Ryd valg
              </button>
            )}
          </div>
        )}
        <div className="admin-map-background" aria-hidden="true">
          <MapRender
            key={lineGroup}
            lines={backgroundLines}
            colors={backgroundColors}
            showLineButtons={false}
            viewBox={mapViewBox}
            positions={stationPositions}
            ringStations={ringStations}
            availableSegments={availableSegments}
            crossovers={[]}
          />
        </div>
        <div className="admin-map-foreground">
          <MapRender
            key={`scenario-${lineGroup}`}
            lines={mapLines}
            colors={colors}
            showLineButtons={false}
            viewBox={mapViewBox}
            positions={stationPositions}
            ringStations={ringStations}
            availableSegments={availableSegments}
            crossovers={mapCrossovers}
            turnbackExtensions={mapTurnbackExtensions}
            markedStations={editingLine ? selectedStops : []}
            stopStations={mapStops}
            highlightColor="#b42420"
            onStationPress={editingScenario ? undefined : selectStation}
          />
        </div>
      </div>
    </section>
  );
}
