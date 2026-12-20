import { createAudioPlayer } from "expo-audio";
import checkInSound from "../../assets/sounds/check_in.m4a";
import checkOutSound from "../../assets/sounds/check_out.mp3";

// The sound for each status change the server accepted (MET-A-033). A name
// without a sound here is a type error at the call.
const SOUNDS = {
  checkIn: checkInSound,
  checkOut: checkOutSound,
} as const;

export type Confirmation = keyof typeof SOUNDS;

// Plays the confirmation once, so the steward hears that a check-in or
// check-out went through without looking at the phone. Scenario alarms are
// not played here: Android plays them from the push's channel (ADR 0016).
// A sound that fails to play is logged and never fails the status change.
export function playConfirmation(kind: Confirmation): void {
  try {
    const player = createAudioPlayer(SOUNDS[kind]);
    // A player made with createAudioPlayer is not released by itself
    const subscription = player.addListener(
      "playbackStatusUpdate",
      (status) => {
        if (!status.didJustFinish) return;
        subscription.remove();
        player.remove();
      },
    );
    player.play();
  } catch (error) {
    console.warn("Confirmation sound failed:", error);
  }
}
