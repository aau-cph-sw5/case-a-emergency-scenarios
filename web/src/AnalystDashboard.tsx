import "./components/OperatorSections.css";
import { IncidentTimeline } from "./components/IncidentTimeline";
import { AnalystSections } from "./components/AnalystSections";

// The analyst page, with the incident timeline (From MET-A-024)
export function AnalystDashboard({
  token,
  onLogout,
}: {
  token: string;
  onLogout: () => void;
}) {
  return (
    <main className="operator-dashboard">
      <header className="operator-topbar">
        <div className="operator-brand">
          <span className="brand-mark" aria-hidden="true">
            M
          </span>
          <strong>Metro Service</strong>
        </div>
        <div className="operator-profile">
          <span className="operator-avatar" aria-hidden="true">
            AN
          </span>
          <strong>Analyst</strong>
          <button className="logout-button" onClick={onLogout} type="button">
            Log ud
          </button>
        </div>
      </header>

      <AnalystSections timeline={<IncidentTimeline token={token} />} />
    </main>
  );
}
