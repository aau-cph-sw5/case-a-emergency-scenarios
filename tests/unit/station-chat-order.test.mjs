import { test } from "node:test";
import assert from "node:assert/strict";
import {
  lineOrder,
  sortStationChats,
} from "../../web/src/components/station-chat-order.ts";

const lines = [
  { name: "M2", tracks: [1], connections: [["C", "E"]] },
  { name: "M3", tracks: [1], connections: [["X", "Y"]] },
  {
    name: "M1",
    tracks: [1, 2],
    connections: [
      ["A", "B"],
      ["B", "C"],
      ["C", "D"],
      ["B", "A"],
    ],
  },
];

test("lineOrder follows the group's lines in order and lists each station once", () => {
  assert.deepEqual(lineOrder(lines, "M1_M2"), ["A", "B", "C", "D", "E"]);
  assert.deepEqual(lineOrder(lines, "M3_M4"), ["X", "Y"]);
  assert.deepEqual(lineOrder([], "M1_M2"), []);
});

test("sortStationChats puts staffed stations first and keeps line order in each group", () => {
  const chats = ["Ø", "D", "Z", "B", "A", "C"].map((name) => ({
    name,
    unread: 0,
  }));
  const staffed = new Set(["C", "A", "Z"]);
  const sorted = sortStationChats(chats, (station) => staffed.has(station), [
    "A",
    "B",
    "C",
    "D",
  ]);
  assert.deepEqual(
    sorted.map(({ name }) => name),
    ["A", "C", "Z", "B", "D", "Ø"],
  );
  assert.equal(chats[0].name, "Ø");
});

test("sortStationChats falls back to Danish name order without a network", () => {
  const sorted = sortStationChats(
    [{ name: "Å" }, { name: "Æ" }, { name: "B" }, { name: "Ø" }],
    () => false,
    [],
  );
  assert.deepEqual(
    sorted.map(({ name }) => name),
    ["B", "Æ", "Ø", "Å"],
  );
});
