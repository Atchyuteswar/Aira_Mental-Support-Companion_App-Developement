import React, { useEffect, useState } from "react";
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import {
  ActiveModelInfo,
  AiEngineMode,
  BackendHealth,
  CompanionPersona,
} from "../api";
import { AuthUser } from "../authStorage";
import { AppTheme, serifFont, ThemeMode } from "../theme";
import { ModelStatus } from "./HomeScreen";

const THEME_MODES: { id: ThemeMode; label: string }[] = [
  { id: "system", label: "System" },
  { id: "light", label: "Light" },
  { id: "dark", label: "Dark" },
];

const ENGINE_MODES: { id: AiEngineMode; label: string }[] = [
  { id: "local", label: "On-Device" },
  { id: "server", label: "Home Server" },
];

const PERSONAS: { id: CompanionPersona; label: string }[] = [
  { id: "warm", label: "Warm" },
  { id: "direct", label: "Direct" },
  { id: "coach", label: "Coach" },
];

export function SettingsScreen({
  theme,
  horizontalPad,
  maxWidth,
  themeMode,
  onChangeThemeMode,
  engineMode,
  onChangeEngineMode,
  persona,
  onChangePersona,
  authUser,
  onOpenAuth,
  onSignOut,
  modelStatus,
  downloadProgress,
  installedModelVersion,
  availableModelUpdate,
  onDownloadModel,
  localModelReady,
  modelSizeMB,
  userId,
  messageCount,
  moodCount,
  backendUrl,
  backendHealth,
  syncing,
  onSaveBackendUrl,
  onTestBackend,
  onSyncNow,
  onClearChat,
  onClearMoods,
}: {
  theme: AppTheme;
  horizontalPad: number;
  maxWidth: number | `${number}%`;
  themeMode: ThemeMode;
  onChangeThemeMode: (mode: ThemeMode) => void;
  engineMode: AiEngineMode;
  onChangeEngineMode: (mode: AiEngineMode) => void;
  persona: CompanionPersona;
  onChangePersona: (persona: CompanionPersona) => void;
  authUser: AuthUser | null;
  onOpenAuth: () => void;
  onSignOut: () => void;
  modelStatus: ModelStatus;
  downloadProgress: number;
  installedModelVersion: string;
  availableModelUpdate: ActiveModelInfo | null;
  onDownloadModel: () => void;
  localModelReady: boolean;
  modelSizeMB: number | null;
  userId: string | null;
  messageCount: number;
  moodCount: number;
  backendUrl: string;
  backendHealth: BackendHealth;
  syncing: boolean;
  onSaveBackendUrl: (url: string) => void;
  onTestBackend: (url: string) => void;
  onSyncNow: () => void;
  onClearChat: () => void;
  onClearMoods: () => void;
}) {
  const [urlDraft, setUrlDraft] = useState(backendUrl);

  useEffect(() => {
    setUrlDraft(backendUrl);
  }, [backendUrl]);

  const confirmClearChat = () => {
    Alert.alert(
      "Clear Chat History",
      "This removes your local and synced conversation messages.",
      [
        { text: "Cancel", style: "cancel" },
        { text: "Clear", style: "destructive", onPress: onClearChat },
      ],
    );
  };

  const confirmClearMoods = () => {
    Alert.alert(
      "Clear Mood History",
      "This removes all saved mood check-ins.",
      [
        { text: "Cancel", style: "cancel" },
        { text: "Clear", style: "destructive", onPress: onClearMoods },
      ],
    );
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: theme.bg }}
      contentContainerStyle={{
        paddingHorizontal: horizontalPad,
        paddingTop: 22,
        paddingBottom: 32,
        alignItems: "center",
      }}
      showsVerticalScrollIndicator={false}
    >
      <View style={{ width: "100%", maxWidth, gap: 24 }}>
        <View style={{ gap: 4 }}>
          <Text
            style={[
              styles.pageTitle,
              { color: theme.text, fontFamily: serifFont },
            ]}
          >
            Settings
          </Text>
          <Text style={[styles.pageSub, { color: theme.muted }]}>
            Theme, AI engine, and local server sync.
          </Text>
        </View>

        {/* Account */}
        <View style={styles.section}>
          <Text style={[styles.sectionLabel, { color: theme.muted }]}>ACCOUNT</Text>
          <View
            style={[
              styles.groupBox,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
          >
            {authUser ? (
              <View style={styles.listRow}>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: theme.text, fontWeight: "700", fontSize: 15 }}>
                    {authUser.display_name}
                  </Text>
                  <Text style={{ color: theme.muted, fontSize: 12.5 }}>
                    {authUser.email}
                  </Text>
                </View>
                <TouchableOpacity activeOpacity={0.75} onPress={onSignOut}>
                  <Text style={{ color: theme.danger, fontWeight: "700", fontSize: 13.5 }}>
                    Sign Out
                  </Text>
                </TouchableOpacity>
              </View>
            ) : (
              <TouchableOpacity
                activeOpacity={0.75}
                onPress={onOpenAuth}
                style={styles.listRow}
              >
                <View style={{ flex: 1 }}>
                  <Text style={{ color: theme.text, fontWeight: "600", fontSize: 14.5 }}>
                    Sign In or Create Account
                  </Text>
                  <Text style={{ color: theme.muted, fontSize: 12.5 }}>
                    Sync your threads, journal, and memories across devices
                  </Text>
                </View>
                <Text style={{ color: theme.accent, fontWeight: "700", fontSize: 13.5 }}>
                  Sign In
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Appearance */}
        <View style={styles.section}>
          <Text style={[styles.sectionLabel, { color: theme.muted }]}>
            APPEARANCE
          </Text>
          <View
            style={[
              styles.segmentedControl,
              { backgroundColor: theme.surfaceAlt, borderColor: theme.border },
            ]}
          >
            {THEME_MODES.map((m) => {
              const active = themeMode === m.id;
              return (
                <TouchableOpacity
                  key={m.id}
                  activeOpacity={0.75}
                  onPress={() => onChangeThemeMode(m.id)}
                  style={[
                    styles.segmentBtn,
                    active && {
                      backgroundColor: theme.surface,
                      borderColor: theme.border,
                      borderWidth: 1,
                    },
                  ]}
                >
                  <Text
                    style={{
                      fontSize: 13.5,
                      fontWeight: active ? "700" : "500",
                      color: active ? theme.text : theme.muted,
                    }}
                  >
                    {m.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* AI Engine & Tone */}
        <View style={styles.section}>
          <Text style={[styles.sectionLabel, { color: theme.muted }]}>
            COMPANION AI
          </Text>
          <View
            style={[
              styles.segmentedControl,
              { backgroundColor: theme.surfaceAlt, borderColor: theme.border },
            ]}
          >
            {ENGINE_MODES.map((e) => {
              const active = engineMode === e.id;
              const disabled = e.id === "local" && !localModelReady;
              return (
                <TouchableOpacity
                  key={e.id}
                  activeOpacity={0.75}
                  disabled={disabled}
                  onPress={() => onChangeEngineMode(e.id)}
                  style={[
                    styles.segmentBtn,
                    active && {
                      backgroundColor: theme.surface,
                      borderColor: theme.border,
                      borderWidth: 1,
                    },
                    disabled && { opacity: 0.45 },
                  ]}
                >
                  <Text
                    style={{
                      fontSize: 13.5,
                      fontWeight: active ? "700" : "500",
                      color: active ? theme.text : theme.muted,
                    }}
                  >
                    {e.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <View
            style={[
              styles.segmentedControl,
              { backgroundColor: theme.surfaceAlt, borderColor: theme.border },
            ]}
          >
            {PERSONAS.map((p) => {
              const active = persona === p.id;
              return (
                <TouchableOpacity
                  key={p.id}
                  activeOpacity={0.75}
                  onPress={() => onChangePersona(p.id)}
                  style={[
                    styles.segmentBtn,
                    active && {
                      backgroundColor: theme.surface,
                      borderColor: theme.border,
                      borderWidth: 1,
                    },
                  ]}
                >
                  <Text
                    style={{
                      fontSize: 13.5,
                      fontWeight: active ? "700" : "500",
                      color: active ? theme.text : theme.muted,
                    }}
                  >
                    {p.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Home Server & Sync */}
        <View style={styles.section}>
          <View style={styles.sectionHeaderRow}>
            <Text style={[styles.sectionLabel, { color: theme.muted }]}>
              HOME SERVER & SYNC
            </Text>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <View
                style={[
                  styles.dot,
                  {
                    backgroundColor: backendHealth.online
                      ? theme.success
                      : theme.muted,
                  },
                ]}
              />
              <Text
                style={{
                  color: backendHealth.online ? theme.success : theme.muted,
                  fontWeight: "600",
                  fontSize: 12,
                }}
              >
                {backendHealth.online
                  ? `Connected (${backendHealth.model ?? "ready"})`
                  : "Offline"}
              </Text>
            </View>
          </View>

          <View
            style={[
              styles.groupBox,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
          >
            <View style={styles.groupPadding}>
              <Text style={{ color: theme.muted, fontSize: 12.5, marginBottom: 8 }}>
                FastAPI server address on your LAN or Tailscale
              </Text>
              <TextInput
                style={[
                  styles.urlInput,
                  {
                    backgroundColor: theme.bg,
                    color: theme.text,
                    borderColor: theme.border,
                  },
                ]}
                value={urlDraft}
                onChangeText={setUrlDraft}
                placeholder="http://192.168.0.6:8000"
                placeholderTextColor={theme.muted}
                autoCapitalize="none"
                autoCorrect={false}
              />
              <View style={{ flexDirection: "row", gap: 8, marginTop: 10 }}>
                <TouchableOpacity
                  activeOpacity={0.78}
                  onPress={() => {
                    onSaveBackendUrl(urlDraft);
                    onTestBackend(urlDraft);
                  }}
                  style={[
                    styles.smallBtn,
                    {
                      flex: 1,
                      backgroundColor: theme.bg,
                      borderColor: theme.border,
                      borderWidth: 1,
                    },
                  ]}
                >
                  <Text style={{ color: theme.text, fontWeight: "600", fontSize: 13.5 }}>
                    Save & Test
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={onSyncNow}
                  disabled={syncing}
                  style={[
                    styles.smallBtn,
                    {
                      flex: 1,
                      backgroundColor: theme.accent,
                      opacity: syncing ? 0.6 : 1,
                    },
                  ]}
                >
                  <Text style={{ color: "#FFFFFF", fontWeight: "700", fontSize: 13.5 }}>
                    {syncing ? "Syncing..." : "Sync Now"}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </View>

        {/* On-Device Model Specs */}
        <View style={styles.section}>
          <Text style={[styles.sectionLabel, { color: theme.muted }]}>
            ON-DEVICE MODEL
          </Text>
          <View
            style={[
              styles.groupBox,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
          >
            <View style={styles.listRow}>
              <Text style={{ color: theme.muted, fontSize: 14 }}>Runtime</Text>
              <Text style={{ color: theme.text, fontWeight: "600", fontSize: 14 }}>
                llama.rn · {installedModelVersion}
              </Text>
            </View>
            <View
              style={[
                styles.listRow,
                { borderTopWidth: 1, borderTopColor: theme.border },
              ]}
            >
              <Text style={{ color: theme.muted, fontSize: 14 }}>Status</Text>
              <Text
                style={{
                  color:
                    modelStatus === "ready"
                      ? theme.success
                      : modelStatus === "verifying" ||
                          modelStatus === "loading" ||
                          modelStatus === "downloading"
                        ? theme.warm
                        : theme.muted,
                  fontWeight: "600",
                  fontSize: 14,
                }}
              >
                {modelStatus === "verifying"
                  ? "Verifying..."
                  : modelStatus === "loading"
                    ? "Loading..."
                    : modelStatus === "downloading"
                      ? `Downloading (${downloadProgress}%)`
                      : modelStatus === "ready"
                        ? "Ready"
                        : modelStatus === "error"
                          ? "Download Failed"
                          : "Not Downloaded"}
              </Text>
            </View>
            {modelStatus === "downloading" && (
              <View
                style={[
                  styles.groupPadding,
                  { borderTopWidth: 1, borderTopColor: theme.border },
                ]}
              >
                <View style={{ height: 7, borderRadius: 99, backgroundColor: theme.bg, overflow: "hidden" }}>
                  <View
                    style={{
                      height: "100%",
                      width: `${downloadProgress}%`,
                      backgroundColor: theme.accent,
                      borderRadius: 99,
                    }}
                  />
                </View>
              </View>
            )}
            {(modelStatus === "not_downloaded" ||
              modelStatus === "error" ||
              (modelStatus === "ready" && availableModelUpdate)) && (
              <TouchableOpacity
                activeOpacity={0.78}
                onPress={onDownloadModel}
                style={[
                  styles.listRow,
                  { borderTopWidth: 1, borderTopColor: theme.border },
                ]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={{ color: theme.accent, fontWeight: "700", fontSize: 14 }}>
                    {availableModelUpdate && modelStatus === "ready"
                      ? `Update to Model ${availableModelUpdate.version} (~${availableModelUpdate.size_mb} MB)`
                      : "Download On-Device Model (~1.9 GB)"}
                  </Text>
                  <Text style={{ color: theme.muted, fontSize: 12 }}>
                    {availableModelUpdate?.release_notes ||
                      "No Hugging Face token required — streamed via your server"}
                  </Text>
                </View>
                <Text style={{ color: theme.accent, fontWeight: "700", fontSize: 14 }}>
                  ↓
                </Text>
              </TouchableOpacity>
            )}
            {modelSizeMB !== null && (
              <View
                style={[
                  styles.listRow,
                  { borderTopWidth: 1, borderTopColor: theme.border },
                ]}
              >
                <Text style={{ color: theme.muted, fontSize: 14 }}>Size</Text>
                <Text
                  style={{
                    color: theme.text,
                    fontWeight: "600",
                    fontSize: 14,
                    fontVariant: ["tabular-nums"],
                  }}
                >
                  {modelSizeMB} MB
                </Text>
              </View>
            )}
            <View
              style={[
                styles.listRow,
                { borderTopWidth: 1, borderTopColor: theme.border },
              ]}
            >
              <Text style={{ color: theme.muted, fontSize: 14 }}>Device ID</Text>
              <Text
                style={{
                  color: theme.text,
                  fontWeight: "500",
                  fontSize: 12.5,
                  fontVariant: ["tabular-nums"],
                }}
              >
                {userId ? `${userId.slice(0, 8)}…${userId.slice(-4)}` : "—"}
              </Text>
            </View>
          </View>
        </View>

        {/* Privacy & Data */}
        <View style={styles.section}>
          <Text style={[styles.sectionLabel, { color: theme.muted }]}>
            DATA & PRIVACY
          </Text>
          <View
            style={[
              styles.groupBox,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
          >
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={confirmClearChat}
              style={styles.listRow}
            >
              <View>
                <Text style={{ color: theme.text, fontWeight: "600", fontSize: 14.5 }}>
                  Clear Chat History
                </Text>
                <Text
                  style={{
                    color: theme.muted,
                    fontSize: 12.5,
                    fontVariant: ["tabular-nums"],
                  }}
                >
                  {messageCount} active message{messageCount === 1 ? "" : "s"}
                </Text>
              </View>
              <Text style={{ color: theme.danger, fontWeight: "700", fontSize: 13.5 }}>
                Clear
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.75}
              onPress={confirmClearMoods}
              style={[
                styles.listRow,
                { borderTopWidth: 1, borderTopColor: theme.border },
              ]}
            >
              <View>
                <Text style={{ color: theme.text, fontWeight: "600", fontSize: 14.5 }}>
                  Clear Mood Check-ins
                </Text>
                <Text
                  style={{
                    color: theme.muted,
                    fontSize: 12.5,
                    fontVariant: ["tabular-nums"],
                  }}
                >
                  {moodCount} check-in{moodCount === 1 ? "" : "s"}
                </Text>
              </View>
              <Text style={{ color: theme.danger, fontWeight: "700", fontSize: 13.5 }}>
                Clear
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  pageTitle: { fontSize: 30, fontWeight: "700", letterSpacing: -0.5 },
  pageSub: { fontSize: 14, lineHeight: 20 },
  section: { gap: 8 },
  sectionHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1,
    paddingHorizontal: 2,
  },
  segmentedControl: {
    flexDirection: "row",
    padding: 4,
    borderRadius: 14,
    borderWidth: 1,
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 10,
    borderRadius: 10,
  },
  groupBox: {
    borderRadius: 16,
    borderWidth: 1,
    overflow: "hidden",
  },
  groupPadding: {
    padding: 15,
  },
  urlInput: {
    paddingHorizontal: 13,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    fontSize: 13.5,
  },
  smallBtn: {
    paddingVertical: 11,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 42,
  },
  listRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 13,
    minHeight: 48,
  },
  dot: { width: 7, height: 7, borderRadius: 4 },
});
