import { Platform } from "react-native";
import * as FileSystem from "expo-file-system/legacy";
import type * as NotificationsNS from "expo-notifications";
import { AnticipatedEvent, daysUntilEvent } from "./calendarEvents";
import { MoodEntry } from "./moodStorage";
import { REMINDER_SLOTS, ReminderPrefs } from "./reminderStorage";

const SEEN_ANNOUNCEMENTS_PATH = `${FileSystem.documentDirectory}seen_announcements.json`;

const CHANNEL_ID = "aira-gentle-reminders";
const ROUGH_MOODS = new Set(["low", "anxious", "overwhelmed"]);

let cachedNotifications: typeof NotificationsNS | null | undefined;
let handlerConfigured = false;

/**
 * Safely load `expo-notifications` only when its native modules exist in the installed binary.
 * Prevents crashes on older dev-client APKs before a native rebuild.
 */
function getNotificationsModule(): typeof NotificationsNS | null {
  if (cachedNotifications !== undefined) return cachedNotifications;
  if (Platform.OS === "web") {
    cachedNotifications = null;
    return null;
  }
  try {
    const expoGlobal = (
      globalThis as unknown as { expo?: { modules?: Record<string, unknown> } }
    ).expo;
    if (
      !expoGlobal?.modules?.ExpoNotificationScheduler ||
      !expoGlobal?.modules?.ExpoNotificationPermissionsModule
    ) {
      cachedNotifications = null;
      return null;
    }
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require("expo-notifications") as typeof NotificationsNS;
    cachedNotifications = mod;
    if (!handlerConfigured && mod.setNotificationHandler) {
      handlerConfigured = true;
      mod.setNotificationHandler({
        handleNotification: async () => ({
          shouldShowBanner: true,
          shouldShowList: true,
          shouldPlaySound: true,
          shouldSetBadge: false,
        }),
      });
    }
    return mod;
  } catch {
    cachedNotifications = null;
    return null;
  }
}

export function isNativeNotificationsAvailable(): boolean {
  return getNotificationsModule() !== null;
}

async function ensureChannel(Notifications: typeof NotificationsNS): Promise<void> {
  if (Platform.OS !== "android") return;
  try {
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: "Gentle Check-ins & Smart Nudges",
      importance: Notifications.AndroidImportance.DEFAULT,
      vibrationPattern: [0, 180],
      lightColor: "#1A5F57",
      sound: "default",
    });
  } catch {}
}

export async function ensureNotificationPermission(): Promise<
  "granted" | "denied" | "unavailable"
> {
  const Notifications = getNotificationsModule();
  if (!Notifications) return "unavailable";
  try {
    await ensureChannel(Notifications);
    const current = await Notifications.getPermissionsAsync();
    if (current.granted) return "granted";
    const req = await Notifications.requestPermissionsAsync();
    return req.granted ? "granted" : "denied";
  } catch {
    return "denied";
  }
}

export type SyncNotificationsResult = {
  status: "scheduled" | "disabled" | "denied" | "unavailable";
  scheduledCount: number;
};

/**
 * Cancels previously scheduled Aira notifications and reschedules:
 * 1. Gentle Daily Check-in Prompt (if enabled)
 * 2. Pattern-Aware Smart Nudges (upcoming flagged events, 3-day rough-stretch check-in, recurring stress tag)
 */
export async function syncLocalNotifications({
  reminderPrefs,
  moodEntries,
  events,
  requestPermission = false,
}: {
  reminderPrefs: ReminderPrefs;
  moodEntries: MoodEntry[];
  events: AnticipatedEvent[];
  requestPermission?: boolean;
}): Promise<SyncNotificationsResult> {
  const Notifications = getNotificationsModule();
  if (!Notifications) {
    return { status: "unavailable", scheduledCount: 0 };
  }

  const wantsDaily = Boolean(reminderPrefs.enabled);
  const wantsSmart = reminderPrefs.smartNudgesEnabled !== false;

  if (!wantsDaily && !wantsSmart) {
    try {
      await Notifications.cancelAllScheduledNotificationsAsync();
    } catch {}
    return { status: "disabled", scheduledCount: 0 };
  }

  await ensureChannel(Notifications);
  const currentPerm = await Notifications.getPermissionsAsync();
  let granted = currentPerm.granted;
  if (!granted && requestPermission) {
    const req = await Notifications.requestPermissionsAsync();
    granted = req.granted;
  }
  if (!granted) {
    return { status: "denied", scheduledCount: 0 };
  }

  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
  } catch {}

  let count = 0;

  // 1. Gentle Daily Check-in Prompt
  if (wantsDaily) {
    const slotInfo =
      REMINDER_SLOTS.find((s) => s.id === reminderPrefs.slot) ?? REMINDER_SLOTS[2];
    try {
      await Notifications.scheduleNotificationAsync({
        content: {
          title: `${slotInfo.label} check-in`,
          body: "Take five quiet seconds to log how today feels — no pressure.",
          sound: "default",
          data: { kind: "daily_checkin" },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DAILY,
          hour: slotInfo.hour,
          minute: 0,
          ...(Platform.OS === "android" ? { channelId: CHANNEL_ID } : {}),
        },
      });
      count += 1;
    } catch {}
  }

  // 2. Pattern-Aware Smart Nudges
  if (wantsSmart) {
    const now = new Date();

    // 2a. Calendar-aware anticipation (schedule 9:00 AM the day before up to 3 upcoming events)
    const upcoming = events
      .map((ev) => ({ ev, days: daysUntilEvent(ev.dateIso, now) }))
      .filter((x) => x.days >= 1 && x.days <= 14)
      .slice(0, 3);

    for (const { ev } of upcoming) {
      const [y, m, d] = ev.dateIso.split("-").map(Number);
      if (!y || !m || !d) continue;
      const fireDate = new Date(y, m - 1, d - 1, 9, 0, 0);
      if (fireDate.getTime() <= now.getTime() + 60_000) {
        // Event is tomorrow and it's already past 9 AM today -> fire at 7:00 PM tonight if still in the future
        fireDate.setFullYear(now.getFullYear(), now.getMonth(), now.getDate());
        fireDate.setHours(19, 0, 0, 0);
      }
      if (fireDate.getTime() > now.getTime() + 60_000) {
        try {
          await Notifications.scheduleNotificationAsync({
            content: {
              title: `${ev.title} is coming up`,
              body: "Want a quick grounding breath or prep chat with Aira beforehand?",
              sound: "default",
              data: { kind: "calendar_anticipation", eventId: ev.id },
            },
            trigger: {
              type: Notifications.SchedulableTriggerInputTypes.DATE,
              date: fireDate,
              ...(Platform.OS === "android" ? { channelId: CHANNEL_ID } : {}),
            },
          });
          count += 1;
        } catch {}
      }
    }

    // 2b. Soft 3-day check-in after a rough mood (resets automatically whenever user logs a new mood)
    const latest = moodEntries[0];
    if (latest && ROUGH_MOODS.has(latest.mood)) {
      const latestDt = new Date(latest.timestamp);
      if (!Number.isNaN(latestDt.getTime())) {
        const fireDate = new Date(latestDt.getTime() + 3 * 86400_000);
        fireDate.setHours(18, 30, 0, 0);
        if (fireDate.getTime() > now.getTime() + 60_000) {
          try {
            await Notifications.scheduleNotificationAsync({
              content: {
                title: "Checking in softly",
                body: `No rush — it's been a few days since you felt ${latest.mood}. Aira is here whenever you're up for a chat.`,
                sound: "default",
                data: { kind: "quiet_after_rough" },
              },
              trigger: {
                type: Notifications.SchedulableTriggerInputTypes.DATE,
                date: fireDate,
                ...(Platform.OS === "android" ? { channelId: CHANNEL_ID } : {}),
              },
            });
            count += 1;
          } catch {}
        }
      }
    }

    // 2c. Recurring stress tag nudge for tomorrow evening
    const cutoff = now.getTime() - 5 * 86400_000;
    const tagCounts: Record<string, number> = {};
    for (const entry of moodEntries) {
      const t = new Date(entry.timestamp).getTime();
      if (Number.isNaN(t) || t < cutoff || !ROUGH_MOODS.has(entry.mood)) continue;
      for (const tag of entry.tags ?? []) {
        tagCounts[tag] = (tagCounts[tag] ?? 0) + 1;
      }
    }
    const topTag = Object.entries(tagCounts).sort((a, b) => b[1] - a[1])[0];
    if (topTag && topTag[1] >= 2) {
      const fireDate = new Date(now);
      fireDate.setDate(fireDate.getDate() + 1);
      fireDate.setHours(19, 30, 0, 0);
      try {
        await Notifications.scheduleNotificationAsync({
          content: {
            title: `${topTag[0]} has been heavy lately`,
            body: "Whenever you want, we can untangle what's been draining you.",
            sound: "default",
            data: { kind: "recurring_tag", tag: topTag[0] },
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DATE,
            date: fireDate,
            ...(Platform.OS === "android" ? { channelId: CHANNEL_ID } : {}),
          },
        });
        count += 1;
      } catch {}
    }
  }

  return { status: "scheduled", scheduledCount: count };
}

/**
 * Fires a real OS local notification in 2 seconds so the user can verify notifications work immediately.
 */
export async function sendTestNotificationNow(): Promise<
  "sent" | "denied" | "unavailable"
> {
  const perm = await ensureNotificationPermission();
  if (perm !== "granted") return perm;
  const Notifications = getNotificationsModule();
  if (!Notifications) return "unavailable";
  try {
    await Notifications.scheduleNotificationAsync({
      content: {
        title: "Aira gentle check-in",
        body: "Notifications are working! Your daily prompts and smart nudges will arrive right here.",
        sound: "default",
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: 2,
        repeats: false,
        ...(Platform.OS === "android" ? { channelId: CHANNEL_ID } : {}),
      },
    });
    return "sent";
  } catch {
    return "denied";
  }
}

/**
 * Retrieves an Expo Push Token (`ExponentPushToken[...]`) for remote admin broadcasts
 * when the native `expo-notifications` module is present and permission is granted.
 */
export async function registerForExpoPushToken(
  projectId: string,
): Promise<string | null> {
  const Notifications = getNotificationsModule();
  if (!Notifications) return null;
  try {
    await ensureChannel(Notifications);
    const perm = await Notifications.getPermissionsAsync();
    if (!perm.granted) return null;
    const tokenResp = await Notifications.getExpoPushTokenAsync({ projectId });
    return typeof tokenResp?.data === "string" && tokenResp.data.trim()
      ? tokenResp.data.trim()
      : null;
  } catch {
    return null;
  }
}

/**
 * Delivers an immediate local OS notification (used when a new admin broadcast
 * arrives via inbox sync).
 */
export async function deliverImmediateLocalNotification(
  title: string,
  body: string,
): Promise<boolean> {
  const Notifications = getNotificationsModule();
  if (!Notifications) return false;
  try {
    const perm = await Notifications.getPermissionsAsync();
    if (!perm.granted) return false;
    await ensureChannel(Notifications);
    await Notifications.scheduleNotificationAsync({
      content: { title, body, sound: "default" },
      trigger: null,
    });
    return true;
  } catch {
    return false;
  }
}

export async function loadSeenAnnouncementIds(): Promise<string[]> {
  try {
    const info = await FileSystem.getInfoAsync(SEEN_ANNOUNCEMENTS_PATH);
    if (!info.exists) return [];
    const raw = await FileSystem.readAsStringAsync(SEEN_ANNOUNCEMENTS_PATH);
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

export async function markAnnouncementSeen(id: string): Promise<void> {
  const seen = await loadSeenAnnouncementIds();
  if (seen.includes(id)) return;
  const next = [id, ...seen].slice(0, 100);
  await FileSystem.writeAsStringAsync(
    SEEN_ANNOUNCEMENTS_PATH,
    JSON.stringify(next),
  );
}
