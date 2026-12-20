import {
  LINE_GROUP_LINES,
  type LineGroup,
} from "../../../shared/auth/line-groups";
import type { MapNetwork } from "../../../shared/network/network";

// Stations in the order the line group's lines pass them, first line first.
export function lineOrder(
  lines: MapNetwork["lines"],
  lineGroup: LineGroup,
): string[] {
  const order = new Set<string>();
  for (const name of LINE_GROUP_LINES[lineGroup])
    for (const pair of lines.find((line) => line.name === name)?.connections ??
      [])
      for (const station of pair) order.add(station);
  return [...order];
}

// Staffed stations first, each group along the line, unknown stations last by name.
export function sortStationChats<Chat extends { name: string }>(
  chats: readonly Chat[],
  isStaffed: (station: string) => boolean,
  order: readonly string[],
): Chat[] {
  const rank = (station: string) => {
    const index = order.indexOf(station);
    return index === -1 ? order.length : index;
  };
  return [...chats].sort(
    (a, b) =>
      Number(isStaffed(b.name)) - Number(isStaffed(a.name)) ||
      rank(a.name) - rank(b.name) ||
      a.name.localeCompare(b.name, "da"),
  );
}
