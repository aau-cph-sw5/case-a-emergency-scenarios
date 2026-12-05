import { useState } from "react";
import { operatorCssVars } from "../../shared/Theme";
import { IncidentPicker } from "./components/IncidentPicker";
import { TopBar } from "./components/TopBar";
import type { Incident } from "./incidents";
import "./components/OperatorSections.css";
import "./AnalystDashboard.css";

export function AnalystDashboard({
  token,
  onLogout,
}: {
  token: string;
  onLogout: () => void;
}) {
  const [selectedIncident, setSelectedIncident] = useState<Incident | null>(
    null,
  );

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
          selectedId={selectedIncident?.activationId ?? null}
          onSelect={setSelectedIncident}
        />

        <section
          className="analyst-card"
          aria-labelledby="analyst-timeline-heading"
        >
          <div className="analyst-empty-selection">
            <span className="operator-eyebrow">TIDSLINJE</span>
            <h2 id="analyst-timeline-heading">Vælg en hændelse</h2>
            <p>Vælg en hændelse i listen for at følge dens hændelsesforløb.</p>
          </div>
        </section>
      </div>
    </main>
  );
}
