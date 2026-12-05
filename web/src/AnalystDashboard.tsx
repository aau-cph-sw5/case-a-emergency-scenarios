import { useCallback, useState } from "react";
import { operatorCssVars } from "../../shared/Theme";
import { IncidentPicker } from "./components/IncidentPicker";
import { IncidentTimeline } from "./components/IncidentTimeline";
import { TopBar } from "./components/TopBar";
import { useNetwork } from "./data/useNetwork";
import type { Incident } from "./incidents";
import "./components/OperatorSections.css";
import "./AnalystDashboard.css";

type SelectedIncident = {
  incident: Incident;
  scrollKey: number;
};

export function AnalystDashboard({
  token,
  onLogout,
}: {
  token: string;
  onLogout: () => void;
}) {
  // Keep the selected incident across filter changes and retries so the open
  // timeline stays mounted when the list updates.
  const [selection, setSelection] = useState<SelectedIncident | null>(null);
  const { network } = useNetwork(token);

  const handleSelect = useCallback((incident: Incident) => {
    setSelection((current) => ({
      incident,
      scrollKey: (current?.scrollKey ?? 0) + 1,
    }));
  }, []);

  const handleSelectedRefresh = useCallback((fresh: Incident) => {
    setSelection((current) => {
      if (!current || current.incident.activationId !== fresh.activationId) {
        return current;
      }
      if (
        current.incident.status === fresh.status &&
        current.incident.endedAt === fresh.endedAt &&
        current.incident.scenarioName === fresh.scenarioName
      ) {
        return current;
      }
      return { ...current, incident: fresh };
    });
  }, []);

  return (
    <main className="operator-dashboard" style={operatorCssVars}>
      <TopBar
        beforeName={
          <span className="operator-avatar" aria-hidden="true">
            AN
          </span>
        }
        name="Analyst"
        onLogout={onLogout}
      />
      <div className="analyst-layout">
        <IncidentPicker
          token={token}
          selectedId={selection?.incident.activationId ?? null}
          onSelect={handleSelect}
          onSelectedRefresh={handleSelectedRefresh}
        />

        <IncidentTimeline
          token={token}
          incident={selection?.incident ?? null}
          stationNames={network?.stationNames}
          scrollKey={selection?.scrollKey ?? 0}
        />
      </div>
    </main>
  );
}
