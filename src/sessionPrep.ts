import { JournalEntry } from "./journalStorage";
import { StoredMessage } from "./llm";
import { computeMoodCorrelations } from "./moodCorrelations";
import { MOOD_OPTIONS, MoodEntry, MoodId } from "./moodStorage";
import { UserProfile } from "./profileStorage";

export type SessionPrepReport = {
  generatedAt: string;
  windowDays: number;
  anonymized: boolean;
  moodTotal: number;
  moodBreakdown: { label: string; count: number }[];
  topTags: { tag: string; count: number }[];
  correlations: string[];
  journalThemes: string[];
  discussionPoints: string[];
  plainText: string;
};

function scrubPii(text: string, profile: UserProfile | null): string {
  let out = text
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[email]")
    .replace(/(\+?\d[\d\s().-]{7,}\d)/g, "[phone]");
  const name = profile?.preferredName?.trim();
  if (name && name.length >= 2) {
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    out = out.replace(new RegExp(`\\b${escaped}\\b`, "gi"), "[Client]");
  }
  return out;
}

/**
 * Generates a condensed, optionally anonymized summary for handing to a licensed therapist.
 */
export function buildSessionPrepReport({
  windowDays = 14,
  anonymized = true,
  profile,
  moodEntries,
  journalEntries,
  messages,
}: {
  windowDays?: number;
  anonymized?: boolean;
  profile: UserProfile | null;
  moodEntries: MoodEntry[];
  journalEntries: JournalEntry[];
  messages: StoredMessage[];
}): SessionPrepReport {
  const now = new Date();
  const cutoff = now.getTime() - windowDays * 86400000;

  const recentMoods = moodEntries.filter((m) => new Date(m.timestamp).getTime() >= cutoff);
  const recentJournals = journalEntries.filter(
    (j) => new Date(j.createdAt).getTime() >= cutoff,
  );
  const recentUserMsgs = messages.filter(
    (m) => m.role === "user" && new Date(m.timestamp).getTime() >= cutoff,
  );

  // Mood breakdown
  const moodCounts: Record<MoodId, number> = {
    calm: 0,
    happy: 0,
    anxious: 0,
    low: 0,
    overwhelmed: 0,
  };
  const tagCounts: Record<string, number> = {};
  for (const m of recentMoods) {
    moodCounts[m.mood] += 1;
    for (const t of m.tags ?? []) {
      tagCounts[t] = (tagCounts[t] ?? 0) + 1;
    }
  }

  const moodBreakdown = MOOD_OPTIONS.map((opt) => ({
    label: opt.label,
    count: moodCounts[opt.id],
  })).filter((item) => item.count > 0);

  const topTags = Object.entries(tagCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([tag, count]) => ({ tag, count }));

  const correlations = computeMoodCorrelations(recentMoods, recentJournals).map(
    (c) => `${c.headline} (${c.detail})`,
  );

  const rawJournalSnippets = recentJournals.slice(0, 4).map((j) => {
    const firstSentence = j.body.replace(/\s+/g, " ").trim().slice(0, 140);
    const cleaned = anonymized ? scrubPii(firstSentence, profile) : firstSentence;
    const dateLabel = new Date(j.createdAt).toLocaleDateString([], {
      month: "short",
      day: "numeric",
    });
    return `${dateLabel}: "${cleaned}${j.body.length > 140 ? "..." : ""}"`;
  });

  const discussionPoints: string[] = [];
  if (topTags[0]) {
    discussionPoints.push(
      `Recurring theme: "${topTags[0].tag}" came up ${topTags[0].count} times over the past ${windowDays} days.`,
    );
  }
  if (moodCounts.anxious + moodCounts.overwhelmed >= 2) {
    discussionPoints.push(
      `Elevated stress/anxiety (${moodCounts.anxious + moodCounts.overwhelmed} check-ins) — explore grounding & pacing strategies.`,
    );
  }
  if (moodCounts.low >= 2) {
    discussionPoints.push(
      `Low mood periods (${moodCounts.low} check-ins) — review energy, sleep, and supportive routines.`,
    );
  }
  if (recentUserMsgs.length > 0) {
    const sample = recentUserMsgs[recentUserMsgs.length - 1].content
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 120);
    discussionPoints.push(
      `Recent reflection: "${anonymized ? scrubPii(sample, profile) : sample}${sample.length >= 120 ? "..." : ""}"`,
    );
  }
  if (discussionPoints.length === 0) {
    discussionPoints.push("General check-in on recent emotional balance and upcoming stressors.");
  }

  const headerName = anonymized
    ? "Anonymized Client Summary"
    : profile?.preferredName?.trim()
      ? `Session Prep — ${profile.preferredName.trim()}`
      : "Session Prep Summary";

  const lines: string[] = [
    headerName,
    `Period: Last ${windowDays} days (Generated ${now.toLocaleDateString()})`,
    "Prepared with Aira (personal reflection aid — not a clinical diagnosis).",
    "",
    `MOOD CHECK-INS (${recentMoods.length} total):`,
    ...(moodBreakdown.length > 0
      ? moodBreakdown.map((b) => `- ${b.label}: ${b.count}`)
      : ["- No check-ins recorded in this period."]),
  ];

  if (topTags.length > 0) {
    lines.push("", "MOST FREQUENT CONTEXT TAGS:");
    topTags.forEach((t) => lines.push(`- ${t.tag} (${t.count})`));
  }

  if (correlations.length > 0) {
    lines.push("", "OBSERVED PATTERNS:");
    correlations.forEach((c) => lines.push(`- ${c}`));
  }

  if (rawJournalSnippets.length > 0) {
    lines.push("", "JOURNAL HIGHLIGHTS:");
    rawJournalSnippets.forEach((s) => lines.push(`- ${s}`));
  }

  lines.push("", "SUGGESTED DISCUSSION POINTS:");
  discussionPoints.forEach((p) => lines.push(`- ${p}`));

  return {
    generatedAt: now.toISOString(),
    windowDays,
    anonymized,
    moodTotal: recentMoods.length,
    moodBreakdown,
    topTags,
    correlations,
    journalThemes: rawJournalSnippets,
    discussionPoints,
    plainText: lines.join("\n"),
  };
}
