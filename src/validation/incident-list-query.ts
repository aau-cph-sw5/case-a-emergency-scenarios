import { isLineGroup, LINE_GROUPS } from "../../shared/auth/line-groups.js";
import type { IncidentListFilter } from "../repositories/activation-repository.js";

// A real calendar date from year 1000 to 9999, YYYY-MM-DD.
function isCalendarDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^[1-9]\d{3}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

// Checks the query of GET /api/v1/incidents. A repeated parameter arrives as
// an array and is refused. The database turns the dates into Copenhagen days.
export function parseIncidentListQuery(query: {
  from?: unknown;
  to?: unknown;
  lineGroup?: unknown;
}): { ok: true; filter: IncidentListFilter } | { ok: false; message: string } {
  const { from, to, lineGroup } = query;
  if (from !== undefined && !isCalendarDate(from)) {
    return { ok: false, message: "from must be a calendar date YYYY-MM-DD" };
  }
  if (to !== undefined && !isCalendarDate(to)) {
    return { ok: false, message: "to must be a calendar date YYYY-MM-DD" };
  }
  if (from !== undefined && to !== undefined && from > to) {
    return { ok: false, message: "from must not be after to" };
  }
  if (lineGroup !== undefined && !isLineGroup(lineGroup)) {
    return {
      ok: false,
      message: `lineGroup must be one of ${LINE_GROUPS.join(", ")}`,
    };
  }
  return { ok: true, filter: { from, to, lineGroup } };
}
