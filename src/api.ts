import * as FileSystem from "expo-file-system/legacy";
import { Platform } from "react-native";
import { AuthSession, AuthUser, loadAuthSession } from "./authStorage";
import { JournalEntry } from "./journalStorage";
import { MoodEntry } from "./moodStorage";
import { tidyReply } from "./replyStyle";
import { CRISIS_FALLBACK, isCrisisMessage } from "./safety";

const CONFIG_PATH = `${FileSystem.documentDirectory}backend_config.json`;
const MEMORIES_PATH = `${FileSystem.documentDirectory}companion_memories.json`;

// Default to localhost on web, LAN IP on physical devices
export const DEFAULT_API_BASE =
  Platform.OS === "web" ? "http://127.0.0.1:8000" : "http://192.168.0.6:8000";

const LOCAL_CANDIDATES =
  Platform.OS === "web"
    ? ["http://127.0.0.1:8000", "http://localhost:8000"]
    : [
        "http://192.168.0.6:8000",
        "http://10.0.2.2:8000",
        "http://127.0.0.1:8000",
      ];

export type AiEngineMode = "local" | "server";
export type CompanionPersona = "warm" | "direct" | "coach";

export type AppPreferences = {
  apiBase: string;
  engineMode: AiEngineMode;
  persona: CompanionPersona;
};

export type CompanionMemory = {
  id: string;
  category: "preference" | "goal" | "context";
  fact: string;
  created_at: string;
};

export type BackendInsights = {
  total_messages: number;
  total_moods: number;
  streak_days?: number;
  mood_counts: Record<string, number>;
  top_mood: string | null;
  summary: string;
};

export type BackendHealth = {
  online: boolean;
  resolvedUrl?: string;
  model?: string;
  version?: string;
  features?: string[];
};

export type ServerChatResult = {
  is_crisis: boolean;
  reply: string;
  resources?: { name: string; contact: string }[];
};

function normalizeBaseUrl(url: string): string {
  return url.trim().replace(/\/+$/, "");
}

export async function loadAppPreferences(): Promise<AppPreferences> {
  try {
    const info = await FileSystem.getInfoAsync(CONFIG_PATH);
    if (!info.exists) {
      return { apiBase: DEFAULT_API_BASE, engineMode: "local", persona: "warm" };
    }
    const raw = await FileSystem.readAsStringAsync(CONFIG_PATH);
    const parsed = JSON.parse(raw);
    return {
      apiBase: parsed?.apiBase ? normalizeBaseUrl(parsed.apiBase) : DEFAULT_API_BASE,
      engineMode: parsed?.engineMode === "server" ? "server" : "local",
      persona:
        parsed?.persona === "direct" || parsed?.persona === "coach"
          ? parsed.persona
          : "warm",
    };
  } catch {
    return { apiBase: DEFAULT_API_BASE, engineMode: "local", persona: "warm" };
  }
}

export async function saveAppPreferences(
  patch: Partial<AppPreferences>,
): Promise<AppPreferences> {
  const current = await loadAppPreferences();
  const next: AppPreferences = {
    apiBase: patch.apiBase
      ? normalizeBaseUrl(patch.apiBase) || DEFAULT_API_BASE
      : current.apiBase,
    engineMode: patch.engineMode ?? current.engineMode,
    persona: patch.persona ?? current.persona,
  };
  await FileSystem.writeAsStringAsync(CONFIG_PATH, JSON.stringify(next));
  return next;
}

export async function getBackendUrl(): Promise<string> {
  const prefs = await loadAppPreferences();
  return prefs.apiBase;
}

export async function setBackendUrl(url: string): Promise<string> {
  const prefs = await saveAppPreferences({ apiBase: url });
  return prefs.apiBase;
}

async function authHeaders(extra: Record<string, string> = {}): Promise<Record<string, string>> {
  const session = await loadAuthSession();
  if (session?.token) {
    return { ...extra, Authorization: `Bearer ${session.token}` };
  }
  return extra;
}

async function fetchWithTimeout(
  url: string,
  options: RequestInit = {},
  timeoutMs = 5000,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const mergedHeaders = await authHeaders(
      (options.headers as Record<string, string>) ?? {},
    );
    return await fetch(url, {
      ...options,
      headers: mergedHeaders,
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

export async function registerAccount(
  email: string,
  password: string,
  displayName: string,
): Promise<AuthSession> {
  const base = await getBackendUrl();
  const resp = await fetchWithTimeout(
    `${base}/auth/register`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: email.trim(),
        password,
        display_name: displayName.trim(),
      }),
    },
    10000,
  );
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new Error(data?.detail || `Sign up failed (${resp.status})`);
  }
  return data as AuthSession;
}

export async function loginAccount(
  email: string,
  password: string,
): Promise<AuthSession> {
  const base = await getBackendUrl();
  const resp = await fetchWithTimeout(
    `${base}/auth/login`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: email.trim(), password }),
    },
    10000,
  );
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new Error(data?.detail || `Sign in failed (${resp.status})`);
  }
  return data as AuthSession;
}

export async function fetchCurrentUser(): Promise<AuthUser | null> {
  try {
    const base = await getBackendUrl();
    const resp = await fetchWithTimeout(`${base}/auth/me`, {}, 4000);
    if (!resp.ok) return null;
    const data = await resp.json();
    return data?.user ?? null;
  } catch {
    return null;
  }
}

export type ActiveModelInfo = {
  version: string;
  filename: string;
  size_mb: number;
  release_notes: string;
  updated_at: string;
};

export type ModelManifest = {
  active_version: string;
  active_model: ActiveModelInfo | null;
  proxy_configured: boolean;
};

export async function fetchModelManifest(): Promise<ModelManifest | null> {
  try {
    const base = await getBackendUrl();
    const resp = await fetchWithTimeout(`${base}/models/manifest`, {}, 4000);
    if (!resp.ok) return null;
    return await resp.json();
  } catch {
    return null;
  }
}

export async function getModelDownloadRequest(version = "v1"): Promise<{
  url: string;
  headers: Record<string, string>;
}> {
  const base = await getBackendUrl();
  const headers = await authHeaders();
  return {
    url: `${base}/models/${version}/download`,
    headers,
  };
}

async function probeHealthUrl(url: string): Promise<BackendHealth> {
  try {
    const resp = await fetchWithTimeout(`${normalizeBaseUrl(url)}/`, {}, 2500);
    if (!resp.ok) return { online: false };
    const data = await resp.json();
    if (data?.status !== "ok") return { online: false };
    return {
      online: true,
      resolvedUrl: normalizeBaseUrl(url),
      model: data?.model,
      version: data?.version,
      features: data?.features,
    };
  } catch {
    return { online: false };
  }
}

export async function checkBackendHealth(
  customUrl?: string,
): Promise<BackendHealth> {
  const primary = customUrl ? normalizeBaseUrl(customUrl) : await getBackendUrl();
  const primaryResult = await probeHealthUrl(primary);
  if (primaryResult.online) return primaryResult;

  // If primary failed and no custom override was forced, probe local fallbacks
  if (!customUrl) {
    for (const candidate of LOCAL_CANDIDATES) {
      if (candidate === primary) continue;
      const res = await probeHealthUrl(candidate);
      if (res.online) {
        await setBackendUrl(candidate);
        return res;
      }
    }
  }
  return { online: false };
}

export async function sendMessageToServer(
  userId: string,
  message: string,
  persona: CompanionPersona = "warm",
): Promise<ServerChatResult> {
  if (isCrisisMessage(message)) {
    return CRISIS_FALLBACK;
  }
  const base = await getBackendUrl();
  const resp = await fetchWithTimeout(
    `${base}/chat`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ user_id: userId, message, persona }),
    },
    60000,
  );
  if (!resp.ok) {
    throw new Error(`Server returned ${resp.status}`);
  }
  const data: ServerChatResult = await resp.json();
  return data.is_crisis ? data : { ...data, reply: tidyReply(data.reply) };
}

export async function fetchRemoteJournal(
  userId: string,
): Promise<JournalEntry[] | null> {
  try {
    const base = await getBackendUrl();
    const resp = await fetchWithTimeout(`${base}/journal/${userId}`, {}, 5000);
    if (!resp.ok) return null;
    const data = await resp.json();
    return Array.isArray(data?.entries) ? data.entries : null;
  } catch {
    return null;
  }
}

export async function pushJournalEntries(
  userId: string,
  entries: JournalEntry[],
): Promise<boolean> {
  if (!entries.length) return true;
  try {
    const base = await getBackendUrl();
    const resp = await fetchWithTimeout(`${base}/journal`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ user_id: userId, entries }),
    });
    return resp.ok;
  } catch {
    return false;
  }
}

export async function deleteRemoteJournalEntry(
  userId: string,
  entryId: string,
): Promise<void> {
  try {
    const base = await getBackendUrl();
    await fetchWithTimeout(`${base}/journal/${userId}/${entryId}`, {
      method: "DELETE",
    });
  } catch {
    // Offline; the local copy is already gone
  }
}

export async function syncMoodsToBackend(
  userId: string,
  moods: MoodEntry[],
): Promise<boolean> {
  if (!moods.length) return true;
  try {
    const base = await getBackendUrl();
    const resp = await fetchWithTimeout(`${base}/moods`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ user_id: userId, moods }),
    });
    return resp.ok;
  } catch {
    return false;
  }
}

export async function fetchBackendInsights(
  userId: string,
): Promise<BackendInsights | null> {
  try {
    const base = await getBackendUrl();
    const resp = await fetchWithTimeout(`${base}/insights/${userId}`, {}, 8500);
    if (!resp.ok) return null;
    return await resp.json();
  } catch {
    return null;
  }
}

export async function loadLocalMemories(): Promise<CompanionMemory[]> {
  try {
    const info = await FileSystem.getInfoAsync(MEMORIES_PATH);
    if (!info.exists) return [];
    const raw = await FileSystem.readAsStringAsync(MEMORIES_PATH);
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function saveLocalMemories(
  memories: CompanionMemory[],
): Promise<void> {
  await FileSystem.writeAsStringAsync(MEMORIES_PATH, JSON.stringify(memories));
}

export async function fetchRemoteMemories(
  userId: string,
): Promise<CompanionMemory[] | null> {
  try {
    const base = await getBackendUrl();
    const resp = await fetchWithTimeout(`${base}/memories/${userId}`, {}, 5000);
    if (!resp.ok) return null;
    const data = await resp.json();
    if (!Array.isArray(data?.memories)) return null;

    const remote: CompanionMemory[] = data.memories.map(
      (m: { id: string | number; category: CompanionMemory["category"]; fact: string; created_at: string }) => ({
        id: String(m.id),
        category: m.category,
        fact: m.fact,
        created_at: m.created_at,
      }),
    );

    const localOnly = (await loadLocalMemories()).filter((m) =>
      m.id.startsWith("local-"),
    );
    const merged = [...localOnly, ...remote];
    await saveLocalMemories(merged);
    return merged;
  } catch {
    return null;
  }
}

export async function addCompanionMemory(
  userId: string,
  fact: string,
  category: CompanionMemory["category"] = "context",
): Promise<CompanionMemory[]> {
  const clean = fact.trim();
  if (!clean) return loadLocalMemories();

  let newMemory: CompanionMemory = {
    id: `local-${Date.now()}`,
    category,
    fact: clean,
    created_at: new Date().toISOString(),
  };

  try {
    const base = await getBackendUrl();
    const resp = await fetchWithTimeout(`${base}/memories`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ user_id: userId, category, fact: clean }),
    });
    if (resp.ok) {
      const data = await resp.json();
      if (data?.memory) {
        newMemory = {
          id: String(data.memory.id),
          category: data.memory.category,
          fact: data.memory.fact,
          created_at: data.memory.created_at,
        };
      }
    }
  } catch {
    // Offline — keep local memory
  }

  const current = await loadLocalMemories();
  const updated = [newMemory, ...current];
  await saveLocalMemories(updated);
  return updated;
}

export async function deleteCompanionMemory(
  userId: string,
  memoryId: string,
): Promise<CompanionMemory[]> {
  const current = await loadLocalMemories();
  const updated = current.filter((m) => m.id !== memoryId);
  await saveLocalMemories(updated);

  if (!memoryId.startsWith("local-")) {
    try {
      const base = await getBackendUrl();
      await fetchWithTimeout(`${base}/memories/${userId}/${memoryId}`, {
        method: "DELETE",
      });
    } catch {
      // Offline — already removed locally
    }
  }
  return updated;
}

export async function clearRemoteHistory(userId: string): Promise<void> {
  try {
    const base = await getBackendUrl();
    await fetchWithTimeout(`${base}/history/${userId}`, { method: "DELETE" });
  } catch {
    // Offline
  }
}

export async function clearRemoteMoods(userId: string): Promise<void> {
  try {
    const base = await getBackendUrl();
    await fetchWithTimeout(`${base}/moods/${userId}`, { method: "DELETE" });
  } catch {
    // Offline
  }
}

export type RemoteHistoryMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
};

export async function fetchRemoteHistory(
  userId: string,
  limit = 100,
): Promise<RemoteHistoryMessage[] | null> {
  try {
    const base = await getBackendUrl();
    const resp = await fetchWithTimeout(
      `${base}/history/${userId}?limit=${limit}`,
      {},
      6000,
    );
    if (!resp.ok) return null;
    const data = await resp.json();
    return Array.isArray(data?.messages) ? data.messages : [];
  } catch {
    return null;
  }
}
