import * as FileSystem from "expo-file-system/legacy";
import { StoredMessage } from "./llm";

const SESSIONS_PATH = `${FileSystem.documentDirectory}chat_sessions.json`;

export type ChatSession = {
  id: string;
  title: string;
  preview: string;
  updatedAt: string;
  messages: StoredMessage[];
};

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
