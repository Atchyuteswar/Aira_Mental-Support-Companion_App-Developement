import * as FileSystem from "expo-file-system/legacy";
import { initLlama, LlamaContext } from "llama.rn";
import {
  CompanionPersona,
  getBackendUrl,
  getModelDownloadRequest,
  loadLocalMemories,
} from "./api";
import { loadAuthSession } from "./authStorage";
import { tidyReply } from "./replyStyle";
import { isCrisisMessage, CRISIS_FALLBACK } from "./safety";

const DEFAULT_MODEL_VERSION = "v1";
const MODEL_META_PATH = `${FileSystem.documentDirectory}installed_model.json`;
const HISTORY_PATH = `${FileSystem.documentDirectory}chat_history.json`;
const QUEUE_PATH = `${FileSystem.documentDirectory}sync_queue.json`;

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

export async function downloadModel(
  onProgress: (percent: number) => void,
  targetVersion?: string,
): Promise<string> {
  const previousVersion = await getInstalledModelVersion();
  const version = targetVersion ?? previousVersion;
  const targetPath = getModelPath(version);
  const { url, headers } = await getModelDownloadRequest(version);
  const tempPath = `${targetPath}.tmp`;

  const downloadResumable = FileSystem.createDownloadResumable(
    url,
    tempPath,
    { headers },
    ({ totalBytesWritten, totalBytesExpectedToWrite }) => {
      if (totalBytesExpectedToWrite > 0) {
        onProgress(
          Math.round((totalBytesWritten / totalBytesExpectedToWrite) * 100),
        );
      }
    },
  );

  const result = await downloadResumable.downloadAsync();
  if (!result || (result.status && result.status >= 400)) {
    throw new Error(
      `Server model download failed (${result?.status ?? "no response"}). Make sure the backend is online.`,
    );
  }

  // Release any currently loaded context before swapping files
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

  // Clean up old model file if upgrading to a new version
  if (previousVersion !== version) {
    await FileSystem.deleteAsync(getModelPath(previousVersion), {
      idempotent: true,
    }).catch(() => {});
  }

  return version;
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

  // 2. Build system prompt with persona + saved Companion Memories
  const memories = await loadLocalMemories();
  const memoryBlock =
    memories.length > 0
      ? `\n\nThings the user asked you to remember:\n${memories
          .slice(0, 10)
          .map((m) => `- [${m.category}] ${m.fact}`)
          .join("\n")}`
      : "";
  const fullSystemPrompt = `${SYSTEM_PROMPT} ${PERSONA_TONE[persona]}${memoryBlock}`;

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
