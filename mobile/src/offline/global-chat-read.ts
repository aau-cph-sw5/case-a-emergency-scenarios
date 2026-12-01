import AsyncStorage from "@react-native-async-storage/async-storage";

// The newest Global chat announcement a steward has already read, kept on
// the phone so the unread badge survives disconnects and restarts.

const KEY_PREFIX = "global-chat-read/";

function key(userId: string): string {
  return `${KEY_PREFIX}${userId}`;
}

export async function lastReadAnnouncementId(
  userId: string,
): Promise<number | null> {
  try {
    const raw = await AsyncStorage.getItem(key(userId));
    if (raw === null) return null;
    const id = Number(raw);
    return Number.isSafeInteger(id) ? id : null;
  } catch {
    return null;
  }
}

export async function markGlobalChatRead(
  userId: string,
  announcementId: number,
): Promise<void> {
  const existing = await lastReadAnnouncementId(userId);
  if (existing !== null && existing >= announcementId) return;
  try {
    await AsyncStorage.setItem(key(userId), String(announcementId));
  } catch {
    // A lost marker only shows already read announcements as new again.
  }
}

export async function clearGlobalChatRead(): Promise<void> {
  try {
    const keys = (await AsyncStorage.getAllKeys()).filter((name) =>
      name.startsWith(KEY_PREFIX),
    );
    if (keys.length > 0) await AsyncStorage.multiRemove(keys);
  } catch {
    // Sign-out still finishes; a leftover marker only affects its own steward.
  }
}
