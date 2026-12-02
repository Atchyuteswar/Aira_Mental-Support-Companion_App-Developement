import { MoodEntry, MoodId } from "./moodStorage";
import { UserProfile } from "./profileStorage";
import type { WellnessSubPage } from "./screens/WellnessScreen";

export type SuggestionAction =
  | { type: "chat"; prompt: string }
  | { type: "tool"; page: WellnessSubPage }
  | { type: "journal" };

export type Suggestion = {
  id: string;
  title: string;
  subtitle: string;
  action: SuggestionAction;
};

const MOOD_SUGGESTIONS: Partial<Record<MoodId, Suggestion[]>> = {
  anxious: [
    {
      id: "mood-anxious-ground",
      title: "Ground yourself",
      subtitle: "A 2-minute 5-4-3-2-1 exercise for anxious moments",
      action: { type: "tool", page: "grounding" },
    },
    {
      id: "mood-anxious-breathe",
      title: "Slow your breathing",
      subtitle: "Box breathing to settle your nervous system",
      action: { type: "tool", page: "breathing" },
    },
  ],
  overwhelmed: [
    {
      id: "mood-over-untangle",
      title: "Untangle one worry",
      subtitle: "Sort what's in your control from what isn't",
      action: { type: "tool", page: "reframe" },
    },
    {
      id: "mood-over-breathe",
      title: "Take a breathing pause",
      subtitle: "One minute to come back to the present",
      action: { type: "tool", page: "breathing" },
    },
  ],
  low: [
    {
      id: "mood-low-listen",
      title: "Be heard, gently",
      subtitle: "Talk it through with Aira, no fixing required",
      action: {
        type: "chat",
        prompt: "I'm feeling low today. Can you just be here with me for a bit?",
      },
    },
    {
      id: "mood-low-wins",
      title: "Find one small win",
      subtitle: "Notice something that went okay today",
      action: {
        type: "chat",
        prompt: "Help me notice one small thing that went okay today, even if it's tiny.",
      },
    },
  ],
  happy: [
    {
      id: "mood-happy-capture",
      title: "Capture this feeling",
      subtitle: "Journal what's going well so you can revisit it",
      action: { type: "journal" },
    },
  ],
  calm: [
    {
      id: "mood-calm-reflect",
      title: "Reflect while calm",
      subtitle: "A clear moment is great for journaling",
      action: { type: "journal" },
    },
  ],
};

const FOCUS_SUGGESTIONS: Record<string, Suggestion> = {
  "Anxiety & stress": {
    id: "focus-anxiety",
    title: "Anxiety toolkit",
    subtitle: "Grounding for when stress spikes",
    action: { type: "tool", page: "grounding" },
  },
  Overthinking: {
    id: "focus-overthinking",
    title: "Reframe a thought",
    subtitle: "Challenge a loop with a CBT worksheet",
    action: { type: "tool", page: "reframe" },
  },
  "Sleep & rest": {
    id: "focus-sleep",
    title: "Wind-down routine",
    subtitle: "Brain dump, gratitude and 4-7-8 breathing",
    action: { type: "tool", page: "winddown" },
  },
  "Work or study burnout": {
    id: "focus-burnout",
    title: "Burnout check-in",
    subtitle: "Talk through what's draining you lately",
    action: {
      type: "chat",
      prompt: "I think I'm burning out with work or study. Can we figure out what's draining me most?",
    },
  },
  Loneliness: {
    id: "focus-lonely",
    title: "Feeling disconnected?",
    subtitle: "Aira is here — start with how today felt",
    action: {
      type: "chat",
      prompt: "I've been feeling lonely lately. Can we talk about it?",
    },
  },
  "Low mood": {
    id: "focus-lowmood",
    title: "Gentle lift",
    subtitle: "Spot one small win from today",
    action: {
      type: "chat",
      prompt: "Help me notice one or two small wins from today.",
    },
  },
  Relationships: {
    id: "focus-relationships",
    title: "Talk about a relationship",
    subtitle: "Sort through what you want to say or feel",
    action: {
      type: "chat",
      prompt: "I want to talk through something going on in one of my relationships.",
    },
  },
  "Daily reflection": {
    id: "focus-reflection",
    title: "Daily reflection",
    subtitle: "Write a few lines about today",
    action: { type: "journal" },
  },
  "Building habits": {
    id: "focus-habits",
    title: "Build a tiny habit",
    subtitle: "Pick one small, doable step for this week",
    action: {
      type: "chat",
      prompt: "Help me pick one tiny, realistic habit to build this week.",
    },
  },
};

const DEFAULTS: Suggestion[] = [
  {
    id: "default-breathe",
    title: "One-minute breathing",
    subtitle: "Reset with box breathing",
    action: { type: "tool", page: "breathing" },
  },
  {
    id: "default-journal",
    title: "Write it out",
    subtitle: "Clear your head in your journal",
    action: { type: "journal" },
  },
];

export function buildSuggestions(
  profile: UserProfile | null,
  moodEntries: MoodEntry[],
  now: Date = new Date(),
  limit = 3,
): Suggestion[] {
  const picked: Suggestion[] = [];
  const add = (s?: Suggestion) => {
    if (s && !picked.some((p) => p.id === s.id)) picked.push(s);
  };

  const todayStr = now.toDateString();
  const todayMood = moodEntries.find(
    (e) => new Date(e.timestamp).toDateString() === todayStr,
  )?.mood;
  if (todayMood) (MOOD_SUGGESTIONS[todayMood] ?? []).forEach(add);

  const hour = now.getHours();
  if (hour >= 21 || hour < 5) {
    add(FOCUS_SUGGESTIONS["Sleep & rest"]);
  }

  const coping = (profile?.copingPreferences ?? "").toLowerCase();
  if (coping.includes("journal")) add(DEFAULTS[1]);
  if (coping.includes("breath")) add(DEFAULTS[0]);

  (profile?.focusAreas ?? []).forEach((area) => add(FOCUS_SUGGESTIONS[area]));

  DEFAULTS.forEach(add);
  return picked.slice(0, limit);
}

export function personalTagline(
  profile: UserProfile | null,
  now: Date = new Date(),
): string {
  const hour = now.getHours();
  const area = profile?.focusAreas?.[0];
  if (hour >= 21 || hour < 5) {
    return "Time to slow down — quiet tools for tonight.";
  }
  if (area) return `Tailored to ${area.toLowerCase()} and today's mood`;
  return "Tailored to how you're feeling today";
}
