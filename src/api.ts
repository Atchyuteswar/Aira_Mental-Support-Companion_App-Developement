import * as FileSystem from "expo-file-system/legacy";
import { Platform } from "react-native";
import { AuthSession, AuthUser, loadAuthSession } from "./authStorage";
import { JournalEntry } from "./journalStorage";
import { MoodEntry } from "./moodStorage";
import {
  loadUserProfile,
  saveUserProfile,
  UserProfile,
} from "./profileStorage";
import { loadSafetyPlan, SafetyPlan, saveSafetyPlan } from "./safetyPlanStorage";
import { tidyReply } from "./replyStyle";
import { CRISIS_FALLBACK, isCrisisMessage } from "./safety";

const CONFIG_PATH = `${FileSystem.documentDirectory}backend_config.json`;
const MEMORIES_PATH = `${FileSystem.documentDirectory}companion_memories.json`;

// Fixed production Render backend (no trailing slash)
export const DEFAULT_API_BASE =
  "https://aira-mental-support-companion-app.onrender.com";

export type AiEngineMode = "local" | "server";
export type CompanionPersona = "warm" | "direct" | "coach";

export type AppPreferences = {
  apiBase: string;
  engineMode: AiEngineMode;
  persona: CompanionPersona;
  selectedModelVersion?: string;
  modelChoiceDone?: boolean;
  reminderEnabled?: boolean;
  reminderHour?: number;
};

export type CompanionMemory = {
  id: string;
  category: "preference" | "goal" | "context";
  fact: string;
  created_at: string;
  pinned?: boolean;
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
      selectedModelVersion:
        typeof parsed?.selectedModelVersion === "string"
          ? parsed.selectedModelVersion
          : undefined,
      modelChoiceDone: Boolean(parsed?.modelChoiceDone),
    };
  } catch {
    return {
      apiBase: DEFAULT_API_BASE,
      engineMode: "local",
      persona: "warm",
    };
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
    selectedModelVersion:
      patch.selectedModelVersion !== undefined
        ? patch.selectedModelVersion
        : current.selectedModelVersion,
    modelChoiceDone:
      patch.modelChoiceDone !== undefined
        ? patch.modelChoiceDone
        : current.modelChoiceDone,
  };
  await FileSystem.writeAsStringAsync(CONFIG_PATH, JSON.stringify(next));
  return next;
}

export async function getBackendUrl(): Promise<string> {
  return DEFAULT_API_BASE;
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
  is_active?: boolean;
  updated_at: string;
};

export type ModelManifest = {
  active_version: string;
  active_model: ActiveModelInfo | null;
  proxy_configured: boolean;
  models?: ActiveModelInfo[];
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
    // Allow slightly longer timeout for Render free-tier cold start wake-up
    const resp = await fetchWithTimeout(`${normalizeBaseUrl(url)}/`, {}, 8000);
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

export async function checkBackendHealth(): Promise<BackendHealth> {
  return probeHealthUrl(DEFAULT_API_BASE);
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
      body: JSON.stringify({
        user_id: userId,
        message,
        persona,
      }),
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
      (m: {
        id: string | number;
        category: CompanionMemory["category"];
        fact: string;
        created_at: string;
        pinned?: boolean;
      }) => ({
        id: String(m.id),
        category: m.category,
        fact: m.fact,
        created_at: m.created_at,
        pinned: Boolean(m.pinned),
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
  const current = await loadLocalMemories();
  if (!clean) return current;

  const normalized = clean.toLowerCase();
  if (current.some((m) => m.fact.trim().toLowerCase() === normalized)) {
    return current;
  }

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

  const latest = await loadLocalMemories();
  if (latest.some((m) => m.fact.trim().toLowerCase() === normalized)) {
    return latest;
  }
  let updated = [newMemory, ...latest];
  if (updated.length > 100) {
    // Prune oldest auto-generated past-chat memories first
    const excess = updated.length - 100;
    const autoIndices: number[] = [];
    for (let i = updated.length - 1; i >= 0; i--) {
      if (updated[i].fact.startsWith("Past chat (")) autoIndices.push(i);
    }
    const dropSet = new Set(autoIndices.slice(0, excess));
    updated = updated.filter((_, idx) => !dropSet.has(idx)).slice(0, 100);
  }
  await saveLocalMemories(updated);
  return updated;
}

export async function updateCompanionMemory(
  userId: string,
  memoryId: string,
  patch: {
    fact?: string;
    category?: CompanionMemory["category"];
    pinned?: boolean;
  },
): Promise<CompanionMemory[]> {
  const current = await loadLocalMemories();
  const updated = current
    .map((m) =>
      m.id === memoryId
        ? {
            ...m,
            fact: patch.fact !== undefined ? patch.fact.trim() : m.fact,
            category: patch.category !== undefined ? patch.category : m.category,
            pinned: patch.pinned !== undefined ? patch.pinned : m.pinned,
          }
        : m,
    )
    .sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)));
  await saveLocalMemories(updated);

  if (!memoryId.startsWith("local-")) {
    try {
      const base = await getBackendUrl();
      await fetchWithTimeout(`${base}/memories/${userId}/${memoryId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
    } catch {
      // Offline — already updated locally
    }
  }
  return updated;
}

export async function fetchRemoteSafetyPlan(
  userId: string,
): Promise<SafetyPlan | null> {
  try {
    const base = await getBackendUrl();
    const resp = await fetchWithTimeout(`${base}/safety-plan/${userId}`, {}, 5000);
    if (!resp.ok) return loadSafetyPlan(userId);
    const data = await resp.json();
    const sp = data?.safety_plan;
    if (!sp) return loadSafetyPlan(userId);
    const mapped: SafetyPlan = {
      warningSigns: sp.warning_signs || "",
      copingSteps: sp.coping_steps || "",
      trustedContacts: sp.trusted_contacts || "",
      safePlaces: sp.safe_places || "",
      updatedAt: sp.updated_at || new Date().toISOString(),
    };
    await saveSafetyPlan(userId, mapped);
    return mapped;
  } catch {
    return loadSafetyPlan(userId);
  }
}

export async function saveRemoteSafetyPlan(
  userId: string,
  plan: SafetyPlan,
): Promise<SafetyPlan> {
  const stamped: SafetyPlan = { ...plan, updatedAt: new Date().toISOString() };
  await saveSafetyPlan(userId, stamped);
  try {
    const base = await getBackendUrl();
    await fetchWithTimeout(`${base}/safety-plan`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        user_id: userId,
        warning_signs: stamped.warningSigns,
        coping_steps: stamped.copingSteps,
        trusted_contacts: stamped.trustedContacts,
        safe_places: stamped.safePlaces,
      }),
    });
  } catch {
    // Offline — local copy already saved
  }
  return stamped;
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

export async function fetchRemoteProfile(
  userId: string,
): Promise<UserProfile | null> {
  try {
    const base = await getBackendUrl();
    const resp = await fetchWithTimeout(`${base}/profile/${userId}`, {}, 5000);
    if (!resp.ok) return null;
    const data = await resp.json();
    const p = data?.profile;
    if (!p) return null;
    const mapped: UserProfile = {
      preferredName: p.preferred_name ?? "",
      pronouns: p.pronouns ?? "",
      focusAreas: Array.isArray(p.focus_areas) ? p.focus_areas : [],
      supportStyle:
        p.support_style === "direct" || p.support_style === "coach"
          ? p.support_style
          : "warm",
      triggersToAvoid: p.triggers_to_avoid ?? "",
      copingPreferences: p.coping_preferences ?? "",
      aboutMe: p.about_me ?? "",
      onboardingCompleted: Boolean(p.onboarding_completed),
      updatedAt: p.updated_at ?? new Date().toISOString(),
    };
    const local = await loadUserProfile(userId);
    const hasDetails = Boolean(
      mapped.preferredName.trim() ||
        mapped.pronouns.trim() ||
        mapped.focusAreas.length > 0 ||
        mapped.aboutMe.trim() ||
        mapped.copingPreferences.trim() ||
        mapped.triggersToAvoid.trim(),
    );
    mapped.onboardingSkipped = hasDetails
      ? false
      : (local?.onboardingSkipped ?? true);
    if (local && local.updatedAt > mapped.updatedAt) {
      return local;
    }
    await saveUserProfile(userId, mapped);
    return mapped;
  } catch {
    return null;
  }
}

export async function saveRemoteProfile(
  userId: string,
  profile: UserProfile,
): Promise<UserProfile> {
  await saveUserProfile(userId, profile);
  try {
    const base = await getBackendUrl();
    const resp = await fetchWithTimeout(
      `${base}/profile`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          user_id: userId,
          preferred_name: profile.preferredName,
          pronouns: profile.pronouns,
          focus_areas: profile.focusAreas,
          support_style: profile.supportStyle,
          triggers_to_avoid: profile.triggersToAvoid,
          coping_preferences: profile.copingPreferences,
          about_me: profile.aboutMe,
          onboarding_completed: profile.onboardingCompleted,
        }),
      },
      7000,
    );
    if (resp.ok) {
      const data = await resp.json();
      if (data?.profile?.updated_at) {
        const synced = { ...profile, updatedAt: data.profile.updated_at };
        await saveUserProfile(userId, synced);
        return synced;
      }
    }
  } catch {
    // Offline — keep local copy; syncs on next launch/Sync Now
  }
  return profile;
}

export type RemoteHistoryMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
};

export type UserStorageUsage = {
  user_id: string;
  used_bytes: number;
  limit_bytes: number;
  percent_used: number;
  warning: boolean;
  limit_reached: boolean;
  breakdown: {
    messages: number;
    memories: number;
    journal: number;
    moods: number;
    profile: number;
  };
  counts: {
    messages: number;
    memories: number;
    journal: number;
    moods: number;
  };
};

export async function fetchUserStorageUsage(
  userId: string,
): Promise<UserStorageUsage | null> {
  try {
    const base = await getBackendUrl();
    const resp = await fetchWithTimeout(`${base}/storage/${userId}`, {}, 5000);
    if (!resp.ok) return null;
    return (await resp.json()) as UserStorageUsage;
  } catch {
    return null;
  }
}

const DEFAULT_STORAGE_LIMIT_BYTES = 10 * 1024 * 1024; // 10 MB

function estimateEncryptedBytes(text: string): number {
  if (!text) return 0;
  // Mirrors Fernet Base64 overhead (~4/3 + 60 bytes) + row metadata
  return Math.ceil(text.length * 1.35) + 96;
}

export function estimateLocalStorageUsage(params: {
  userId: string;
  messages: { content: string }[];
  sessions: { messages: { content: string }[] }[];
  journalEntries: { body: string }[];
  moodEntries: { mood: string; note?: string }[];
  memories: { fact: string }[];
  profile: UserProfile | null;
}): UserStorageUsage {
  const allMessages = [
    ...params.messages,
    ...params.sessions.flatMap((s) => s.messages),
  ];
  const msgBytes = allMessages.reduce(
    (sum, m) => sum + estimateEncryptedBytes(m.content),
    0,
  );
  const jrnlBytes = params.journalEntries.reduce(
    (sum, e) => sum + estimateEncryptedBytes(e.body),
    0,
  );
  const moodBytes = params.moodEntries.reduce(
    (sum, m) => sum + estimateEncryptedBytes(m.note || "") + 80,
    0,
  );
  const memBytes = params.memories.reduce(
    (sum, m) => sum + estimateEncryptedBytes(m.fact),
    0,
  );
  const profBytes = params.profile
    ? estimateEncryptedBytes(JSON.stringify(params.profile))
    : 0;

  const used = msgBytes + jrnlBytes + moodBytes + memBytes + profBytes;
  const limit = DEFAULT_STORAGE_LIMIT_BYTES;
  const pct = Math.round(Math.min(100, (used / limit) * 100) * 10) / 10;

  return {
    user_id: params.userId,
    used_bytes: used,
    limit_bytes: limit,
    percent_used: pct,
    warning: used >= limit * 0.8,
    limit_reached: used >= limit,
    breakdown: {
      messages: msgBytes,
      memories: memBytes,
      journal: jrnlBytes,
      moods: moodBytes,
      profile: profBytes,
    },
    counts: {
      messages: allMessages.length,
      memories: params.memories.length,
      journal: params.journalEntries.length,
      moods: params.moodEntries.length,
    },
  };
}

export async function updateAccountDisplayName(
  displayName: string,
): Promise<AuthUser> {
  const base = await getBackendUrl();
  const resp = await fetchWithTimeout(`${base}/auth/me`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ display_name: displayName.trim() }),
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new Error(data?.detail || "Could not update display name");
  }
  return data.user as AuthUser;
}

export async function changeAccountPassword(
  currentPassword: string,
  newPassword: string,
): Promise<void> {
  const base = await getBackendUrl();
  const resp = await fetchWithTimeout(`${base}/auth/change-password`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      current_password: currentPassword,
      new_password: newPassword,
    }),
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new Error(data?.detail || "Could not change password");
  }
}

export async function deleteUserAccount(): Promise<void> {
  const base = await getBackendUrl();
  const resp = await fetchWithTimeout(`${base}/auth/me`, {
    method: "DELETE",
  });
  if (!resp.ok && resp.status !== 404) {
    const data = await resp.json().catch(() => ({}));
    throw new Error(data?.detail || "Could not delete account");
  }
}

export async function clearRemoteMemories(userId: string): Promise<void> {
  try {
    const base = await getBackendUrl();
    await fetchWithTimeout(`${base}/memories/${userId}`, { method: "DELETE" });
  } catch {
    // Offline
  }
}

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

export type AdminAnnouncement = {
  id: string;
  target_user_id: string;
  title: string;
  body: string;
  created_at: string;
};

export async function registerPushToken(
  userId: string,
  token: string,
  platform: string,
): Promise<boolean> {
  try {
    const base = await getBackendUrl();
    const resp = await fetchWithTimeout(
      `${base}/notifications/register-token`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ user_id: userId, token, platform }),
      },
      6000,
    );
    return resp.ok;
  } catch {
    return false;
  }
}

export async function fetchNotificationInbox(
  userId: string,
): Promise<AdminAnnouncement[]> {
  try {
    const base = await getBackendUrl();
    const resp = await fetchWithTimeout(
      `${base}/notifications/inbox?user_id=${encodeURIComponent(userId)}&limit=10`,
      {},
      6000,
    );
    if (!resp.ok) return [];
    const data = await resp.json();
    return Array.isArray(data?.notifications) ? data.notifications : [];
  } catch {
    return [];
  }
}
