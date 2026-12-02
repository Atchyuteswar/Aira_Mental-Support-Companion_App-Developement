import * as FileSystem from "expo-file-system/legacy";

export type EventCategory =
  | "exam"
  | "interview"
  | "deadline"
  | "medical"
  | "conversation"
  | "other";

export type AnticipatedEvent = {
  id: string;
  title: string;
  dateIso: string; // YYYY-MM-DD
  timeLabel?: string; // optional e.g. "10:00 AM"
  category: EventCategory;
  note?: string;
  createdAt: string;
};

export const EVENT_CATEGORIES: { id: EventCategory; label: string }[] = [
  { id: "exam", label: "Exam / Test" },
  { id: "interview", label: "Interview" },
  { id: "deadline", label: "Deadline" },
  { id: "medical", label: "Appointment" },
  { id: "conversation", label: "Tough talk" },
  { id: "other", label: "Other" },
];

function eventsPathFor(userId: string): string {
  const safe = userId.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 64) || "default";
  return `${FileSystem.documentDirectory}anticipated_events_${safe}.json`;
}

export async function loadAnticipatedEvents(
  userId: string,
): Promise<AnticipatedEvent[]> {
  try {
    const path = eventsPathFor(userId);
    const info = await FileSystem.getInfoAsync(path);
    if (!info.exists) return [];
    const raw = await FileSystem.readAsStringAsync(path);
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((e) => e && typeof e.title === "string" && typeof e.dateIso === "string")
      .sort((a, b) => a.dateIso.localeCompare(b.dateIso));
  } catch {
    return [];
  }
}

export async function saveAnticipatedEvents(
  userId: string,
  events: AnticipatedEvent[],
): Promise<void> {
  const sorted = [...events].sort((a, b) => a.dateIso.localeCompare(b.dateIso));
  await FileSystem.writeAsStringAsync(
    eventsPathFor(userId),
    JSON.stringify(sorted),
  );
}

export function daysUntilEvent(dateIso: string, now: Date = new Date()): number {
  const [y, m, d] = dateIso.split("-").map(Number);
  if (!y || !m || !d) return 999;
  const target = new Date(y, m - 1, d);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((target.getTime() - today.getTime()) / 86400000);
}

export function getImminentEvents(
  events: AnticipatedEvent[],
  withinDays = 2,
  now: Date = new Date(),
): (AnticipatedEvent & { daysAway: number })[] {
  return events
    .map((e) => ({ ...e, daysAway: daysUntilEvent(e.dateIso, now) }))
    .filter((e) => e.daysAway >= 0 && e.daysAway <= withinDays)
    .sort((a, b) => a.daysAway - b.daysAway);
}

export function formatEventRelative(daysAway: number): string {
  if (daysAway === 0) return "Today";
  if (daysAway === 1) return "Tomorrow";
  if (daysAway < 0) return `${Math.abs(daysAway)}d ago`;
  return `In ${daysAway} days`;
}

/**
 * Parse simple pasted .ics calendar text (VEVENT SUMMARY + DTSTART) into AnticipatedEvents.
 */
export function parseIcsText(icsRaw: string): AnticipatedEvent[] {
  const blocks = icsRaw.split(/BEGIN:VEVENT/i).slice(1);
  const results: AnticipatedEvent[] = [];
  for (let i = 0; i < blocks.length; i++) {
    const block = blocks[i];
    const summaryMatch = block.match(/SUMMARY[^:]*:(.+)/i);
    const dtMatch = block.match(/DTSTART[^:]*:(\d{4})(\d{2})(\d{2})/i);
    if (!summaryMatch || !dtMatch) continue;
    const title = summaryMatch[1].trim();
    const dateIso = `${dtMatch[1]}-${dtMatch[2]}-${dtMatch[3]}`;
    const lower = title.toLowerCase();
    const category: EventCategory = lower.includes("exam") || lower.includes("test")
      ? "exam"
      : lower.includes("interview")
        ? "interview"
        : lower.includes("doctor") || lower.includes("therap") || lower.includes("clinic")
          ? "medical"
          : lower.includes("deadline") || lower.includes("due")
            ? "deadline"
            : "other";
    results.push({
      id: `ics-${Date.now()}-${i}`,
      title,
      dateIso,
      category,
      createdAt: new Date().toISOString(),
    });
  }
  return results;
}
