import type { ReactNode } from "react";
import "./AnalystSections.css";

// The analyst dashboard has three sections: incidents, timeline and details.
// Setting this up to match the setup of the operator dashboard using OperatorSections.
export function AnalystSections({
  incidents,
  timeline,
  details,
}: {
  incidents: ReactNode;
  timeline: ReactNode;
  details: ReactNode;
}) {
  return (
    <div className="analyst-sections">
      <section className="analyst-panel" aria-label="Hændelser">
        {incidents}
      </section>
      <section className="analyst-panel" aria-label="Tidslinje">
        {timeline}
      </section>
      <section className="analyst-panel" aria-label="Detaljer">
        {details}
      </section>
    </div>
  );
}
