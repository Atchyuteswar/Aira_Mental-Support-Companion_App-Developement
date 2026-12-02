import * as FileSystem from "expo-file-system/legacy";

const REMINDER_PATH = `${FileSystem.documentDirectory}checkin_reminder.json`;

export type ReminderSlot = "morning" | "afternoon" | "evening" | "night";

export type ReminderPrefs = {
  enabled: boolean;
  slot: ReminderSlot;
  smartNudgesEnabled?: boolean;
  dismissedDate?: string; // YYYY-MM-DD
};

export const REMINDER_SLOTS: {
  id: ReminderSlot;
  label: string;
  timeLabel: string;
  hour: number;
}[] = [
  { id: "morning", label: "Morning", timeLabel: "9:00 AM", hour: 9 },
  { id: "afternoon", label: "Afternoon", timeLabel: "2:00 PM", hour: 14 },
  { id: "evening", label: "Evening", timeLabel: "8:00 PM", hour: 20 },
  { id: "night", label: "Night", timeLabel: "10:00 PM", hour: 22 },
];

const DEFAULT_REMINDER: ReminderPrefs = {
  enabled: false,
  slot: "evening",
  smartNudgesEnabled: true,
};

export function getTodayKey(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export async function loadReminderPrefs(): Promise<ReminderPrefs> {
  try {
    const info = await FileSystem.getInfoAsync(REMINDER_PATH);
    if (!info.exists) return DEFAULT_REMINDER;
    const raw = await FileSystem.readAsStringAsync(REMINDER_PATH);
    const parsed = JSON.parse(raw);
    return {
      enabled: Boolean(parsed?.enabled),
      slot: REMINDER_SLOTS.some((s) => s.id === parsed?.slot)
        ? parsed.slot
        : "evening",
      smartNudgesEnabled:
        typeof parsed?.smartNudgesEnabled === "boolean"
          ? parsed.smartNudgesEnabled
          : true,
      dismissedDate:
        typeof parsed?.dismissedDate === "string"
          ? parsed.dismissedDate
          : undefined,
    };
  } catch {
    return DEFAULT_REMINDER;
  }
}

export async function saveReminderPrefs(prefs: ReminderPrefs): Promise<void> {
  await FileSystem.writeAsStringAsync(REMINDER_PATH, JSON.stringify(prefs));
}

export function isReminderDueToday(
  prefs: ReminderPrefs,
  hasLoggedMoodToday: boolean,
  now: Date = new Date(),
): boolean {
  if (!prefs.enabled || hasLoggedMoodToday) return false;
  const todayKey = getTodayKey(now);
  if (prefs.dismissedDate === todayKey) return false;
  const slotInfo =
    REMINDER_SLOTS.find((s) => s.id === prefs.slot) ?? REMINDER_SLOTS[2];
  return now.getHours() >= slotInfo.hour;
}
