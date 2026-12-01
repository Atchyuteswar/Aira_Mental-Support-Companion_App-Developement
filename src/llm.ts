import * as FileSystem from "expo-file-system/legacy";
import { initLlama, LlamaContext } from "llama.rn";
import {
  CompanionPersona,
  getBackendUrl,
  getModelDownloadRequest,
  loadLocalMemories,
} from "./api";
import { loadAuthSession } from "./authStorage";
import { buildProfilePromptContext, loadUserProfile } from "./profileStorage";
import { tidyReply } from "./replyStyle";
import { isCrisisMessage, CRISIS_FALLBACK } from "./safety";

const DEFAULT_MODEL_VERSION = "v1";
const MODEL_META_PATH = `${FileSystem.documentDirectory}installed_model.json`;
const ACTIVE_DOWNLOAD_PATH = `${FileSystem.documentDirectory}active_download.json`;
const HISTORY_PATH = `${FileSystem.documentDirectory}chat_history.json`;
const QUEUE_PATH = `${FileSystem.documentDirectory}sync_queue.json`;

export type DownloadProgressInfo = {
  percent: number;
  writtenMB: number;
  totalMB: number;
  version: string;
};

export type PendingDownloadSnapshot = {
  version: string;
  url: string;
  fileUri: string;
  resumeData?: string;
  percent: number;
  writtenMB: number;
  totalMB: number;
};

let activeDownloadTask: FileSystem.DownloadResumable | null = null;
let activeDownloadVersion: string | null = null;
let lastSavedSnapshotPercent = -1;
let lastKnownProgress: DownloadProgressInfo = {
  percent: 0,
  writtenMB: 0,
  totalMB: 0,
  version: DEFAULT_MODEL_VERSION,
};

function getModelPath(version: string): string {
  return `${FileSystem.documentDirectory}companion-${version}.gguf`;
}

export async function getInstalledModelVersion(): Promise<string> {
  try {
    const info = await FileSystem.getInfoAsync(MODEL_META_PATH);
    if (!info.exists) return DEFAULT_MODEL_VERSION;
    const parsed = JSON.parse(await FileSystem.readAsStringAsync(MODEL_META_PATH));
    return typeof parsed?.version === "string" && parsed.version
      ? parsed.version
      : DEFAULT_MODEL_VERSION;
  } catch {
    return DEFAULT_MODEL_VERSION;
  }
}

async function setInstalledModelVersion(version: string): Promise<void> {
  await FileSystem.writeAsStringAsync(
    MODEL_META_PATH,
    JSON.stringify({ version, updatedAt: new Date().toISOString() }),
  );
}

const SYSTEM_PROMPT =
  "You're a companion the user talks to about their day and how they feel. Talk like a perceptive friend, not a therapist or a support agent. Reply in one to four short sentences of plain text. No lists, headings, or emoji. Respond to the specific thing they said. Don't open with 'I hear you', 'It sounds like', or 'That's valid', and don't repeat their message back to them. Don't close with reminders that they're not alone or offers of more help. Ask at most one question, and only when you need the answer. Give advice only when they ask for it.";

let llamaContext: LlamaContext | null = null;

export type StoredMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
  isCrisis?: boolean;
  resources?: { name: string; contact: string }[];
};

// --- Local Persistence & Offline Queue ---
export async function loadLocalHistory(): Promise<StoredMessage[]> {
  try {
    const info = await FileSystem.getInfoAsync(HISTORY_PATH);
    if (!info.exists) return [];
    const raw = await FileSystem.readAsStringAsync(HISTORY_PATH);
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

export async function saveLocalHistory(messages: StoredMessage[]) {
  await FileSystem.writeAsStringAsync(HISTORY_PATH, JSON.stringify(messages));
}

async function enqueueForSync(
  msgs: { role: "user" | "assistant"; content: string; timestamp: string }[],
) {
  let queue: typeof msgs = [];
  try {
    const info = await FileSystem.getInfoAsync(QUEUE_PATH);
    if (info.exists)
      queue = JSON.parse(await FileSystem.readAsStringAsync(QUEUE_PATH));
  } catch {}
  queue.push(...msgs);
  await FileSystem.writeAsStringAsync(QUEUE_PATH, JSON.stringify(queue));
}

export async function getSyncQueueCount(): Promise<number> {
  try {
    const info = await FileSystem.getInfoAsync(QUEUE_PATH);
    if (!info.exists) return 0;
    const queue = JSON.parse(await FileSystem.readAsStringAsync(QUEUE_PATH));
    return Array.isArray(queue) ? queue.length : 0;
  } catch {
    return 0;
  }
}

export async function flushSyncQueue(userId: string) {
  try {
    const info = await FileSystem.getInfoAsync(QUEUE_PATH);
    if (!info.exists) return;
    const queue = JSON.parse(await FileSystem.readAsStringAsync(QUEUE_PATH));
    if (!queue.length) return;

    const apiBase = await getBackendUrl();
    const session = await loadAuthSession();
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (session?.token) headers.Authorization = `Bearer ${session.token}`;
    const resp = await fetch(`${apiBase}/sync`, {
      method: "POST",
      headers,
      body: JSON.stringify({ user_id: userId, messages: queue }),
    });
    if (resp.ok) {
      await FileSystem.writeAsStringAsync(QUEUE_PATH, JSON.stringify([]));
    }
  } catch {
    // Still offline — keep queue intact for next attempt
  }
}

// --- Model Management ---
const LEGACY_MODEL_PATH = `${FileSystem.documentDirectory}Qwen2.5-3B-Instruct.Q4_K_M.gguf`;
const MIN_MODEL_SIZE_BYTES = 100_000_000; // 100 MB — catches broken/401 HTML downloads safely

export async function verifyLocalModel(
  explicitVersion?: string,
): Promise<{
  valid: boolean;
  sizeMB: number;
  version: string;
}> {
  const version = explicitVersion ?? (await getInstalledModelVersion());
  const modelPath = getModelPath(version);

  // 1. Auto-migrate the old filename if it exists
  if (version === "v1") {
    const legacyInfo = await FileSystem.getInfoAsync(LEGACY_MODEL_PATH);
    const currentInfo = await FileSystem.getInfoAsync(modelPath);
    if (legacyInfo.exists && !currentInfo.exists) {
      await FileSystem.moveAsync({ from: LEGACY_MODEL_PATH, to: modelPath });
    }
  }

  // 2. Check if the model file exists
  const info = await FileSystem.getInfoAsync(modelPath);

  if (!info.exists) {
    return { valid: false, sizeMB: 0, version };
  }

  // Only reject if size is explicitly present AND tiny (e.g., an error page)
  if (
    "size" in info &&
    typeof info.size === "number" &&
    info.size < MIN_MODEL_SIZE_BYTES
  ) {
    await FileSystem.deleteAsync(modelPath, { idempotent: true });
    return { valid: false, sizeMB: 0, version };
  }

  const sizeMB =
    "size" in info && typeof info.size === "number"
      ? Math.round(info.size / (1024 * 1024))
      : 1930;

  return { valid: true, sizeMB, version };
}

export async function getPendingDownloadSnapshot(): Promise<PendingDownloadSnapshot | null> {
  try {
    const info = await FileSystem.getInfoAsync(ACTIVE_DOWNLOAD_PATH);
    if (!info.exists) return null;
    const raw = await FileSystem.readAsStringAsync(ACTIVE_DOWNLOAD_PATH);
    const parsed = JSON.parse(raw);
    if (!parsed?.version || !parsed?.fileUri || !parsed?.url) return null;
    return parsed as PendingDownloadSnapshot;
  } catch {
    return null;
  }
}

async function savePendingDownloadSnapshot(
  snapshot: PendingDownloadSnapshot,
): Promise<void> {
  try {
    await FileSystem.writeAsStringAsync(
      ACTIVE_DOWNLOAD_PATH,
      JSON.stringify(snapshot),
    );
  } catch {
    // Non-fatal
  }
}

async function clearPendingDownloadSnapshot(): Promise<void> {
  await FileSystem.deleteAsync(ACTIVE_DOWNLOAD_PATH, { idempotent: true }).catch(
    () => {},
  );
}

let lastProgressTimestamp = 0;

export function isDownloadStalled(staleMs = 5000): boolean {
  if (!activeDownloadTask) return false;
  if (lastProgressTimestamp === 0) return false;
  return Date.now() - lastProgressTimestamp >= staleMs;
}

export async function snapshotActiveDownload(): Promise<PendingDownloadSnapshot | null> {
  if (!activeDownloadTask || !activeDownloadVersion) {
    return getPendingDownloadSnapshot();
  }
  try {
    const sav = activeDownloadTask.savable();
    const snapshot: PendingDownloadSnapshot = {
      version: activeDownloadVersion,
      url: sav.url,
      fileUri: sav.fileUri,
      resumeData: sav.resumeData,
      percent: lastKnownProgress.percent,
      writtenMB: lastKnownProgress.writtenMB,
      totalMB: lastKnownProgress.totalMB,
    };
    await savePendingDownloadSnapshot(snapshot);
    return snapshot;
  } catch {
    return getPendingDownloadSnapshot();
  }
}

export async function abortAndResetActiveDownload(): Promise<PendingDownloadSnapshot | null> {
  const snap = await snapshotActiveDownload();
  const task = activeDownloadTask;
  activeDownloadTask = null;
  activeDownloadVersion = null;
  lastProgressTimestamp = 0;
  if (task) {
    // Guard with a 2s timeout so a stuck native pauseAsync never hangs the UI
    await Promise.race([
      task.pauseAsync().catch(() => {}),
      new Promise<void>((resolve) => setTimeout(resolve, 2000)),
    ]);
  }
  return snap;
}

export async function pauseModelDownload(): Promise<PendingDownloadSnapshot | null> {
  if (!activeDownloadTask || !activeDownloadVersion) {
    return getPendingDownloadSnapshot();
  }
  const task = activeDownloadTask;
  const version = activeDownloadVersion;
  try {
    const paused = await Promise.race([
      task.pauseAsync(),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 2500)),
    ]);
    const sav = paused ?? task.savable();
    const snapshot: PendingDownloadSnapshot = {
      version,
      url: sav.url,
      fileUri: sav.fileUri,
      resumeData: sav.resumeData,
      percent: lastKnownProgress.percent,
      writtenMB: lastKnownProgress.writtenMB,
      totalMB: lastKnownProgress.totalMB,
    };
    await savePendingDownloadSnapshot(snapshot);
    activeDownloadTask = null;
    activeDownloadVersion = null;
    lastProgressTimestamp = 0;
    return snapshot;
  } catch {
    activeDownloadTask = null;
    activeDownloadVersion = null;
    lastProgressTimestamp = 0;
    return getPendingDownloadSnapshot();
  }
}

async function finalizeDownloadedModel(
  version: string,
  tempPath: string,
  previousVersion: string,
): Promise<string> {
  const targetPath = getModelPath(version);
  if (llamaContext) {
    try {
      await llamaContext.release();
    } catch {}
    llamaContext = null;
  }

  await FileSystem.deleteAsync(targetPath, { idempotent: true });
  await FileSystem.moveAsync({ from: tempPath, to: targetPath });

  const check = await verifyLocalModel(version);
  if (!check.valid) {
    throw new Error(
      "Downloaded model failed size verification. Check HF_TOKEN on the backend.",
    );
  }

  await setInstalledModelVersion(version);
  await clearPendingDownloadSnapshot();

  if (previousVersion !== version) {
    await FileSystem.deleteAsync(getModelPath(previousVersion), {
      idempotent: true,
    }).catch(() => {});
  }

  return version;
}

export async function downloadModel(
  onProgress: (percent: number, info?: DownloadProgressInfo) => void,
  targetVersion?: string,
  resumeExisting = true,
): Promise<string> {
  const previousVersion = await getInstalledModelVersion();
  const pending = resumeExisting ? await getPendingDownloadSnapshot() : null;
  const version = targetVersion ?? pending?.version ?? previousVersion;
  const targetPath = getModelPath(version);
  const { url, headers } = await getModelDownloadRequest(version);
  const tempPath = `${targetPath}.tmp`;

  lastSavedSnapshotPercent = -1;
  lastKnownProgress = {
    percent: pending && pending.version === version ? pending.percent : 0,
    writtenMB: pending && pending.version === version ? pending.writtenMB : 0,
    totalMB: pending && pending.version === version ? pending.totalMB : 0,
    version,
  };

  const handleProgress = ({
    totalBytesWritten,
    totalBytesExpectedToWrite,
  }: {
    totalBytesWritten: number;
    totalBytesExpectedToWrite: number;
  }) => {
    lastProgressTimestamp = Date.now();
    if (totalBytesExpectedToWrite <= 0) return;
    const pct = Math.min(
      100,
      Math.max(0, Math.round((totalBytesWritten / totalBytesExpectedToWrite) * 100)),
    );
    const writtenMB = Math.round(totalBytesWritten / (1024 * 1024));
    const totalMB = Math.round(totalBytesExpectedToWrite / (1024 * 1024));
    const info: DownloadProgressInfo = {
      percent: pct,
      writtenMB,
      totalMB,
      version,
    };
    lastKnownProgress = info;
    onProgress(pct, info);

    if (
      activeDownloadTask &&
      (pct === 0 || pct - lastSavedSnapshotPercent >= 3)
    ) {
      lastSavedSnapshotPercent = pct;
      const sav = activeDownloadTask.savable();
      savePendingDownloadSnapshot({
        version,
        url: sav.url,
        fileUri: sav.fileUri,
        resumeData: sav.resumeData,
        percent: pct,
        writtenMB,
        totalMB,
      });
    }
  };

  const canResume =
    Boolean(pending) &&
    pending?.version === version &&
    pending?.fileUri === tempPath &&
    Boolean(pending?.resumeData);

  const downloadOptions: FileSystem.DownloadOptions = {
    headers,
    sessionType: FileSystem.FileSystemSessionType.BACKGROUND,
  };

  const downloadResumable = FileSystem.createDownloadResumable(
    url,
    tempPath,
    downloadOptions,
    handleProgress,
    canResume ? pending?.resumeData : undefined,
  );

  activeDownloadTask = downloadResumable;
  activeDownloadVersion = version;
  lastProgressTimestamp = Date.now();

  try {
    let result: FileSystem.FileSystemDownloadResult | undefined;
    if (canResume) {
      try {
        result = await downloadResumable.resumeAsync();
      } catch {
        // Fallback to fresh background download if resumeData expired or server rejected Range
        const freshResumable = FileSystem.createDownloadResumable(
          url,
          tempPath,
          downloadOptions,
          handleProgress,
        );
        activeDownloadTask = freshResumable;
        lastProgressTimestamp = Date.now();
        result = await freshResumable.downloadAsync();
      }
    } else {
      result = await downloadResumable.downloadAsync();
    }

    if (!result) {
      // Download was paused manually or by OS backgrounding — keep snapshot intact
      throw new Error("DOWNLOAD_PAUSED");
    }
    if (result.status && result.status >= 400) {
      await clearPendingDownloadSnapshot();
      throw new Error(
        `Server model download failed (${result.status}). Make sure the backend is online.`,
      );
    }

    return await finalizeDownloadedModel(version, tempPath, previousVersion);
  } finally {
    if (activeDownloadTask === downloadResumable || activeDownloadVersion === version) {
      activeDownloadTask = null;
      activeDownloadVersion = null;
      lastProgressTimestamp = 0;
    }
  }
}

export async function loadLocalModel() {
  if (llamaContext) return llamaContext;
  const version = await getInstalledModelVersion();
  llamaContext = await initLlama({
    model: getModelPath(version),
    n_ctx: 1024,
    n_threads: 6,
    use_mlock: true,
  });
  return llamaContext;
}

const PERSONA_TONE: Record<CompanionPersona, string> = {
  warm: "Lean gentle and patient.",
  direct: "Be plain and brief. Say what you actually think.",
  coach: "Help them find one small, concrete next step.",
};

// --- Streaming Local Inference ---
export async function sendMessageLocal(
  userId: string,
  userText: string,
  history: { role: "user" | "assistant"; content: string }[],
  onToken: (token: string) => void,
  persona: CompanionPersona = "warm",
) {
  // 1. Offline crisis gate FIRST
  if (isCrisisMessage(userText)) {
    return CRISIS_FALLBACK;
  }

  // 2. Build system prompt with persona + User Setup Profile + saved Companion Memories
  const [memories, userProfile] = await Promise.all([
    loadLocalMemories(),
    loadUserProfile(userId),
  ]);
  const profileBlock = buildProfilePromptContext(userProfile);
  const sortedMemories = [...memories].sort(
    (a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)),
  );
  const memoryBlock =
    sortedMemories.length > 0
      ? `\n\nSaved memories & past conversation context (reference naturally when helpful):\n${sortedMemories
          .slice(0, 10)
          .map((m) => `- [${m.category}${m.pinned ? " · pinned" : ""}] ${m.fact}`)
          .join("\n")}`
      : "";
  const fullSystemPrompt = `${SYSTEM_PROMPT} ${PERSONA_TONE[persona]}${profileBlock}${memoryBlock}`;

  // 3. Stream tokens locally from llama.rn
  const ctx = await loadLocalModel();
  const result = await ctx.completion(
    {
      messages: [
        { role: "system", content: fullSystemPrompt },
        ...history.slice(-10),
        { role: "user", content: userText },
      ],
      n_predict: 200,
      temperature: 0.7,
      top_p: 0.9,
      stop: ["<|im_end|>", "<|endoftext|>"],
    },
    (data) => {
      if (data.token) onToken(data.token);
    },
  );

  const reply = tidyReply(result.text);
  const now = new Date().toISOString();

  // 3. Queue and attempt immediate sync
  await enqueueForSync([
    { role: "user", content: userText, timestamp: now },
    { role: "assistant", content: reply, timestamp: now },
  ]);
  flushSyncQueue(userId);

  return { is_crisis: false, reply };
}
