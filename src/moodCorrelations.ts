import { JournalEntry } from "./journalStorage";
import { MOOD_OPTIONS, MoodEntry, MoodId } from "./moodStorage";

export type CorrelationInsight = {
  id: string;
  kind: "tag" | "time" | "weekday" | "journal";
  headline: string;
  detail: string;
  accentMood?: MoodId;
};

const MOOD_VALENCE: Record<MoodId, number> = {
  happy: 2,
  calm: 1,
  low: -1,
  anxious: -1.2,
  overwhelmed: -1.8,
};

const MOOD_LABEL: Record<MoodId, string> = Object.fromEntries(
  MOOD_OPTIONS.map((m) => [m.id, m.label.toLowerCase()]),
) as Record<MoodId, string>;

const STOP_WORDS = new Set([
  "about", "after", "again", "being", "could", "every", "feeling", "feels",
  "going", "have", "having", "just", "like", "made", "make", "more", "much",
  "need", "really", "right", "some", "still", "that", "their", "them", "then",
  "there", "these", "they", "thing", "things", "think", "this", "time", "today",
  "very", "want", "what", "when", "with", "would", "your", "from", "into",
  "been", "were", "dont", "cant", "didnt", "wont", "trying", "tried", "little",
]);

function timeBucket(hour: number): "Mornings" | "Afternoons" | "Evenings" | "Late nights" {
  if (hour >= 5 && hour < 12) return "Mornings";
  if (hour >= 12 && hour < 17) return "Afternoons";
  if (hour >= 17 && hour < 22) return "Evenings";
  return "Late nights";
}

/**
 * Derive real, non-generic correlations from stored mood check-ins, tags, and journal text.
 */
export function computeMoodCorrelations(
  moodEntries: MoodEntry[],
  journalEntries: JournalEntry[],
): CorrelationInsight[] {
  const insights: CorrelationInsight[] = [];
  if (moodEntries.length < 2) return insights;

  // 1. Tag -> Mood clustering (e.g. "Your 'low' check-ins cluster on days you tagged Sleep")
  const tagCounts: Record<string, { total: number; moods: Record<MoodId, number> }> = {};
  for (const entry of moodEntries) {
    for (const rawTag of entry.tags ?? []) {
      const tag = rawTag.trim();
      if (!tag) continue;
      if (!tagCounts[tag]) {
        tagCounts[tag] = {
          total: 0,
          moods: { calm: 0, happy: 0, anxious: 0, low: 0, overwhelmed: 0 },
        };
      }
      tagCounts[tag].total += 1;
      tagCounts[tag].moods[entry.mood] += 1;
    }
  }

  const bestTagClusters: {
    tag: string;
    mood: MoodId;
    count: number;
    total: number;
    ratio: number;
  }[] = [];

  for (const [tag, stats] of Object.entries(tagCounts)) {
    if (stats.total < 2) continue;
    const sorted = (Object.entries(stats.moods) as [MoodId, number][]).sort(
      (a, b) => b[1] - a[1],
    );
    const [topMood, topCount] = sorted[0];
    const ratio = topCount / stats.total;
    if (topCount >= 2 && ratio >= 0.5) {
      bestTagClusters.push({ tag, mood: topMood, count: topCount, total: stats.total, ratio });
    }
  }

  bestTagClusters
    .sort((a, b) => b.count - a.count || b.ratio - a.ratio)
    .slice(0, 2)
    .forEach((c) => {
      insights.push({
        id: `tag-${c.tag}-${c.mood}`,
        kind: "tag",
        accentMood: c.mood,
        headline: `Your "${MOOD_LABEL[c.mood]}" check-ins cluster around ${c.tag}`,
        detail: `${c.count} of ${c.total} times you tagged ${c.tag}, you checked in feeling ${MOOD_LABEL[c.mood]}.`,
      });
    });

  // 2. Time-of-day rhythm
  const bucketTotals: Record<string, { sum: number; count: number }> = {};
  for (const entry of moodEntries) {
    const dt = new Date(entry.timestamp);
    if (Number.isNaN(dt.getTime())) continue;
    const b = timeBucket(dt.getHours());
    if (!bucketTotals[b]) bucketTotals[b] = { sum: 0, count: 0 };
    bucketTotals[b].sum += MOOD_VALENCE[entry.mood];
    bucketTotals[b].count += 1;
  }
  const activeBuckets = Object.entries(bucketTotals)
    .filter(([, v]) => v.count >= 2)
    .map(([name, v]) => ({ name, avg: v.sum / v.count, count: v.count }))
    .sort((a, b) => b.avg - a.avg);

  if (activeBuckets.length >= 2) {
    const best = activeBuckets[0];
    const hardest = activeBuckets[activeBuckets.length - 1];
    if (best.avg - hardest.avg >= 0.55) {
      insights.push({
        id: `time-${best.name}-${hardest.name}`,
        kind: "time",
        accentMood: best.avg > 0 ? "calm" : "anxious",
        headline: `${best.name} tend to feel steadier than ${hardest.name.toLowerCase()}`,
        detail: `Across ${best.count + hardest.count} check-ins, your mood lifts most during ${best.name.toLowerCase()}.`,
      });
    }
  }

  // 3. Weekday vs Weekend pattern
  let wdSum = 0;
  let wdCount = 0;
  let weSum = 0;
  let weCount = 0;
  for (const entry of moodEntries) {
    const day = new Date(entry.timestamp).getDay();
    if (Number.isNaN(day)) continue;
    const val = MOOD_VALENCE[entry.mood];
    if (day === 0 || day === 6) {
      weSum += val;
      weCount += 1;
    } else {
      wdSum += val;
      wdCount += 1;
    }
  }
  if (wdCount >= 2 && weCount >= 2) {
    const wdAvg = wdSum / wdCount;
    const weAvg = weSum / weCount;
    if (Math.abs(weAvg - wdAvg) >= 0.5) {
      const calmerOnWeekend = weAvg > wdAvg;
      insights.push({
        id: "weekday-weekend",
        kind: "weekday",
        accentMood: calmerOnWeekend ? "calm" : "happy",
        headline: calmerOnWeekend
          ? "Weekends bring noticeably lighter check-ins"
          : "Weekdays tend to feel more grounded for you",
        detail: calmerOnWeekend
          ? "Your weekday entries carry more strain than Saturday and Sunday."
          : "Routine during the week appears to keep your mood steadier.",
      });
    }
  }

  // 4. Same-day journal theme correlation on heavy vs light days
  if (journalEntries.length >= 2) {
    const dayMoodMap = new Map<string, MoodId>();
    for (const m of moodEntries) {
      const key = new Date(m.timestamp).toDateString();
      if (!dayMoodMap.has(key)) dayMoodMap.set(key, m.mood);
    }
    const heavyWords: Record<string, number> = {};
    for (const j of journalEntries) {
      const key = new Date(j.createdAt).toDateString();
      const mood = dayMoodMap.get(key);
      if (!mood || MOOD_VALENCE[mood] >= 0) continue;
      const seen = new Set<string>();
      for (const w of j.body.toLowerCase().match(/[a-z]{4,}/g) ?? []) {
        if (STOP_WORDS.has(w) || seen.has(w)) continue;
        seen.add(w);
        heavyWords[w] = (heavyWords[w] ?? 0) + 1;
      }
    }
    const topHeavyWord = Object.entries(heavyWords).sort((a, b) => b[1] - a[1])[0];
    if (topHeavyWord && topHeavyWord[1] >= 2) {
      insights.push({
        id: `journal-${topHeavyWord[0]}`,
        kind: "journal",
        accentMood: "low",
        headline: `"${topHeavyWord[0]}" often shows up in your journal on tougher days`,
        detail: `Mentioned in ${topHeavyWord[1]} journal entries on days you logged low, anxious, or overwhelmed.`,
      });
    }
  }

  return insights.slice(0, 4);
}
