import * as FileSystem from "expo-file-system/legacy";

const MOOD_PATH = `${FileSystem.documentDirectory}mood_checkins.json`;

export type MoodId = "calm" | "happy" | "anxious" | "low" | "overwhelmed";

export type MoodOption = {
  id: MoodId;
  label: string;
  color: string;
  prompt: string;
};

export const MOOD_OPTIONS: MoodOption[] = [
  {
    id: "calm",
    label: "Calm",
    color: "#2D7A6E",
    prompt: "I'm feeling pretty calm today and wanted to check in.",
  },
  {
    id: "happy",
    label: "Good",
    color: "#C4842D",
    prompt: "I'm in a good mood today! Something nice happened and I'd love to share.",
  },
  {
    id: "anxious",
    label: "Anxious",
    color: "#4A6FA5",
    prompt: "I'm feeling a bit anxious right now. Can we talk through what's on my mind?",
  },
  {
    id: "low",
    label: "Low",
    color: "#6E6A86",
    prompt: "I'm feeling kind of low today and could use a gentle ear.",
  },
  {
    id: "overwhelmed",
    label: "Stressed",
    color: "#B85C38",
    prompt: "I'm feeling overwhelmed with everything going on. Help me untangle my thoughts.",
  },
];

export const MOOD_TRIGGER_TAGS = [
  "Work",
  "Sleep",
  "Relationships",
  "Health",
  "Money",
  "Social",
] as const;

export type MoodEntry = {
  id: string;
  mood: MoodId;
  note?: string;
  tags?: string[];
  timestamp: string;
};

export async function loadMoodEntries(): Promise<MoodEntry[]> {
  try {
    const info = await FileSystem.getInfoAsync(MOOD_PATH);
    if (!info.exists) return [];
    const raw = await FileSystem.readAsStringAsync(MOOD_PATH);
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function saveMoodEntries(entries: MoodEntry[]): Promise<void> {
  await FileSystem.writeAsStringAsync(MOOD_PATH, JSON.stringify(entries));
}
