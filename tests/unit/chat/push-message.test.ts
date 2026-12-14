import { test } from "node:test";
import assert from "node:assert/strict";
import { setTimeout as delay } from "node:timers/promises";
import {
  ANNOUNCEMENT_CHANNEL_ID,
  SCENARIO_END_CHANNEL_ID,
  SCENARIO_START_CHANNEL_ID,
  STATION_CHANNEL_ID,
} from "../../../src/shared/push-channels.js";
import {
  announcementMessage,
  inLineGroupOrder,
  scenarioMessage,
  stationMessage,
  deadTokensIn,
  notifyStationMessage,
} from "../../../src/api/services/push-service.js";
import type { BatchResponse } from "firebase-admin/messaging";
import { authSessionRepository } from "../../../src/api/repositories/auth-session-repository.js";

test("a global chat push goes on its own channel, is never collapsed and expires after an hour", () => {
  const message = announcementMessage(["a", "b"]);

  assert.deepEqual(message.tokens, ["a", "b"]);
  assert.equal(message.android?.collapseKey, undefined);
  assert.equal(message.android?.ttl, 60 * 60 * 1000);
  assert.equal(message.android?.priority, "high");
  assert.equal(
    message.android?.notification?.channelId,
    ANNOUNCEMENT_CHANNEL_ID,
  );
});

test("a global chat push carries no message text", () => {
  assert.deepEqual(announcementMessage(["token"]).notification, {
    title: "Global chat",
    body: "Ny meddelelse fra kontrolrummet til alle stewards",
  });
});

// ADR 0014: what a phone offline at send time gets
test("a scenario push replaces an older one for the same line group and expires after an hour", () => {
  const message = scenarioMessage(
    ["token"],
    "M3_M4",
    "started",
    "Brand på Nørreport",
  );

  assert.deepEqual(message.tokens, ["token"]);
  assert.equal(message.android?.collapseKey, "scenario-M3_M4");
  assert.equal(message.android?.ttl, 60 * 60 * 1000);
  assert.equal(message.android?.priority, "high");
});

// ADR 0016: each channel has its own alarm sound on the phone
test("a scenario start and end go out on their own channels", () => {
  const started = scenarioMessage(["token"], "M1_M2", "started", "Brand");
  const ended = scenarioMessage(["token"], "M1_M2", "ended", "Brand");

  assert.equal(
    started.android?.notification?.channelId,
    SCENARIO_START_CHANNEL_ID,
  );
  assert.equal(ended.android?.notification?.channelId, SCENARIO_END_CHANNEL_ID);
  assert.notEqual(SCENARIO_START_CHANNEL_ID, STATION_CHANNEL_ID);
  assert.notEqual(SCENARIO_END_CHANNEL_ID, STATION_CHANNEL_ID);
});

test("a scenario push says whether the scenario started or ended", () => {
  const started = scenarioMessage(["token"], "M1_M2", "started", "Brand");
  const ended = scenarioMessage(["token"], "M1_M2", "ended", "Brand");

  assert.deepEqual(started.notification, {
    title: "Scenarie startet",
    body: "Brand",
  });
  assert.deepEqual(ended.notification, {
    title: "Scenarie afsluttet",
    body: "Brand",
  });
});
test("a station chat push is never collapsed and expires after an hour", () => {
  const message = stationMessage(["token"], "NOR");

  assert.deepEqual(message.tokens, ["token"]);
  assert.equal(message.android?.collapseKey, undefined);
  assert.equal(message.android?.ttl, 60 * 60 * 1000);
  assert.equal(message.android?.priority, "high");
  assert.equal(message.android?.notification?.channelId, STATION_CHANNEL_ID);
});
test("a station chat push carries only the station, not the sender", () => {
  const message = stationMessage(["token"], "NOR");

  assert.deepEqual(message.notification, {
    title: "Stationsmeddelelse",
    body: "NOR",
  });
  assert.equal(message.data, undefined);
});

test("a line group's pushes go out in order, so a slow 'ended' cannot overtake 'started'", async () => {
  const sent: string[] = [];

  await Promise.all([
    inLineGroupOrder("M1_M2", async () => {
      await delay(20);
      sent.push("ended");
    }),
    inLineGroupOrder("M1_M2", async () => {
      sent.push("started");
    }),
  ]);

  assert.deepEqual(sent, ["ended", "started"]);
});
test("only tokens FCM rejects for good are cleared", (t) => {
  t.mock.method(console, "error", () => {});
  const result = {
    successCount: 1,
    failureCount: 2,
    responses: [
      { success: true },
      {
        success: false,
        error: {
          code: "messaging/registration-token-not-registered",
          message: "",
        },
      },
      {
        success: false,
        error: { code: "messaging/internal-error", message: "" },
      },
    ],
  } as unknown as BatchResponse;

  assert.deepEqual(deadTokensIn(["a", "b", "c"], result), ["b"]);
});

test("a station push without Firebase credentials does not even look up recipients", async (t) => {
  const saved = process.env.GOOGLE_APPLICATION_CREDENTIALS;
  t.after(() => {
    if (saved === undefined) delete process.env.GOOGLE_APPLICATION_CREDENTIALS;
    else process.env.GOOGLE_APPLICATION_CREDENTIALS = saved;
  });
  process.env.GOOGLE_APPLICATION_CREDENTIALS = "";
  t.mock.method(console, "warn", () => {});
  const lookup = t.mock.method(
    authSessionRepository,
    "findStationStewardPushTokens",
    async () => ["token"],
  );

  await notifyStationMessage(1, "VAN", null);

  assert.equal(lookup.mock.callCount(), 0);
});
