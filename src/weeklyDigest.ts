import { CompanionMemory } from "./api";
import { ChatSession } from "./chatHistoryStorage";
import { JournalEntry } from "./journalStorage";
import { StoredMessage } from "./llm";
import { MOOD_OPTIONS, MoodEntry } from "./moodStorage";

export type WeeklyDigest = {
  windowLabel: string;
  activeDays: number;
  moodCount: number;
  journalCount: number;
  journalWords: number;
  chatCount: number;
  topMoodLabel: string | null;
  topMoodColor: string | null;
  bullets: string[];
  discussionPrompt: string;
};

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

export function buildWeeklyDigest(params: {
  moodEntries: MoodEntry[];
  journalEntries: JournalEntry[];
  messages: StoredMessage[];
  sessions: ChatSession[];
  memories: CompanionMemory[];
  now?: Date;
}): WeeklyDigest {
  const now = params.now ?? new Date();
  const cutoff = now.getTime() - SEVEN_DAYS_MS;

  const weekMoods = params.moodEntries.filter(
    (m) => new Date(m.timestamp).getTime() >= cutoff,
  );
  const weekJournals = params.journalEntries.filter(
    (j) => new Date(j.createdAt).getTime() >= cutoff,
  );
  const weekSessions = params.sessions.filter(
    (s) => new Date(s.updatedAt).getTime() >= cutoff,
  );
  const activeUserMsgs = params.messages.filter(
    (m) => m.role === "user" && new Date(m.timestamp).getTime() >= cutoff,
  );

  const daySet = new Set<string>();
  for (const m of weekMoods) daySet.add(new Date(m.timestamp).toDateString());
  for (const j of weekJournals) daySet.add(new Date(j.createdAt).toDateString());
  for (const s of weekSessions) daySet.add(new Date(s.updatedAt).toDateString());
  for (const m of activeUserMsgs) daySet.add(new Date(m.timestamp).toDateString());

  const moodCounts: Record<string, number> = {};
  for (const m of weekMoods) {
    moodCounts[m.mood] = (moodCounts[m.mood] || 0) + 1;
  }
  const topMoodId = Object.entries(moodCounts).sort((a, b) => b[1] - a[1])[0]?.[0];
  const topMoodOpt = topMoodId
    ? MOOD_OPTIONS.find((o) => o.id === topMoodId) ?? null
    : null;

  const journalWords = weekJournals.reduce((sum, j) => {
    const trimmed = j.body.trim();
    return sum + (trimmed ? trimmed.split(/\s+/).length : 0);
  }, 0);

  const chatCount =
    weekSessions.length + (activeUserMsgs.length > 0 ? 1 : 0);

  const bullets: string[] = [];

  if (weekMoods.length > 0 && topMoodOpt) {
    const positiveIds = new Set(["calm", "grateful"]);
    const heavyIds = new Set(["anxious", "low", "overwhelmed"]);
    const positiveCount = weekMoods.filter((m) => positiveIds.has(m.mood)).length;
    const heavyCount = weekMoods.filter((m) => heavyIds.has(m.mood)).length;
    if (positiveCount > heavyCount) {
      bullets.push(
        `You checked in ${weekMoods.length} time${weekMoods.length === 1 ? "" : "s"} this week, leaning mostly ${topMoodOpt.label.toLowerCase()} with steady stretches of calm.`,
      );
    } else if (heavyCount > positiveCount) {
      bullets.push(
        `This week carried heavier moments — "${topMoodOpt.label}" showed up most across ${weekMoods.length} check-in${weekMoods.length === 1 ? "" : "s"}. Showing up to notice it still counts.`,
      );
    } else {
      bullets.push(
        `A balanced, mixed week across ${weekMoods.length} mood check-in${weekMoods.length === 1 ? "" : "s"}, with "${topMoodOpt.label}" appearing most often.`,
      );
    }
  } else {
    bullets.push(
      "No mood check-ins logged in the past 7 days — even a quick tap on Today helps spot weekly patterns.",
    );
  }

  if (weekJournals.length > 0) {
    bullets.push(
      `You wrote ${weekJournals.length} private journal ${weekJournals.length === 1 ? "entry" : "entries"} (${journalWords} words) to clear your head.`,
    );
  } else if (chatCount > 0) {
    bullets.push(
      `You opened ${chatCount} conversation${chatCount === 1 ? "" : "s"} with Aira this week to talk things through.`,
    );
  } else {
    bullets.push(
      "Your journal and chats are ready whenever you want a quiet place to unpack your thoughts.",
    );
  }

  if (daySet.size >= 4) {
    bullets.push(
      `You showed up on ${daySet.size} of the last 7 days — that's real consistency worth acknowledging.`,
    );
  } else if (params.memories.length > 0) {
    bullets.push(
      `Aira is holding ${params.memories.length} saved memor${params.memories.length === 1 ? "y" : "ies"} so future chats pick up with context.`,
    );
  } else {
    bullets.push(
      "Small, unhurried check-ins work best — try a 60-second grounding reset or a quick note before bed.",
    );
  }

  const startDate = new Date(cutoff);
  const windowLabel = `${startDate.toLocaleDateString([], { month: "short", day: "numeric" })} – ${now.toLocaleDateString([], { month: "short", day: "numeric" })}`;

  const discussionPrompt =
    weekMoods.length > 0 || weekJournals.length > 0
      ? `Can we do a gentle weekly reflection? Over the last 7 days I had ${weekMoods.length} mood check-ins${topMoodOpt ? ` (mostly ${topMoodOpt.label.toLowerCase()})` : ""}, ${weekJournals.length} journal entries, and ${chatCount} chats. Help me notice what went well and one small thing to care for next week.`
      : "Can we do a quick weekly reflection together? Ask me one gentle question about how my week felt.";

  return {
    windowLabel,
    activeDays: daySet.size,
    moodCount: weekMoods.length,
    journalCount: weekJournals.length,
    journalWords,
    chatCount,
    topMoodLabel: topMoodOpt?.label ?? null,
    topMoodColor: topMoodOpt?.color ?? null,
    bullets,
    discussionPrompt,
  };
}
