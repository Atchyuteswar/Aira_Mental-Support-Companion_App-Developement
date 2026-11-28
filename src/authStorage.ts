import * as FileSystem from "expo-file-system/legacy";
import { Platform } from "react-native";

const AUTH_KEY = "companion_auth_session";
const FALLBACK_PATH = `${FileSystem.documentDirectory}auth_session.json`;

export type AuthUser = {
  id: string;
  email: string;
  display_name: string;
};

export type AuthSession = {
  token: string;
  user: AuthUser;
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

export async function loadAuthSession(): Promise<AuthSession | null> {
  try {
    let raw: string | null = null;

    if (Platform.OS === "web") {
      raw =
        typeof localStorage !== "undefined"
          ? localStorage.getItem(AUTH_KEY)
          : null;
    } else {
      const secureStore = getSecureStore();
      if (secureStore) {
        try {
          raw = await secureStore.getItemAsync(AUTH_KEY);
        } catch {
          raw = null;
        }
      }
      if (!raw) {
        const info = await FileSystem.getInfoAsync(FALLBACK_PATH);
        if (info.exists) {
          raw = await FileSystem.readAsStringAsync(FALLBACK_PATH);
        }
      }
    }

    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed?.token && parsed?.user?.id) {
      return parsed as AuthSession;
    }
    return null;
  } catch {
    return null;
  }
}

export async function saveAuthSession(session: AuthSession): Promise<void> {
  const raw = JSON.stringify(session);
  if (Platform.OS === "web") {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(AUTH_KEY, raw);
    }
    return;
  }

  const secureStore = getSecureStore();
  if (secureStore) {
    try {
      await secureStore.setItemAsync(AUTH_KEY, raw);
      return;
    } catch {
      // Fall through to app-private FileSystem storage
    }
  }
  await FileSystem.writeAsStringAsync(FALLBACK_PATH, raw);
}

export async function clearAuthSession(): Promise<void> {
  if (Platform.OS === "web") {
    if (typeof localStorage !== "undefined") {
      localStorage.removeItem(AUTH_KEY);
    }
    return;
  }

  const secureStore = getSecureStore();
  if (secureStore) {
    try {
      await secureStore.deleteItemAsync(AUTH_KEY);
    } catch {}
  }
  await FileSystem.deleteAsync(FALLBACK_PATH, { idempotent: true }).catch(() => {});
}
