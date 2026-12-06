import { useState } from "react";
import { operatorCssVars } from "../../shared/Theme";
import { AdministrationLog } from "./components/AdministrationLog";
import { TopBar } from "./components/TopBar";
import { UserAdmin } from "./components/UserAdmin";
import { ScenarioBuilder } from "./ScenarioBuilder";

type Page = "home" | "users" | "logs";

export function AdminDashboard({
  token,
  onLogout,
}: {
  token: string;
  onLogout: () => void;
}) {
  const [page, setPage] = useState<Page>("home");
  if (page === "home")
    return (
      <ScenarioBuilder
        token={token}
        onLogout={onLogout}
        onUsers={() => setPage("users")}
        homeActions={
          <button
            className="admin-home-card"
            type="button"
            onClick={() => setPage("logs")}
          >
            <strong>Aktivitetslog</strong>
            <span>Se ændringer af brugere og scenarier</span>
          </button>
        }
      />
    );
  return (
    <main
      className="admin-dashboard user-admin-dashboard"
      style={operatorCssVars}
    >
      <TopBar name="Admin" onLogout={onLogout} />
      <div className="admin-content">
        <button
          className="admin-back user-admin-back"
          type="button"
          onClick={() => setPage("home")}
        >
          Tilbage
        </button>
        {page === "logs" ? (
          <AdministrationLog key={token} token={token} />
        ) : (
          <UserAdmin token={token} onLogout={onLogout} />
        )}
      </div>
    </main>
  );
}
