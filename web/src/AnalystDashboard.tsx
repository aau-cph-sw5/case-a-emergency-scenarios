import { operatorCssVars } from "../../shared/Theme";
import "./components/OperatorSections.css";
import { IncidentTimeline } from "./components/IncidentTimeline";
import { TopBar } from "./components/TopBar";

// The analyst page, with the incident timeline (MET-A-024)
export function AnalystDashboard({
  token,
  onLogout,
}: {
  token: string;
  onLogout: () => void;
}) {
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
      <IncidentTimeline token={token} />
    </main>
  );
}
