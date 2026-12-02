import {
  AnticipatedEvent,
  formatEventRelative,
  getImminentEvents,
} from "./calendarEvents";
import { MoodEntry } from "./moodStorage";
import { ReminderPrefs } from "./reminderStorage";

export type ProactiveNudge = {
  id: string;
  kind: "calendar" | "quiet_after_rough" | "recurring_tag";
  title: string;
  body: string;
  actionLabel: string;
  chatPrompt: string;
};

const ROUGH_MOODS = new Set(["low", "anxious", "overwhelmed"]);

/**
 * Subtle, opt-in, pattern-aware check-in nudges — never guilt-driven.
 */
export function computeProactiveNudge({
  reminderPrefs,
  moodEntries,
  events,
  now = new Date(),
}: {
  reminderPrefs: ReminderPrefs;
  moodEntries: MoodEntry[];
  events: AnticipatedEvent[];
  now?: Date;
}): ProactiveNudge | null {
  if (reminderPrefs.smartNudgesEnabled === false) return null;

  // 1. Calendar-aware anticipation (highest relevance, before a flagged stressful event)
  const imminent = getImminentEvents(events, 2, now);
  if (imminent.length > 0) {
    const ev = imminent[0];
    const when = formatEventRelative(ev.daysAway).toLowerCase();
    return {
      id: `cal-${ev.id}`,
      kind: "calendar",
      title: `${ev.title} is ${when}`,
      body: "Want to talk through how you're feeling ahead of it or run a quick grounding breath?",
      actionLabel: "Prep with Aira",
      chatPrompt: `I have "${ev.title}" coming up ${when}${ev.note ? ` (${ev.note})` : ""}. Can you help me feel grounded and prepared for it?`,
    };
  }

  if (moodEntries.length === 0) return null;

  // 2. Quiet for 3+ days after a rough stretch (soft, zero-guilt)
  const latest = moodEntries[0];
  const latestDt = new Date(latest.timestamp);
  if (!Number.isNaN(latestDt.getTime())) {
    const daysSilent = Math.floor((now.getTime() - latestDt.getTime()) / 86400000);
    if (daysSilent >= 3 && ROUGH_MOODS.has(latest.mood)) {
      return {
        id: `quiet-${latest.id}`,
        kind: "quiet_after_rough",
        title: "No rush — checking in softly",
        body: `It's been a few days since you felt ${latest.mood}. How are things sitting with you today?`,
        actionLabel: "Check in",
        chatPrompt: `I've been quiet for a few days after feeling ${latest.mood}. Can I catch you up on how I'm doing?`,
      };
    }
  }

  // 3. Recurring stress tag in the last 5 days
  const cutoff = now.getTime() - 5 * 86400000;
  const recentTagCounts: Record<string, number> = {};
  for (const entry of moodEntries) {
    const t = new Date(entry.timestamp).getTime();
    if (Number.isNaN(t) || t < cutoff) continue;
    if (!ROUGH_MOODS.has(entry.mood)) continue;
    for (const tag of entry.tags ?? []) {
      recentTagCounts[tag] = (recentTagCounts[tag] ?? 0) + 1;
    }
  }
  const topTag = Object.entries(recentTagCounts).sort((a, b) => b[1] - a[1])[0];
  if (topTag && topTag[1] >= 2) {
    return {
      id: `tag-${topTag[0]}`,
      kind: "recurring_tag",
      title: `${topTag[0]} has come up a few times lately`,
      body: "Whenever you're up for it, we can untangle what's been heaviest about it.",
      actionLabel: "Talk it through",
      chatPrompt: `${topTag[0]} has been weighing on me a few times this week. Can we unpack what's making it feel heavy?`,
    };
  }

  return null;
}
