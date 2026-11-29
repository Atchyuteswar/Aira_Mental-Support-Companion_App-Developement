import * as FileSystem from "expo-file-system/legacy";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

const PIN_KEY = "aira_app_lock_pin_v1";
const PREFS_PATH = `${FileSystem.documentDirectory}app_lock_prefs.json`;

export type AppLockPrefs = {
  enabled: boolean;
  timeoutMinutes: number; // 0 = immediate on background return
};

const DEFAULT_PREFS: AppLockPrefs = {
  enabled: false,
  timeoutMinutes: 1,
};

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
  await SecureStore.setItemAsync(PIN_KEY, pin);
  const current = await loadAppLockPrefs();
  await saveAppLockPrefs({ ...current, enabled: true });
}

export async function verifyAppLockPin(pin: string): Promise<boolean> {
  if (Platform.OS === "web") return true;
  try {
    const stored = await SecureStore.getItemAsync(PIN_KEY);
    if (!stored) return true;
    return stored === pin;
  } catch {
    return false;
  }
}

export async function disableAppLock(): Promise<void> {
  if (Platform.OS === "web") return;
  await SecureStore.deleteItemAsync(PIN_KEY).catch(() => {});
  await saveAppLockPrefs({ enabled: false, timeoutMinutes: 1 });
}

export async function hasAppLockPin(): Promise<boolean> {
  if (Platform.OS === "web") return false;
  try {
    const stored = await SecureStore.getItemAsync(PIN_KEY);
    return Boolean(stored && stored.length === 4);
  } catch {
    return false;
  }
}
