import * as FileSystem from "expo-file-system/legacy";

const DEVICE_ID_PATH = `${FileSystem.documentDirectory}device_id.txt`;

// Plain JS UUID v4 — fine here since this is just an opaque identifier,
// not a cryptographic secret, so no native crypto module is needed.
function generateUUID(): string {
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export async function getOrCreateDeviceId(): Promise<string> {
  try {
    const info = await FileSystem.getInfoAsync(DEVICE_ID_PATH);
    if (info.exists) {
      const existing = await FileSystem.readAsStringAsync(DEVICE_ID_PATH);
      if (existing.trim()) return existing.trim();
    }
  } catch {
    // fall through to generate a fresh one
  }

  const id = generateUUID();
  try {
    await FileSystem.writeAsStringAsync(DEVICE_ID_PATH, id);
  } catch {
    // Non-fatal on environments without writable FileSystem (e.g. web)
  }
  return id;
}