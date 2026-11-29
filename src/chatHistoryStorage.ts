import * as FileSystem from "expo-file-system/legacy";
import { StoredMessage } from "./llm";

const SESSIONS_PATH = `${FileSystem.documentDirectory}chat_sessions.json`;

export type ChatSession = {
  id: string;
  title: string;
  preview: string;
  updatedAt: string;
  messages: StoredMessage[];
  memorized?: boolean;
};

const FILLER_MESSAGES = new Set([
  "hi",
  "hey",
  "hello",
  "yo",
  "ok",
  "okay",
  "k",
  "kk",
  "yes",
  "yeah",
  "yep",
  "no",
  "nope",
  "thanks",
  "thank you",
  "thx",
  "bye",
  "goodbye",
  "gn",
  "good night",
  "hmm",
  "hm",
  "sure",
  "alright",
  "cool",
  "nice",
]);

const IDLE_RESET_MS = 15 * 60 * 1000; // 15 minutes

function normalizeSnippet(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

function truncateText(text: string, maxLen: number): string {
  if (text.length <= maxLen) return text;
  const cut = text.slice(0, maxLen - 1);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > maxLen * 0.6 ? cut.slice(0, lastSpace) : cut).trim()}…`;
}

/**
 * Distills a finished conversation into a concise, high-signal memory fact
 * that can be injected into future conversations as model context.
 */
export function summarizeConversationForMemory(
  messages: StoredMessage[],
): string | null {
  const userMsgs = messages
    .filter((m) => m.role === "user" && !m.isCrisis)
    .map((m) => normalizeSnippet(m.content))
    .filter(Boolean);

  if (userMsgs.length === 0) return null;

  const substantive = userMsgs.filter((text) => {
    const cleaned = text.toLowerCase().replace(/[.!?,]+$/g, "").trim();
    return cleaned.length >= 6 && !FILLER_MESSAGES.has(cleaned);
  });

  if (substantive.length === 0) return null;

  // Deduplicate while preserving order
  const unique: string[] = [];
  const seen = new Set<string>();
  for (const msg of substantive) {
    const key = msg.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(msg);
    }
  }

  // Pick up to 3 representative points: opening, middle/second, and closing if distinct
  const picked: string[] = [];
  if (unique.length <= 3) {
    picked.push(...unique);
  } else {
    picked.push(unique[0], unique[Math.floor(unique.length / 2)], unique[unique.length - 1]);
  }

  const lastTimestamp = messages[messages.length - 1]?.timestamp;
  const dateObj = lastTimestamp ? new Date(lastTimestamp) : new Date();
  const dateLabel = Number.isNaN(dateObj.getTime())
    ? "recent"
    : dateObj.toLocaleDateString([], { month: "short", day: "numeric" });

  const perItemCap = picked.length === 1 ? 165 : picked.length === 2 ? 85 : 60;
  const body = picked.map((p) => truncateText(p, perItemCap)).join(" · ");
  const summary = `Past chat (${dateLabel}): ${body}`;
  return truncateText(summary, 220);
}

/**
 * Returns true if the active chat should roll over into a fresh conversation
 * when returning from the background (away >= 15 min, or a new calendar day).
 */
export function shouldArchiveOnReturn(
  messages: StoredMessage[],
  backgroundedAt: number | null,
  nowMs: number = Date.now(),
): boolean {
  const userMsgs = messages.filter((m) => m.role === "user");
  if (userMsgs.length === 0) return false;

  if (backgroundedAt !== null && nowMs - backgroundedAt >= IDLE_RESET_MS) {
    return true;
  }

  const lastTs = messages[messages.length - 1]?.timestamp;
  if (lastTs) {
    const lastDate = new Date(lastTs);
    const nowDate = new Date(nowMs);
    if (
      !Number.isNaN(lastDate.getTime()) &&
      (lastDate.getFullYear() !== nowDate.getFullYear() ||
        lastDate.getMonth() !== nowDate.getMonth() ||
        lastDate.getDate() !== nowDate.getDate())
    ) {
      return true;
    }
  }

  return false;
}

export function createSessionFromMessages(
  messages: StoredMessage[],
): ChatSession | null {
  const userMsgs = messages.filter((m) => m.role === "user");
  if (userMsgs.length === 0) return null;

  const firstUser = userMsgs[0].content.trim();
  const title =
    firstUser.length > 48 ? `${firstUser.slice(0, 48)}…` : firstUser;
  const last = messages[messages.length - 1];
  const preview =
    last.content.length > 90 ? `${last.content.slice(0, 90)}…` : last.content;

  return {
    id: `session-${Date.now()}`,
    title,
    preview,
    updatedAt: last.timestamp || new Date().toISOString(),
    messages,
  };
}

export async function loadChatSessions(): Promise<ChatSession[]> {
  try {
    const info = await FileSystem.getInfoAsync(SESSIONS_PATH);
    if (!info.exists) return [];
    const raw = await FileSystem.readAsStringAsync(SESSIONS_PATH);
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function saveChatSessions(sessions: ChatSession[]): Promise<void> {
  await FileSystem.writeAsStringAsync(SESSIONS_PATH, JSON.stringify(sessions));
}
