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
    if (!Array.isArray(parsed)) return [];
    const cleaned = deduplicateChatSessions(parsed);
    if (cleaned.length !== parsed.length) {
      saveChatSessions(cleaned).catch(() => {});
    }
    return cleaned;
  } catch {
    return [];
  }
}

export async function saveChatSessions(sessions: ChatSession[]): Promise<void> {
  await FileSystem.writeAsStringAsync(SESSIONS_PATH, JSON.stringify(sessions));
}

const SESSION_GAP_MS = 30 * 60 * 1000; // 30 minutes between separate threads

function messageFingerprint(m: { role: string; content: string }): string {
  return `${m.role}::${m.content.replace(/\s+/g, " ").trim().toLowerCase()}`;
}

function sessionSignature(session: ChatSession): string {
  // Ignore leading assistant welcome message so local sessions and server backups
  // with identical conversation messages always produce the same signature
  const msgs = session.messages.filter((m, idx) => {
    if (m.id === "welcome" || m.id.startsWith("welcome-")) return false;
    if (idx === 0 && m.role === "assistant") return false;
    return true;
  });
  return msgs.map(messageFingerprint).join("||");
}

/**
 * Removes duplicate/cloned sessions (such as repeated "Server Backup (...)" copies
 * with identical messages), preferring non-backup copies when identical.
 */
export function deduplicateChatSessions(sessions: ChatSession[]): ChatSession[] {
  const seenIds = new Set<string>();
  const bySignature = new Map<string, ChatSession>();

  for (const s of sessions) {
    if (!s || !Array.isArray(s.messages) || s.messages.length === 0) continue;
    if (seenIds.has(s.id)) continue;
    seenIds.add(s.id);

    const sig = sessionSignature(s);
    if (!sig) continue;

    const existing = bySignature.get(sig);
    if (!existing) {
      bySignature.set(sig, s);
    } else {
      // Prefer a normal local session over a legacy "Server Backup (...)" clone
      const existingIsBackup = existing.title.startsWith("Server Backup");
      const currentIsBackup = s.title.startsWith("Server Backup");
      if (existingIsBackup && !currentIsBackup) {
        bySignature.set(sig, s);
      }
    }
  }

  return Array.from(bySignature.values());
}

/**
 * Compares server backup messages against local active messages + archived sessions,
 * filters out everything already present locally, and groups only genuinely missing
 * messages into clean ChatSession objects (split by 30+ minute gaps).
 */
export function extractMissingRemoteSessions(
  remoteMessages: StoredMessage[],
  localActiveMessages: StoredMessage[],
  localSessions: ChatSession[],
): { sessionsToAdd: ChatSession[]; missingMessageCount: number } {
  const existingIds = new Set<string>();
  const existingFingerprints = new Set<string>();

  const register = (m: StoredMessage) => {
    if (m.id) existingIds.add(m.id);
    existingFingerprints.add(messageFingerprint(m));
  };

  for (const m of localActiveMessages) register(m);
  for (const s of localSessions) {
    for (const m of s.messages) register(m);
  }

  // Sort remote messages chronologically and keep only genuinely missing ones
  const sorted = [...remoteMessages].sort(
    (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime(),
  );

  const missing: StoredMessage[] = [];
  for (const m of sorted) {
    const fp = messageFingerprint(m);
    if (existingIds.has(m.id) || existingFingerprints.has(fp)) {
      continue;
    }
    missing.push(m);
    existingIds.add(m.id);
    existingFingerprints.add(fp);
  }

  if (missing.length === 0) {
    return { sessionsToAdd: [], missingMessageCount: 0 };
  }

  // Group consecutive missing messages into threads separated by >30 min gaps
  const groups: StoredMessage[][] = [];
  let currentGroup: StoredMessage[] = [];
  let lastTime = 0;

  for (const m of missing) {
    const t = new Date(m.timestamp).getTime();
    if (
      currentGroup.length > 0 &&
      !Number.isNaN(t) &&
      !Number.isNaN(lastTime) &&
      t - lastTime > SESSION_GAP_MS
    ) {
      groups.push(currentGroup);
      currentGroup = [];
    }
    currentGroup.push(m);
    lastTime = t;
  }
  if (currentGroup.length > 0) groups.push(currentGroup);

  const sessionsToAdd: ChatSession[] = [];
  for (const group of groups) {
    const base = createSessionFromMessages(group);
    if (!base) continue;
    sessionsToAdd.push({
      ...base,
      id: `remote-session-${group[0].id}-${group[group.length - 1].id}`,
      title: `Restored · ${base.title}`,
    });
  }

  // Newest restored sessions first
  sessionsToAdd.reverse();
  return { sessionsToAdd, missingMessageCount: missing.length };
}
