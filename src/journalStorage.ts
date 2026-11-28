import * as FileSystem from "expo-file-system/legacy";

const JOURNAL_PATH = `${FileSystem.documentDirectory}journal_entries.json`;

export type JournalEntry = {
  id: string;
  body: string;
  createdAt: string;
  updatedAt: string;
};

export async function loadJournalEntries(): Promise<JournalEntry[]> {
  try {
    const info = await FileSystem.getInfoAsync(JOURNAL_PATH);
    if (!info.exists) return [];
    const parsed = JSON.parse(await FileSystem.readAsStringAsync(JOURNAL_PATH));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function saveJournalEntries(entries: JournalEntry[]): Promise<void> {
  await FileSystem.writeAsStringAsync(JOURNAL_PATH, JSON.stringify(entries));
}

// Keeps the most recently edited copy of each entry, newest first.
export function mergeJournalEntries(
  a: JournalEntry[],
  b: JournalEntry[],
): JournalEntry[] {
  const byId = new Map<string, JournalEntry>();
  for (const entry of [...a, ...b]) {
    const current = byId.get(entry.id);
    if (!current || entry.updatedAt > current.updatedAt) byId.set(entry.id, entry);
  }
  return [...byId.values()].sort((x, y) => y.createdAt.localeCompare(x.createdAt));
}
