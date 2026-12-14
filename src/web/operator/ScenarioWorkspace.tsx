import type { ReactNode } from "react";
import type { LineGroupLabel } from "../../shared/auth/line-groups";
import { ScenarioList } from "../scenarios/ScenarioList";
import { useLiveData } from "../data/liveData";
import { useScenario } from "../data/useScenario";
import { OperatorSections } from "../ui/OperatorSections";
import { ScenarioPreview } from "../scenarios/ScenarioPreview";
import { LiveCoverage } from "../station-coverage/LiveCoverage";
import { MetroMap } from "../map/MetroMap";

export function ScenarioWorkspace({
  token,
  selectedId,
  lineGroup,
  onSelect,
  onActivated,
  statusBar,
  statusPopup,
  messagePanel,
}: {
  token: string;
  selectedId: string | null;
  lineGroup: LineGroupLabel;
  onSelect: (id: string | null) => void;
  onActivated?: (scenarioId: string, name: string) => void;
  statusBar?: ReactNode;
  statusPopup?: ReactNode;
  messagePanel?: ReactNode;
}) {
  const { activations } = useLiveData();
  const isActive =
    selectedId !== null && activations.some((a) => a.scenarioId === selectedId);
  const previewId = isActive ? null : selectedId;
  const preview = useScenario(previewId);
  const { scenario } = preview;
  const hasActiveScenario = activations.length > 0;
  const mapScenarioId = selectedId ?? activations.at(-1)?.scenarioId ?? null;

  return (
    <OperatorSections
      statusPopup={statusPopup}
      messagePanel={messagePanel}
      scenarioSelection={
        <>
          <ScenarioList
            token={token}
            selectedId={selectedId}
            onSelect={onSelect}
            onActivated={onActivated ?? (() => {})}
            previewReady={scenario !== null}
            summary={statusBar}
          />
        </>
      }
      map={
        <MetroMap
          token={token}
          lineGroup={lineGroup}
          scenarioId={mapScenarioId}
          scenario={selectedId === null || isActive ? undefined : scenario}
          deployments={
            activations.filter((a) => a.scenarioId === mapScenarioId).at(-1) ??
            null
          }
        />
      }
      coverage={
        <>
          {hasActiveScenario && <LiveCoverage token={token} />}
          {(!hasActiveScenario || previewId !== null) && (
            <ScenarioPreview scenarioId={previewId} preview={preview} />
          )}
        </>
      }
    />
  );
}
