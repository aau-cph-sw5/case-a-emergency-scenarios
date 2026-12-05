// The Android notification channels the server sends pushes on and the app
// creates (ADR 0014). A scenario start and end each get their own channel,
// because a channel has one sound, and both ring on a silent phone (ADR 0016).
export const SCENARIO_START_CHANNEL_ID = "scenario-start";
export const SCENARIO_END_CHANNEL_ID = "scenario-end";
export const STATION_CHANNEL_ID = "station-messages";
export const ANNOUNCEMENT_CHANNEL_ID = "announcements";
