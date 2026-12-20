import { useEffect } from "react";
import {
  AccessibilityInfo,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import {
  motion,
  panelRadius,
  spacing,
  steward,
  text,
} from "../../../shared/Theme";

// The note at the top of the steward's screen when the control room writes
// while the chat is closed (MET-A-029, #336). It names the control room, shows
// the start of the message, and opens the chat when tapped. It goes by itself
// after motion.messageNoticeMs. A screen reader hears it at once.
//
// Only while the app is open: alerts with the app in the background are
// MET-A-018.
//
// A Global chat announcement uses the same note in Global chat's
// blue, with its own heading, so it is not taken for the station's chat.
// When both show at once, the Global chat note sits offset below the
// station's, so neither covers the other.
export function MessageNotice({
  text: body,
  onOpen,
  onDismiss,
  kind = "station",
  offset = 0,
  onHeight,
}: {
  text: string;
  onOpen: () => void;
  onDismiss: () => void;
  kind?: "station" | "global";
  offset?: number;
  onHeight?: (height: number) => void;
}) {
  const global = kind === "global";
  const spoken = global
    ? `Ny meddelelse i global chat: ${body}`
    : `Ny besked fra kontrolrummet: ${body}`;
  useEffect(() => {
    AccessibilityInfo.announceForAccessibility(spoken);
    const timer = setTimeout(onDismiss, motion.messageNoticeMs);
    return () => clearTimeout(timer);
  }, [spoken, onDismiss]);

  return (
    <View
      style={[styles.wrap, { top: spacing.small + offset }]}
      pointerEvents="box-none"
      onLayout={(event) => onHeight?.(event.nativeEvent.layout.height)}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${spoken}. Åbn chatten`}
        onPress={onOpen}
        style={[styles.notice, global && styles.globalNotice]}
        testID={global ? "global-chat-notice" : "message-notice"}
      >
        <Text style={styles.who}>
          {global
            ? "GLOBAL CHAT · TIL ALLE STEWARDS"
            : "NY BESKED FRA KONTROLRUM"}
        </Text>
        <Text style={styles.body} numberOfLines={2}>
          {body}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  // The steward's screen is already inside the app's safe area, so the top
  // of it is below the notch and the clock.
  wrap: {
    left: spacing.large,
    position: "absolute",
    right: spacing.large,
  },
  notice: {
    backgroundColor: steward.chat.controlRoom,
    borderRadius: panelRadius,
    gap: 4,
    paddingHorizontal: spacing.large,
    paddingVertical: spacing.medium,
  },
  globalNotice: {
    backgroundColor: steward.globalChat.accent,
  },
  who: {
    ...text.label,
    color: steward.chat.onControlRoom,
    fontSize: 10,
  },
  body: {
    color: steward.chat.onControlRoom,
    fontSize: 16,
    lineHeight: 22,
  },
});
