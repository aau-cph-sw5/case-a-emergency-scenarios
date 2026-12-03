import { Pressable, StyleSheet, Text, View } from "react-native";
import type { DimensionValue, GestureResponderHandlers } from "react-native";
import Svg, { Path } from "react-native-svg";
import { colors, panelRadius, steward, text } from "../../../shared/Theme";

// The tab is this wide on the screen, and takes touches this much further to
// the left, so it covers little of the list beside it.
const TAB_WIDTH = 32;
const TAB_SLOP = 16;

// Material Symbols' "chat" and "campaign", filled, as Metro uses its icons.
const CHAT_ICON =
  "M240-400h320v-80H240v80Zm0-120h480v-80H240v80Zm0-120h480v-80H240v80ZM80-80v-720q0-33 23.5-56.5T160-880h640q33 0 56.5 23.5T880-800v480q0 33-23.5 56.5T800-240H240L80-80Z";
export const MEGAPHONE_ICON =
  "M720-440v-80h160v80H720Zm48 280-128-96 48-64 128 96-48 64Zm-80-480-48-64 128-96 48 64-128 96ZM200-200v-160h-40q-33 0-56.5-23.5T80-440v-80q0-33 23.5-56.5T160-600h160l200-120v480L320-360h-40v160h-80Zm360-146v-268q27 24 43.5 58.5T620-480q0 41-16.5 75.5T560-346Z";

// The two tabs differ only in these. Global chat's is blue and sits above the
// station chat's black one, so the two are told apart.
const VARIANTS = {
  station: {
    name: "chat med kontrolrummet",
    one: "ny besked",
    many: "nye beskeder",
    label: "CHAT",
    icon: CHAT_ICON,
    background: steward.black,
    top: "58%" as DimensionValue,
    testID: "chat",
  },
  global: {
    name: "global chat",
    one: "ny meddelelse",
    many: "nye meddelelser",
    label: "ALLE",
    icon: MEGAPHONE_ICON,
    background: steward.globalChat.accent,
    top: "40%" as DimensionValue,
    testID: "global-chat",
  },
};

export function ChatTab({
  onPress,
  dragHandlers,
  unread = 0,
  variant = "station",
}: {
  onPress: () => void;
  dragHandlers: GestureResponderHandlers;
  unread?: number;
  variant?: keyof typeof VARIANTS;
}) {
  const tab = VARIANTS[variant];
  return (
    <View
      style={[styles.tab, { backgroundColor: tab.background, top: tab.top }]}
      {...dragHandlers}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={
          unread === 0
            ? `Åbn ${tab.name}`
            : `Åbn ${tab.name}, ${unread} ${unread === 1 ? tab.one : tab.many}`
        }
        onPress={onPress}
        // Narrow so it keeps clear of the list's text, but as easy to hit as
        // a 48 wide button.
        hitSlop={{ left: TAB_SLOP }}
        style={styles.press}
        testID={`${tab.testID}-tab`}
      >
        <TabIcon path={tab.icon} />
        <Text style={styles.label}>{tab.label}</Text>
      </Pressable>
      {unread > 0 && (
        <View
          style={styles.unread}
          testID={`${tab.testID}-unread`}
          importantForAccessibility="no-hide-descendants"
        >
          <Text style={styles.unreadText}>{unread > 9 ? "9+" : unread}</Text>
        </View>
      )}
    </View>
  );
}

export function TabIcon({ path, size = 20 }: { path: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 -960 960 960">
      <Path d={path} fill={colors.textInverse} />
    </Svg>
  );
}

const styles = StyleSheet.create({
  // Sits on the tab's top left corner, outlined in white so it stands out
  // against the tab and the white screen.
  unread: {
    alignItems: "center",
    backgroundColor: steward.chat.controlRoom,
    borderColor: colors.background,
    borderRadius: 11,
    borderWidth: 2,
    height: 22,
    justifyContent: "center",
    left: -11,
    minWidth: 22,
    paddingHorizontal: 3,
    position: "absolute",
    top: -9,
  },
  unreadText: {
    color: steward.chat.onControlRoom,
    fontSize: 11,
    fontWeight: "700",
  },
  tab: {
    borderBottomLeftRadius: panelRadius,
    borderTopLeftRadius: panelRadius,
    height: 96,
    position: "absolute",
    right: 0,
    width: TAB_WIDTH,
  },
  press: {
    alignItems: "center",
    flex: 1,
    gap: 6,
    justifyContent: "center",
  },
  // The word turns to run up the tab, which is too narrow for it across.
  label: {
    ...text.label,
    color: colors.textInverse,
    fontSize: 10,
    marginVertical: 8,
    textAlign: "center",
    transform: [{ rotate: "-90deg" }],
    width: 40,
  },
});
