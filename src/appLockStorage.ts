import * as FileSystem from "expo-file-system/legacy";
import { Platform } from "react-native";

const PIN_KEY = "aira_app_lock_pin_v1";
const PIN_FALLBACK_PATH = `${FileSystem.documentDirectory}app_lock_pin.json`;
const PREFS_PATH = `${FileSystem.documentDirectory}app_lock_prefs.json`;

export type AppLockPrefs = {
  enabled: boolean;
  timeoutMinutes: number; // 0 = immediate on background return
};

const DEFAULT_PREFS: AppLockPrefs = {
  enabled: false,
  timeoutMinutes: 1,
};

type SecureStoreModule = {
  getItemAsync: (key: string) => Promise<string | null>;
  setItemAsync: (key: string, value: string) => Promise<void>;
  deleteItemAsync: (key: string) => Promise<void>;
};

let cachedSecureStore: SecureStoreModule | null | undefined;

function getSecureStore(): SecureStoreModule | null {
  if (Platform.OS === "web") return null;
  if (cachedSecureStore !== undefined) return cachedSecureStore;

  const expoModules = (
    globalThis as { expo?: { modules?: Record<string, unknown> } }
  ).expo?.modules;

  // Never call require("expo-secure-store") if the native module isn't in this binary
  if (!expoModules || !expoModules.ExpoSecureStore) {
    cachedSecureStore = null;
    return null;
  }

  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    cachedSecureStore = require("expo-secure-store") as SecureStoreModule;
  } catch {
    cachedSecureStore = null;
  }
  return cachedSecureStore;
}

function hashPin(pin: string): string {
  const salted = `aira::pin::v1::${pin}`;
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < salted.length; i++) {
    const ch = salted.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 =
    Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^
    Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 =
    Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^
    Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `${(h1 >>> 0).toString(16).padStart(8, "0")}${(h2 >>> 0)
    .toString(16)
    .padStart(8, "0")}`;
}

async function readStoredPinHash(): Promise<string | null> {
  if (Platform.OS === "web") return null;
  const secureStore = getSecureStore();
  if (secureStore) {
    try {
      const val = await secureStore.getItemAsync(PIN_KEY);
      if (val) return val;
    } catch {
      // Fall through to file fallback
    }
  }
  try {
    const info = await FileSystem.getInfoAsync(PIN_FALLBACK_PATH);
    if (!info.exists) return null;
    const raw = await FileSystem.readAsStringAsync(PIN_FALLBACK_PATH);
    const parsed = JSON.parse(raw);
    return typeof parsed?.hash === "string" ? parsed.hash : null;
  } catch {
    return null;
  }
}

async function writeStoredPinHash(hash: string): Promise<void> {
  if (Platform.OS === "web") return;
  const secureStore = getSecureStore();
  if (secureStore) {
    try {
      await secureStore.setItemAsync(PIN_KEY, hash);
      return;
    } catch {
      // Fall through to file fallback
    }
  }
  await FileSystem.writeAsStringAsync(
    PIN_FALLBACK_PATH,
    JSON.stringify({ hash }),
  );
}

async function deleteStoredPinHash(): Promise<void> {
  if (Platform.OS === "web") return;
  const secureStore = getSecureStore();
  if (secureStore) {
    await secureStore.deleteItemAsync(PIN_KEY).catch(() => {});
  }
  await FileSystem.deleteAsync(PIN_FALLBACK_PATH, { idempotent: true }).catch(
    () => {},
  );
}

export async function loadAppLockPrefs(): Promise<AppLockPrefs> {
  try {
    if (Platform.OS === "web") return DEFAULT_PREFS;
    const info = await FileSystem.getInfoAsync(PREFS_PATH);
    if (!info.exists) return DEFAULT_PREFS;
    const raw = await FileSystem.readAsStringAsync(PREFS_PATH);
    const parsed = JSON.parse(raw);
    return {
      enabled: Boolean(parsed?.enabled),
      timeoutMinutes:
        typeof parsed?.timeoutMinutes === "number" ? parsed.timeoutMinutes : 1,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

export async function saveAppLockPrefs(prefs: AppLockPrefs): Promise<void> {
  if (Platform.OS === "web") return;
  await FileSystem.writeAsStringAsync(PREFS_PATH, JSON.stringify(prefs));
}

export async function setAppLockPin(pin: string): Promise<void> {
  if (Platform.OS === "web") return;
  await writeStoredPinHash(hashPin(pin));
  const current = await loadAppLockPrefs();
  await saveAppLockPrefs({ ...current, enabled: true });
}

export async function verifyAppLockPin(pin: string): Promise<boolean> {
  if (Platform.OS === "web") return true;
  try {
    const stored = await readStoredPinHash();
    if (!stored) return true;
    return stored === hashPin(pin) || stored === pin;
  } catch {
    return false;
  }
}

export async function disableAppLock(): Promise<void> {
  if (Platform.OS === "web") return;
  await deleteStoredPinHash();
  await saveAppLockPrefs({ enabled: false, timeoutMinutes: 1 });
}

export async function hasAppLockPin(): Promise<boolean> {
  if (Platform.OS === "web") return false;
  try {
    const stored = await readStoredPinHash();
    return Boolean(stored && stored.length >= 4);
  } catch {
    return false;
  }
}
