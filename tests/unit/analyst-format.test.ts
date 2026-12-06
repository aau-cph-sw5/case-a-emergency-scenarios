import { test } from "node:test";
import assert from "node:assert/strict";
import {
  describeIncidentEvent,
  formatCopenhagenTime,
  formatDuration,
} from "../../web/src/analyst-format.ts";
import { makeIncidentEvent } from "../helpers/incident-events.ts";

test("formatCopenhagenTime formats winter (CET) and summer (CEST) times in Europe/Copenhagen", () => {
  assert.equal(
    formatCopenhagenTime("2026-01-15T22:30:05.000Z"),
    "15.01.2026 23:30:05",
  );
  assert.equal(
    formatCopenhagenTime("2026-07-14T22:30:05.000Z"),
    "15.07.2026 00:30:05",
  );
});

test("formatCopenhagenTime leaves out the date only on the sameDayAs Copenhagen day", () => {
  // 23:30 and 00:30 summer time are on different Copenhagen days, though both
  // are on 14 July in UTC.
  assert.equal(
    formatCopenhagenTime("2026-07-14T21:30:05Z", {
      sameDayAs: "2026-07-14T05:00:00Z",
    }),
    "23:30:05",
  );
  assert.equal(
    formatCopenhagenTime("2026-07-14T22:30:05Z", {
      sameDayAs: "2026-07-14T21:30:05Z",
    }),
    "15.07.2026 00:30:05",
  );
});

test("formatDuration formats closed durations, clamps negative spans at 0, and returns null for active incidents", () => {
  assert.equal(formatDuration("2026-01-15T10:00:00Z", null), null);
  assert.equal(
    formatDuration("2026-01-15T10:01:00Z", "2026-01-15T10:00:00Z"),
    "0 sek.",
  );
  assert.equal(
    formatDuration("2026-01-15T10:00:00Z", "2026-01-15T10:00:45Z"),
    "45 sek.",
  );
  assert.equal(
    formatDuration("2026-01-15T10:00:00Z", "2026-01-15T10:15:00Z"),
    "15 min.",
  );
  assert.equal(
    formatDuration("2026-01-15T10:00:00Z", "2026-01-15T10:02:10Z"),
    "2 min. 10 sek.",
  );
  assert.equal(
    formatDuration("2026-01-15T10:00:00Z", "2026-01-15T12:00:00Z"),
    "2 t.",
  );
  assert.equal(
    formatDuration("2026-01-15T10:00:00Z", "2026-01-15T11:30:00Z"),
    "1 t. 30 min.",
  );
});

test("describeIncidentEvent describes SCENARIO_ACTIVATED and SCENARIO_STOOD_DOWN v1", () => {
  const activated = describeIncidentEvent(makeIncidentEvent());
  assert.equal(activated.actor, "Kontrolrum");
  assert.equal(activated.summary, "Scenarie aktiveret");
  assert.equal(activated.tone, "scenario");

  const stoodDown = describeIncidentEvent(
    makeIncidentEvent({
      type: "SCENARIO_STOOD_DOWN",
      payload: { scenarioId: "DEMO-001" },
    }),
  );
  assert.equal(stoodDown.actor, "Kontrolrum");
  assert.equal(stoodDown.summary, "Scenarie deaktiveret");
});

test("describeIncidentEvent maps actor labels for every role and actorType branch", () => {
  const cases: Array<
    [{ actorType: "USER" | "SYSTEM"; actorRole: string | null }, string]
  > = [
    [{ actorType: "USER", actorRole: "OPERATOR" }, "Kontrolrum"],
    [{ actorType: "USER", actorRole: "STEWARD" }, "Steward"],
    [{ actorType: "USER", actorRole: "ADMIN" }, "Admin"],
    [{ actorType: "USER", actorRole: "ANALYST" }, "Analytiker"],
    [{ actorType: "SYSTEM", actorRole: null }, "System"],
    [{ actorType: "USER", actorRole: null }, "Ukendt aktør"],
    [{ actorType: "USER", actorRole: "OTHER_ROLE" }, "Ukendt aktør"],
  ];

  for (const [actorFields, expectedActor] of cases) {
    const described = describeIncidentEvent(
      makeIncidentEvent({
        type: "CUSTOM_EVENT",
        actorId: "private-user-id",
        ...actorFields,
      }),
    );
    assert.equal(described.actor, expectedActor);
    assert.ok(!JSON.stringify(described).includes("private-user-id"));
  }
});

test("describeIncidentEvent handles POSITION_REPORTED v1, v2 and v3 with station names and privacy", () => {
  const stations = { KGS: "Kongens Nytorv" };
  const baseSteward = {
    type: "POSITION_REPORTED",
    actorId: "steward-private-99",
    actorRole: "STEWARD",
  };

  const v1 = describeIncidentEvent(
    makeIncidentEvent({
      ...baseSteward,
      schemaVersion: 1,
      payload: { stationId: "KGS" },
    }),
    stations,
  );
  assert.equal(v1.actor, "Steward");
  assert.equal(v1.summary, "Position rapporteret ved Kongens Nytorv");

  const v1NoStation = describeIncidentEvent(
    makeIncidentEvent({
      ...baseSteward,
      schemaVersion: 1,
      payload: {},
    }),
  );
  assert.equal(v1NoStation.summary, "Position rapporteret");

  const v2NotDone = describeIncidentEvent(
    makeIncidentEvent({
      ...baseSteward,
      schemaVersion: 2,
      payload: { stationId: "NOR", taskDone: false },
    }),
    stations,
  );
  assert.equal(v2NotDone.summary, "Position rapporteret ved NOR");

  const v2Done = describeIncidentEvent(
    makeIncidentEvent({
      ...baseSteward,
      schemaVersion: 2,
      payload: { stationId: "KGS", taskDone: true },
    }),
    stations,
  );
  assert.equal(v2Done.summary, "Opgave udført ved Kongens Nytorv");

  const v3Cases: [Record<string, unknown>, string, string][] = [
    [
      { stationId: "KGS", taskDone: false, event: "EN_ROUTE" },
      "På vej til Kongens Nytorv",
      "yellow",
    ],
    [
      { stationId: "KGS", taskDone: false, event: "ARRIVED" },
      "Ankommet ved Kongens Nytorv",
      "green",
    ],
    [
      { stationId: "KGS", taskDone: false, event: "CANCELLED" },
      "Annulleret ved Kongens Nytorv",
      "neutral",
    ],
    [
      { stationId: "KGS", taskDone: false, event: "CHECKED_OUT" },
      "Tjekket ud fra Kongens Nytorv",
      "neutral",
    ],
    [
      { stationId: "KGS", taskDone: true, event: "ARRIVED" },
      "Opgave udført ved Kongens Nytorv",
      "green",
    ],
  ];
  for (const [payload, expectedSummary, expectedTone] of v3Cases) {
    const described = describeIncidentEvent(
      makeIncidentEvent({ ...baseSteward, schemaVersion: 3, payload }),
      stations,
    );
    assert.equal(described.actor, "Steward");
    assert.equal(described.summary, expectedSummary);
    assert.equal(described.tone, expectedTone);
    assert.ok(!JSON.stringify(described).includes("steward-private-99"));
  }
});

test("describeIncidentEvent handles STATION_MESSAGE_WRITTEN v1 and v2 with and without station", () => {
  const stations = { KGS: "Kongens Nytorv" };
  const baseMessage = {
    type: "STATION_MESSAGE_WRITTEN",
    actorType: "SYSTEM" as const,
    actorId: "station-thread",
    actorRole: null,
  };

  const v1 = describeIncidentEvent(
    makeIncidentEvent({
      ...baseMessage,
      schemaVersion: 1,
      payload: {
        station: "KGS",
        text: "Brug for ekstra hjælp",
        writtenAt: "2026-01-15T22:31:00.000Z",
        receivedAt: "2026-01-15T22:31:01.000Z",
      },
    }),
    stations,
  );
  assert.equal(v1.actor, "Kongens Nytorv");
  assert.equal(v1.summary, "Besked ved Kongens Nytorv");
  assert.equal(v1.detail, "Brug for ekstra hjælp");

  const v1NoStation = describeIncidentEvent(
    makeIncidentEvent({
      ...baseMessage,
      schemaVersion: 1,
      payload: { text: "Uden station" },
    }),
  );
  assert.equal(v1NoStation.actor, "Station");
  assert.equal(v1NoStation.summary, "Stationsbesked");

  const v2Station = describeIncidentEvent(
    makeIncidentEvent({
      ...baseMessage,
      schemaVersion: 2,
      payload: {
        station: "KGS",
        sender: "STATION",
        text: "Perron ryddet",
      },
    }),
    stations,
  );
  assert.equal(v2Station.actor, "Kongens Nytorv");
  assert.equal(v2Station.summary, "Besked fra Kongens Nytorv");
  assert.equal(v2Station.detail, "Perron ryddet");

  const v2StationMissing = describeIncidentEvent(
    makeIncidentEvent({
      ...baseMessage,
      schemaVersion: 2,
      payload: { sender: "STATION", text: "Perron ryddet" },
    }),
  );
  assert.equal(v2StationMissing.actor, "Station");
  assert.equal(v2StationMissing.summary, "Besked fra station");

  const v2ControlRoom = describeIncidentEvent(
    makeIncidentEvent({
      ...baseMessage,
      schemaVersion: 2,
      payload: {
        station: "KGS",
        sender: "CONTROL_ROOM",
        text: "Modtaget, hold position",
      },
    }),
    stations,
  );
  assert.equal(v2ControlRoom.actor, "Kontrolrum");
  assert.equal(v2ControlRoom.summary, "Besked til Kongens Nytorv");
  assert.equal(v2ControlRoom.detail, "Modtaget, hold position");

  const v2ControlRoomMissing = describeIncidentEvent(
    makeIncidentEvent({
      ...baseMessage,
      schemaVersion: 2,
      payload: { sender: "CONTROL_ROOM", text: "Hold position" },
    }),
  );
  assert.equal(v2ControlRoomMissing.actor, "Kontrolrum");
  assert.equal(v2ControlRoomMissing.summary, "Besked til station");
});

test("describeIncidentEvent handles ANNOUNCEMENT_SENT v1", () => {
  const described = describeIncidentEvent(
    makeIncidentEvent({
      type: "ANNOUNCEMENT_SENT",
      schemaVersion: 1,
      line: "M1_M2",
      payload: {
        text: "Alle stewards går til tildelte stationer",
      },
    }),
  );
  assert.equal(described.actor, "Kontrolrum");
  assert.equal(described.summary, "Meddelelse til alle stewards (M1/M2)");
  assert.equal(described.detail, "Alle stewards går til tildelte stationer");

  const withoutLine = describeIncidentEvent(
    makeIncidentEvent({
      type: "ANNOUNCEMENT_SENT",
      schemaVersion: 1,
      line: null,
      payload: { text: "Generel besked" },
    }),
  );
  assert.equal(withoutLine.summary, "Meddelelse til alle stewards");
});

test("describeIncidentEvent falls back neutrally for unknown types, versions, and payload variants", () => {
  const unknownType = describeIncidentEvent(
    makeIncidentEvent({
      type: "FUTURE_METRIC_RECORDED",
      schemaVersion: 1,
      actorId: "secret-7",
      actorRole: "STEWARD",
      payload: { value: 123 },
    }),
  );
  assert.equal(unknownType.summary, "FUTURE_METRIC_RECORDED");
  assert.equal(unknownType.actor, "Steward");
  assert.equal(unknownType.tone, "neutral");

  for (const event of [
    makeIncidentEvent({ type: "POSITION_REPORTED", schemaVersion: 99 }),
    makeIncidentEvent({
      type: "POSITION_REPORTED",
      schemaVersion: 3,
      actorRole: "STEWARD",
      payload: { stationId: "KGS", event: "UNKNOWN_ACTION" },
    }),
    makeIncidentEvent({
      type: "STATION_MESSAGE_WRITTEN",
      schemaVersion: 2,
      actorType: "SYSTEM",
      actorRole: null,
      payload: { station: "KGS", sender: "OTHER", text: "Hej" },
    }),
  ]) {
    const described = describeIncidentEvent(event);
    assert.equal(described.summary, event.type);
    assert.equal(described.tone, "neutral");
  }
});
