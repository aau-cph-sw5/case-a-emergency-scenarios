import type { ReactNode } from "react";
import "./AnalystSections.css";

// The analyst dashboard only has one section for now: IncidentTimeline.
// Setting this up to match the setup of the operator dashboard using OperatorSections.
export function AnalystSections({ timeline }: { timeline: ReactNode }) {
  return (
    <div className="analyst-sections">
      <section className="analyst-timeline-panel" aria-label="Tidslinje">
        {timeline}
      </section>
    </div>
  );
}
