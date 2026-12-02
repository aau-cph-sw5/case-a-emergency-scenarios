import { useCallback, useEffect, useRef, useState } from "react";
import {
  Animated,
  AppState,
  Pressable,
  ScrollView,
  type ScrollViewInstance,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Svg, { Path } from "react-native-svg";
import {
  isAnnouncementEvent,
  isAnnouncementList,
  mergeAnnouncements,
} from "../../../shared/announcements/validate";
import { userIdFromToken } from "../../../shared/auth/login";
import type { Announcement } from "../../../shared/types/v1/announcement";
import {
  colors,
  panelRadius,
  spacing,
  steward,
  text,
} from "../../../shared/Theme";
import { dayAndClockTime } from "../clock-time";
import { ChatTab, MEGAPHONE_ICON, TabIcon } from "../components/ChatTab";
import { WarningIcon } from "../components/MessageBubble";
import { MessageNotice } from "../components/MessageNotice";
import { readJson } from "../data/station-thread";
import {
  lastReadAnnouncementId,
  markGlobalChatRead,
} from "../offline/global-chat-read";
import { socket } from "../socket";
import { useSlideInPanel } from "../useSlideInPanel";

const UNREAD_ON_NEW_PHONE_MS = 12 * 60 * 60 * 1000;

// Global chat: announcements from the control room to all stewards of the line group.
export function GlobalChat({
  token,
  hideTab = false,
  onOpenChange,
  noticeOffset = 0,
}: {
  token: string;
  hideTab?: boolean;
  onOpenChange?: (open: boolean) => void;
  // The height of the station chat's note when it shows, so this note sits
  // below it instead of covering it.
  noticeOffset?: number;
}) {
  const {
    open,
    shown,
    openPanel,
    closePanel,
    tabDragHandlers,
    panelDragHandlers,
    translateX,
  } = useSlideInPanel(onOpenChange);
  const userId = userIdFromToken(token);

  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [readUpTo, setReadUpTo] = useState<number | null>(null);
  const [readKnown, setReadKnown] = useState(userId === null);
  const [notice, setNotice] = useState<string | null>(null);

  const openRef = useRef(open);
  useEffect(() => {
    openRef.current = open;
  }, [open]);
  const announcementsRef = useRef(announcements);
  const readUpToRef = useRef(readUpTo);
  useEffect(() => {
    readUpToRef.current = readUpTo;
  }, [readUpTo]);

  useEffect(() => {
    if (userId === null) return;
    let cancelled = false;
    void lastReadAnnouncementId(userId).then((id) => {
      if (cancelled) return;
      readUpToRef.current = id;
      setReadUpTo(id);
      setReadKnown(true);
    });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  // Opening reads everything shown, so the note and the badge go.
  if (open && notice !== null) setNotice(null);
  const newestId = announcements.at(-1)?.id ?? 0;
  if (open && readKnown && newestId > (readUpTo ?? 0)) setReadUpTo(newestId);
  useEffect(() => {
    if (!open || userId === null || readUpTo === null) return;
    void markGlobalChatRead(userId, readUpTo);
  }, [open, userId, readUpTo]);

  const unread =
    open || !readKnown
      ? 0
      : announcements.filter((item) => item.id > (readUpTo ?? 0)).length;

  // Adds announcements; while closed, the newest unread new one is noted.
  const add = useCallback((added: Announcement[]) => {
    const known = new Set(announcementsRef.current.map((item) => item.id));
    const fresh = added.filter(
      (item) => !known.has(item.id) && item.id > (readUpToRef.current ?? 0),
    );
    announcementsRef.current = mergeAnnouncements(
      announcementsRef.current,
      added,
    );
    setAnnouncements(announcementsRef.current);
    const newest = fresh.sort((a, b) => a.id - b.id).at(-1);
    if (newest !== undefined && !openRef.current) setNotice(newest.text);
  }, []);

  const load = useCallback(() => {
    void readJson("/api/v1/announcements", token, isAnnouncementList).then(
      (result) => {
        setLoaded(true);
        if (result.ok) {
          setLoadError(null);
          if (readUpToRef.current === null && userId !== null) {
            const cutoff = Date.now() - UNREAD_ON_NEW_PHONE_MS;
            const baseline = Math.max(
              0,
              ...result.value
                .filter((item) => Date.parse(item.receivedAt) < cutoff)
                .map((item) => item.id),
            );
            readUpToRef.current = baseline;
            setReadUpTo(baseline);
            void markGlobalChatRead(userId, baseline);
          }
          add(result.value);
        } else setLoadError(result.message);
      },
    );
  }, [token, userId, add]);

  // Read once the read marker is known, and again when the socket reconnects.
  useEffect(() => {
    if (!readKnown) return;
    load();
    const onConnect = () => load();
    const onAnnouncement = (event: unknown) => {
      if (isAnnouncementEvent(event)) add([event.announcement]);
    };
    socket.on("connect", onConnect);
    socket.on("announcement", onAnnouncement);
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") load();
    });
    return () => {
      socket.off("connect", onConnect);
      socket.off("announcement", onAnnouncement);
      subscription.remove();
    };
  }, [readKnown, load, add]);

  const dismissNotice = useCallback(() => setNotice(null), []);
  const scrollRef = useRef<ScrollViewInstance>(null);

  return (
    <>
      {!open && !hideTab && (
        <ChatTab
          variant="global"
          onPress={openPanel}
          dragHandlers={tabDragHandlers}
          unread={unread}
        />
      )}

      {!open && !hideTab && notice !== null && (
        <MessageNotice
          kind="global"
          offset={noticeOffset > 0 ? noticeOffset + spacing.small : 0}
          text={notice}
          onOpen={openPanel}
          onDismiss={dismissNotice}
        />
      )}

      {shown && (
        <Animated.View
          style={[styles.panel, { transform: [{ translateX }] }]}
          accessibilityViewIsModal={open}
          testID="global-chat"
          {...panelDragHandlers}
        >
          <View style={styles.header}>
            <TabIcon path={MEGAPHONE_ICON} size={24} />
            <View style={styles.headerText}>
              <Text style={styles.title} accessibilityRole="header">
                Global chat
              </Text>
              <Text style={styles.subtitle}>
                Fra kontrolrummet til alle stewards
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Luk global chat"
              onPress={closePanel}
              style={styles.close}
            >
              <Text style={styles.closeText}>Luk</Text>
              <Svg width={14} height={14} viewBox="0 0 24 24">
                <Path
                  d="M9 5l7 7-7 7"
                  stroke={steward.globalChat.onAccent}
                  strokeWidth={3}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  fill="none"
                />
              </Svg>
            </Pressable>
          </View>

          <View style={styles.readOnly}>
            <Text style={styles.readOnlyText}>
              Kun til læsning. Du kan ikke svare her. Skriv til kontrolrummet i
              stationens chat.
            </Text>
          </View>

          <ScrollView
            ref={scrollRef}
            style={styles.fill}
            contentContainerStyle={styles.list}
            onContentSizeChange={() =>
              scrollRef.current?.scrollToEnd({ animated: false })
            }
          >
            {!loaded && announcements.length === 0 && (
              <Text style={styles.info}>Henter meddelelser…</Text>
            )}
            {loaded && !loadError && announcements.length === 0 && (
              <Text style={styles.info}>Ingen meddelelser endnu.</Text>
            )}
            {announcements.map((item) => (
              <AnnouncementCard key={item.id} announcement={item} />
            ))}
            {loadError && (
              <View style={styles.loadError}>
                <View style={styles.loadErrorRow}>
                  <WarningIcon />
                  <Text style={styles.loadErrorText} accessibilityRole="alert">
                    Meddelelserne kunne ikke hentes. {loadError}
                  </Text>
                </View>
                <Pressable accessibilityRole="button" onPress={load}>
                  <Text style={styles.link}>Prøv igen</Text>
                </Pressable>
              </View>
            )}
          </ScrollView>
        </Animated.View>
      )}
    </>
  );
}

// One announcement: who sent it and when, above the text.
function AnnouncementCard({ announcement }: { announcement: Announcement }) {
  const time = dayAndClockTime(announcement.writtenAt);
  return (
    <View
      style={styles.card}
      accessible
      accessibilityLabel={`${announcement.senderName}, ${time}: ${announcement.text}`}
    >
      <View style={styles.cardHead}>
        <Text style={styles.sender}>{announcement.senderName}</Text>
        <Text style={styles.time}>{time}</Text>
      </View>
      <Text style={styles.body}>{announcement.text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  panel: {
    backgroundColor: colors.background,
    bottom: 0,
    left: 0,
    position: "absolute",
    right: 0,
    top: 0,
  },
  header: {
    alignItems: "center",
    backgroundColor: steward.globalChat.accent,
    flexDirection: "row",
    gap: spacing.medium,
    paddingHorizontal: spacing.large,
    paddingVertical: spacing.medium,
  },
  headerText: {
    flex: 1,
  },
  title: {
    ...text.header,
    color: steward.globalChat.onAccent,
    fontSize: 20,
    fontWeight: "700",
  },
  subtitle: {
    color: steward.globalChat.onAccent,
    fontSize: 13,
    marginTop: 2,
  },
  close: {
    alignItems: "center",
    borderColor: steward.globalChat.onAccent,
    borderRadius: panelRadius,
    borderWidth: 1.5,
    flexDirection: "row",
    gap: 4,
    minHeight: 44,
    paddingHorizontal: spacing.medium,
  },
  closeText: {
    color: steward.globalChat.onAccent,
    fontSize: 15,
    fontWeight: "700",
  },
  readOnly: {
    backgroundColor: steward.globalChat.tint,
    borderRadius: panelRadius,
    marginHorizontal: spacing.large,
    marginTop: spacing.medium,
    paddingHorizontal: spacing.medium,
    paddingVertical: 10,
  },
  readOnlyText: {
    color: colors.text,
    fontSize: 14,
  },
  list: {
    gap: spacing.medium,
    padding: spacing.large,
  },
  card: {
    borderLeftColor: steward.globalChat.accent,
    borderLeftWidth: 4,
    borderRadius: panelRadius,
    backgroundColor: steward.strip,
    gap: 4,
    paddingHorizontal: spacing.medium,
    paddingVertical: 10,
  },
  cardHead: {
    flexDirection: "row",
    gap: spacing.small,
    justifyContent: "space-between",
  },
  sender: {
    ...text.label,
    color: steward.globalChat.accent,
    flexShrink: 1,
    fontSize: 12,
  },
  time: {
    color: steward.muted,
    fontSize: 12,
  },
  body: {
    color: colors.text,
    fontSize: 16,
    lineHeight: 22,
  },
  info: {
    color: steward.muted,
    fontSize: 14,
    textAlign: "center",
  },
  loadError: {
    alignItems: "center",
    gap: 6,
  },
  loadErrorRow: {
    alignItems: "flex-start",
    flexDirection: "row",
    gap: 6,
  },
  loadErrorText: {
    color: steward.nobody,
    flexShrink: 1,
    fontSize: 13,
    fontWeight: "700",
  },
  link: {
    color: colors.text,
    fontSize: 14,
    fontWeight: "700",
    paddingVertical: 4,
    textDecorationLine: "underline",
  },
});
