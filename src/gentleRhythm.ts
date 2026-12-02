import { MoodEntry } from "./moodStorage";

export type GentleRhythmSummary = {
  daysThisMonth: number;
  daysThisWeek: number;
  totalMindfulDays: number;
  statusLabel: string;
  encouragement: string;
};

/**
 * Gentle consistency tracking with zero guilt:
 * missing a day never breaks a streak or shows a penalty.
 */
export function computeGentleRhythm(
  moodEntries: MoodEntry[],
  now: Date = new Date(),
): GentleRhythmSummary {
  const uniqueDays = new Set<string>();
  const monthDays = new Set<string>();
  const weekDays = new Set<string>();

  const curYear = now.getFullYear();
  const curMonth = now.getMonth();
  const weekCutoff = new Date(now);
  weekCutoff.setDate(now.getDate() - 6);
  weekCutoff.setHours(0, 0, 0, 0);

  for (const entry of moodEntries) {
    const dt = new Date(entry.timestamp);
    if (Number.isNaN(dt.getTime())) continue;
    const key = dt.toDateString();
    uniqueDays.add(key);
    if (dt.getFullYear() === curYear && dt.getMonth() === curMonth) {
      monthDays.add(key);
    }
    if (dt >= weekCutoff) {
      weekDays.add(key);
    }
  }

  const daysThisMonth = monthDays.size;
  const daysThisWeek = weekDays.size;
  const totalMindfulDays = uniqueDays.size;
  const checkedInToday = uniqueDays.has(now.toDateString());

  let statusLabel = "Ready whenever you are";
  let encouragement = "No pressure, no broken streaks — show up at your own pace.";

  if (daysThisMonth === 0) {
    statusLabel = "A fresh space";
    encouragement = "Your first check-in takes five seconds. Skip any day you need.";
  } else if (checkedInToday && daysThisWeek >= 4) {
    statusLabel = "Steady rhythm";
    encouragement = `${daysThisMonth} mindful ${daysThisMonth === 1 ? "day" : "days"} this month. Rest days are part of the rhythm.`;
  } else if (checkedInToday) {
    statusLabel = "Checked in today";
    encouragement = `${daysThisMonth} mindful ${daysThisMonth === 1 ? "day" : "days"} this month — every return counts.`;
  } else {
    statusLabel = `${daysThisMonth} ${daysThisMonth === 1 ? "day" : "days"} this month`;
    encouragement = "Taking days off never erases your progress.";
  }

  return {
    daysThisMonth,
    daysThisWeek,
    totalMindfulDays,
    statusLabel,
    encouragement,
  };
}
