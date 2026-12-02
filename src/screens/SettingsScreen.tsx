import React, { useEffect, useState } from "react";
import {
  Alert,
  BackHandler,
  KeyboardAvoidingView,
  Platform,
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
  UserStorageUsage,
} from "../api";
import { AuthUser } from "../authStorage";
import { UserProfile } from "../profileStorage";
import { REMINDER_SLOTS, ReminderPrefs, ReminderSlot } from "../reminderStorage";
import { AppTheme, ThemeMode } from "../theme";
import { AppTypography, fonts, useTypography } from "../typography";
import { ModelStatus } from "./HomeScreen";

type SettingsSubPage = "account" | "ai" | "model" | "sync" | "data";

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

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

function MenuRow({
  title,
  subtitle,
  statusColor,
  badge,
  badgeColor,
  onPress,
  theme,
  typo,
  bordered,
}: {
  title: string;
  subtitle: string;
  statusColor?: string;
  badge?: string;
  badgeColor?: string;
  onPress: () => void;
  theme: AppTheme;
  typo: AppTypography;
  bordered?: boolean;
}) {
  return (
    <TouchableOpacity
      activeOpacity={0.72}
      onPress={onPress}
      style={[
        styles.menuRow,
        bordered && { borderTopWidth: 1, borderTopColor: theme.border },
      ]}
    >
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 7, flexWrap: "nowrap" }}>
          {statusColor ? (
            <View style={[styles.dot, { backgroundColor: statusColor }]} />
          ) : null}
          <Text
            style={[typo.rowTitle, { color: theme.text, flexShrink: 1 }]}
            numberOfLines={1}
            maxFontSizeMultiplier={1.25}
          >
            {title}
          </Text>
          {badge ? (
            <View
              style={{
                paddingHorizontal: 7,
                paddingVertical: 2,
                borderRadius: 99,
                backgroundColor: `${badgeColor || theme.accent}20`,
                flexShrink: 0,
              }}
            >
              <Text
                style={{
                  fontFamily: fonts.sansMedium,
                  color: badgeColor || theme.accent,
                  fontSize: typo.scale(10.5),
                  fontWeight: "700",
                }}
                maxFontSizeMultiplier={1.2}
              >
                {badge}
              </Text>
            </View>
          ) : null}
        </View>
        <Text
          style={[typo.caption, { color: theme.muted }]}
          numberOfLines={2}
        >
          {subtitle}
        </Text>
      </View>
      <Text style={{ color: theme.muted, fontSize: typo.scale(20), fontWeight: "400", lineHeight: typo.scale(22) }}>
        ›
      </Text>
    </TouchableOpacity>
  );
}

function SubPageHeader({
  title,
  subtitle,
  onBack,
  theme,
  typo,
}: {
  title: string;
  subtitle: string;
  onBack: () => void;
  theme: AppTheme;
  typo: AppTypography;
}) {
  return (
    <View style={{ gap: 10 }}>
      <TouchableOpacity
        activeOpacity={0.7}
        onPress={onBack}
        style={styles.backRow}
        hitSlop={{ top: 10, bottom: 10, left: 10, right: 16 }}
      >
        <Text style={{ fontFamily: fonts.sansMedium, color: theme.accent, fontSize: typo.scale(17), fontWeight: "700" }}>
          ‹
        </Text>
        <Text style={[typo.rowTitle, { color: theme.accent, fontSize: typo.scale(14.5) }]}>
          Settings
        </Text>
      </TouchableOpacity>
      <View style={{ gap: 4 }}>
        <Text
          style={[typo.subPageTitle, { color: theme.text }]}
          maxFontSizeMultiplier={1.25}
        >
          {title}
        </Text>
        <Text style={[typo.bodySmall, { color: theme.muted }]}>
          {subtitle}
        </Text>
      </View>
    </View>
  );
}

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
  userProfile,
  needsProfileSetup,
  onEditProfile,
  onOpenAuth,
  onSignOut,
  onUpdateDisplayName,
  onChangePassword,
  onExportData,
  onExportEncryptedBackup,
  onRestoreData,
  onDeleteAccount,
  modelStatus,
  downloadProgress,
  installedModelVersion,
  availableModelUpdate,
  onDownloadModel,
  onOpenModelPicker,
  onPauseDownload,
  localModelReady,
  modelSizeMB,
  userId,
  messageCount,
  moodCount,
  memoryCount = 0,
  storageUsage,
  storageIsEstimate = false,
  backendHealth,
  syncing,
  pendingSyncCount = 0,
  onSyncNow,
  onClearChat,
  onClearMoods,
  onClearMemories,
  appLockEnabled = false,
  onOpenPinSetup,
  onDisableAppLock,
  reminderPrefs,
  onChangeReminderPrefs,
  onSendTestNotification,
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
  userProfile: UserProfile | null;
  needsProfileSetup?: boolean;
  onEditProfile: () => void;
  onOpenAuth: () => void;
  onSignOut: () => void;
  onUpdateDisplayName?: (nextName: string) => Promise<void>;
  onChangePassword?: (currentPassword: string, newPassword: string) => Promise<void>;
  onExportData?: () => Promise<void>;
  onExportEncryptedBackup?: (passphrase: string) => Promise<void>;
  onRestoreData?: (jsonText: string, passphrase?: string) => Promise<void>;
  onDeleteAccount?: () => Promise<void>;
  modelStatus: ModelStatus;
  downloadProgress: number;
  installedModelVersion: string;
  availableModelUpdate: ActiveModelInfo | null;
  onDownloadModel: () => void;
  onOpenModelPicker?: () => void;
  onPauseDownload?: () => void;
  localModelReady: boolean;
  modelSizeMB: number | null;
  userId: string | null;
  messageCount: number;
  moodCount: number;
  memoryCount?: number;
  storageUsage?: UserStorageUsage | null;
  storageIsEstimate?: boolean;
  backendHealth: BackendHealth;
  syncing: boolean;
  pendingSyncCount?: number;
  onSyncNow: () => void;
  onClearChat: () => void;
  onClearMoods: () => void;
  onClearMemories?: () => void;
  appLockEnabled?: boolean;
  onOpenPinSetup?: () => void;
  onDisableAppLock?: () => void;
  reminderPrefs?: ReminderPrefs;
  onChangeReminderPrefs?: (next: ReminderPrefs) => void;
  onSendTestNotification?: () => Promise<void>;
}) {
  const typo = useTypography();
  const [subPage, setSubPage] = useState<SettingsSubPage | null>(null);
  const [nameDraft, setNameDraft] = useState(authUser?.display_name ?? "");
  const [savingName, setSavingName] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [showRestoreBox, setShowRestoreBox] = useState(false);
  const [restoreJson, setRestoreJson] = useState("");
  const [restoringJson, setRestoringJson] = useState(false);
  const [showEncryptedBox, setShowEncryptedBox] = useState(false);
  const [backupPassphrase, setBackupPassphrase] = useState("");
  const [restorePassphrase, setRestorePassphrase] = useState("");
  const [exportingEncrypted, setExportingEncrypted] = useState(false);

  useEffect(() => {
    setNameDraft(authUser?.display_name ?? "");
  }, [authUser?.display_name]);

  useEffect(() => {
    if (!subPage) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      setSubPage(null);
      return true;
    });
    return () => sub.remove();
  }, [subPage]);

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

  const confirmClearMemories = () => {
    if (!onClearMemories) return;
    Alert.alert(
      "Clear Saved Memories",
      "This removes all saved facts and past conversation summaries from Aira's memory.",
      [
        { text: "Cancel", style: "cancel" },
        { text: "Clear", style: "destructive", onPress: onClearMemories },
      ],
    );
  };

  const handleSaveDisplayName = async () => {
    if (!onUpdateDisplayName || !nameDraft.trim() || savingName) return;
    setSavingName(true);
    try {
      await onUpdateDisplayName(nameDraft.trim());
      Alert.alert("Updated", "Your display name has been saved.");
    } catch (err) {
      Alert.alert(
        "Update Failed",
        err instanceof Error ? err.message : "Could not update display name.",
      );
    } finally {
      setSavingName(false);
    }
  };

  const handleSavePassword = async () => {
    if (!onChangePassword || savingPassword) return;
    if (!currentPassword || newPassword.length < 6) {
      Alert.alert(
        "Check Password",
        "Enter your current password and a new password of at least 6 characters.",
      );
      return;
    }
    setSavingPassword(true);
    try {
      await onChangePassword(currentPassword, newPassword);
      setCurrentPassword("");
      setNewPassword("");
      Alert.alert("Password Updated", "Your account password has been changed.");
    } catch (err) {
      Alert.alert(
        "Password Change Failed",
        err instanceof Error ? err.message : "Could not change password.",
      );
    } finally {
      setSavingPassword(false);
    }
  };

  const confirmDeleteAccount = () => {
    if (!onDeleteAccount || deletingAccount) return;
    Alert.alert(
      "Delete Account Permanently?",
      "This permanently deletes your account, messages, journal entries, mood history, memories, and profile from both this device and the cloud. This cannot be undone.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete Everything",
          style: "destructive",
          onPress: async () => {
            setDeletingAccount(true);
            try {
              await onDeleteAccount();
              setSubPage(null);
            } catch (err) {
              Alert.alert(
                "Deletion Failed",
                err instanceof Error ? err.message : "Could not delete account.",
              );
            } finally {
              setDeletingAccount(false);
            }
          },
        },
      ],
    );
  };

  const avatarInitial = (
    userProfile?.preferredName ||
    authUser?.display_name ||
    "A"
  )
    .trim()
    .charAt(0)
    .toUpperCase();

  const themeLabel = THEME_MODES.find((t) => t.id === themeMode)?.label ?? "System";
  const engineLabel = ENGINE_MODES.find((e) => e.id === engineMode)?.label ?? "On-Device";
  const personaLabel = PERSONAS.find((p) => p.id === persona)?.label ?? "Warm";

  const modelStatusText =
    modelStatus === "verifying"
      ? "Verifying..."
      : modelStatus === "loading"
        ? "Loading..."
        : modelStatus === "downloading"
          ? `Downloading (${downloadProgress}%)`
          : modelStatus === "ready"
            ? "Ready"
            : modelStatus === "error"
              ? "Download Failed"
              : "Not Downloaded";

  const modelStatusColor =
    modelStatus === "ready"
      ? theme.success
      : modelStatus === "verifying" ||
          modelStatus === "loading" ||
          modelStatus === "downloading"
        ? theme.warm
        : theme.muted;

  const storageSubtitle = storageUsage
    ? `${formatBytes(storageUsage.used_bytes)} / ${formatBytes(storageUsage.limit_bytes)} used · ${messageCount} msgs`
    : `${messageCount} active msgs · ${moodCount} mood check-ins`;

  // --- Sub-Page 1: Account & Profile ---
  if (subPage === "account") {
    return (
      <KeyboardAvoidingView
        style={{ flex: 1, backgroundColor: theme.bg }}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <ScrollView
          style={{ flex: 1, backgroundColor: theme.bg }}
          contentContainerStyle={{
            paddingHorizontal: horizontalPad,
            paddingTop: 18,
            paddingBottom: 36,
            alignItems: "center",
          }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
        <View style={{ width: "100%", maxWidth, gap: 22 }}>
          <SubPageHeader
            title="Account & Profile"
            subtitle="Your account credentials and what Aira remembers about you."
            onBack={() => setSubPage(null)}
            theme={theme}
            typo={typo}
          />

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
                <>
                  <View style={styles.listRow}>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text
                        style={{ color: theme.text, fontWeight: "700", fontSize: 15 }}
                        numberOfLines={1}
                      >
                        {authUser.display_name}
                      </Text>
                      <Text
                        style={{ color: theme.muted, fontSize: 12.5 }}
                        numberOfLines={1}
                        ellipsizeMode="middle"
                      >
                        {authUser.email}
                      </Text>
                    </View>
                    <TouchableOpacity activeOpacity={0.75} onPress={onSignOut}>
                      <Text style={{ color: theme.danger, fontWeight: "700", fontSize: 13.5 }}>
                        Sign Out
                      </Text>
                    </TouchableOpacity>
                  </View>
                  {onUpdateDisplayName && (
                    <View
                      style={[
                        styles.groupPadding,
                        { borderTopWidth: 1, borderTopColor: theme.border, gap: 8 },
                      ]}
                    >
                      <Text style={{ color: theme.muted, fontSize: 12, fontWeight: "600" }}>
                        Display Name
                      </Text>
                      <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
                        <TextInput
                          style={[
                            styles.fieldInput,
                            {
                              flex: 1,
                              backgroundColor: theme.bg,
                              color: theme.text,
                              borderColor: theme.border,
                            },
                          ]}
                          value={nameDraft}
                          onChangeText={setNameDraft}
                          placeholder="Your display name"
                          placeholderTextColor={theme.muted}
                        />
                        <TouchableOpacity
                          activeOpacity={0.8}
                          disabled={
                            savingName ||
                            !nameDraft.trim() ||
                            nameDraft.trim() === authUser.display_name
                          }
                          onPress={handleSaveDisplayName}
                          style={[
                            styles.inlineSaveBtn,
                            {
                              backgroundColor:
                                nameDraft.trim() &&
                                nameDraft.trim() !== authUser.display_name
                                  ? theme.accent
                                  : theme.surfaceAlt,
                            },
                          ]}
                        >
                          <Text
                            style={{
                              color:
                                nameDraft.trim() &&
                                nameDraft.trim() !== authUser.display_name
                                  ? "#FFFFFF"
                                  : theme.muted,
                              fontWeight: "700",
                              fontSize: 13,
                            }}
                          >
                            {savingName ? "Saving…" : "Save"}
                          </Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  )}
                </>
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

          {/* Your Profile & Personal Memory */}
          <View style={styles.section}>
            <View style={styles.sectionHeaderRow}>
              <Text style={[styles.sectionLabel, { color: theme.muted }]}>
                YOUR PROFILE &amp; MEMORY
              </Text>
              {needsProfileSetup && (
                <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
                  <View style={[styles.dot, { backgroundColor: theme.warm }]} />
                  <Text style={{ color: theme.warm, fontSize: 11.5, fontWeight: "700" }}>
                    Incomplete
                  </Text>
                </View>
              )}
            </View>
            <View
              style={[
                styles.groupBox,
                {
                  backgroundColor: theme.surface,
                  borderColor: needsProfileSetup ? `${theme.warm}70` : theme.border,
                },
              ]}
            >
              <TouchableOpacity
                activeOpacity={0.75}
                onPress={onEditProfile}
                style={styles.listRow}
              >
                <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                  <Text style={{ color: theme.text, fontWeight: "600", fontSize: 14.5 }}>
                    {userProfile?.preferredName
                      ? `${userProfile.preferredName} · Personalization`
                      : "Tell Aira About You"}
                  </Text>
                  <Text style={{ color: theme.muted, fontSize: 12.5 }} numberOfLines={2}>
                    {needsProfileSetup
                      ? "Finish setup so Aira remembers your name, focus & boundaries"
                      : userProfile?.focusAreas.length
                        ? `${userProfile.focusAreas.length} focus area${userProfile.focusAreas.length === 1 ? "" : "s"} · ${userProfile.supportStyle} tone`
                        : "Profile saved · tap to update anytime"}
                  </Text>
                </View>
                <Text
                  style={{
                    color: needsProfileSetup ? theme.warm : theme.accent,
                    fontWeight: "700",
                    fontSize: 13.5,
                  }}
                >
                  {needsProfileSetup ? "Set Up" : "Edit"}
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Security: Change Password (signed-in accounts) */}
          {authUser && onChangePassword && (
            <View style={styles.section}>
              <Text style={[styles.sectionLabel, { color: theme.muted }]}>
                SECURITY
              </Text>
              <View
                style={[
                  styles.groupBox,
                  { backgroundColor: theme.surface, borderColor: theme.border },
                ]}
              >
                <View style={[styles.groupPadding, { gap: 10 }]}>
                  <Text style={{ color: theme.text, fontWeight: "600", fontSize: 14.5 }}>
                    Change Password
                  </Text>
                  <TextInput
                    style={[
                      styles.fieldInput,
                      {
                        backgroundColor: theme.bg,
                        color: theme.text,
                        borderColor: theme.border,
                      },
                    ]}
                    placeholder="Current password"
                    placeholderTextColor={theme.muted}
                    secureTextEntry
                    value={currentPassword}
                    onChangeText={setCurrentPassword}
                  />
                  <TextInput
                    style={[
                      styles.fieldInput,
                      {
                        backgroundColor: theme.bg,
                        color: theme.text,
                        borderColor: theme.border,
                      },
                    ]}
                    placeholder="New password (min 6 characters)"
                    placeholderTextColor={theme.muted}
                    secureTextEntry
                    value={newPassword}
                    onChangeText={setNewPassword}
                  />
                  <TouchableOpacity
                    activeOpacity={0.8}
                    disabled={savingPassword || !currentPassword || newPassword.length < 6}
                    onPress={handleSavePassword}
                    style={[
                      styles.smallBtn,
                      {
                        backgroundColor:
                          currentPassword && newPassword.length >= 6
                            ? theme.accent
                            : theme.surfaceAlt,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        color:
                          currentPassword && newPassword.length >= 6
                            ? "#FFFFFF"
                            : theme.muted,
                        fontWeight: "700",
                        fontSize: 13.5,
                      }}
                    >
                      {savingPassword ? "Updating…" : "Update Password"}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          )}

          {/* Data Ownership & Danger Zone */}
          <View style={styles.section}>
            <Text style={[styles.sectionLabel, { color: theme.muted }]}>
              ACCOUNT CONTROL
            </Text>
            <View
              style={[
                styles.groupBox,
                { backgroundColor: theme.surface, borderColor: theme.border },
              ]}
            >
              {onExportEncryptedBackup && (
                <View style={{ borderTopWidth: 1, borderTopColor: theme.border }}>
                  <TouchableOpacity
                    activeOpacity={0.75}
                    onPress={() => setShowEncryptedBox((v) => !v)}
                    style={styles.listRow}
                  >
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={{ color: theme.text, fontWeight: "600", fontSize: 14.5 }}>
                        Encrypted Cloud Backup (Drive / iCloud)
                      </Text>
                      <Text style={{ color: theme.muted, fontSize: 12.5 }}>
                        Passphrase-encrypted file to save to your own cloud drive
                      </Text>
                    </View>
                    <Text style={{ color: theme.accent, fontWeight: "700", fontSize: 13.5 }}>
                      {showEncryptedBox ? "Close" : "Encrypt"}
                    </Text>
                  </TouchableOpacity>
                  {showEncryptedBox && (
                    <View style={[styles.groupPadding, { paddingTop: 0, gap: 10 }]}>
                      <TextInput
                        style={[
                          styles.fieldInput,
                          {
                            backgroundColor: theme.bg,
                            color: theme.text,
                            borderColor: theme.border,
                          },
                        ]}
                        placeholder="Choose a backup passphrase (6+ chars)..."
                        placeholderTextColor={theme.muted}
                        secureTextEntry
                        value={backupPassphrase}
                        onChangeText={setBackupPassphrase}
                      />
                      <TouchableOpacity
                        activeOpacity={0.8}
                        disabled={exportingEncrypted || backupPassphrase.trim().length < 6}
                        onPress={async () => {
                          setExportingEncrypted(true);
                          try {
                            await onExportEncryptedBackup(backupPassphrase);
                            setBackupPassphrase("");
                            setShowEncryptedBox(false);
                          } catch (err) {
                            Alert.alert(
                              "Backup Failed",
                              err instanceof Error ? err.message : "Could not create encrypted backup.",
                            );
                          } finally {
                            setExportingEncrypted(false);
                          }
                        }}
                        style={[
                          styles.smallBtn,
                          {
                            backgroundColor:
                              backupPassphrase.trim().length >= 6
                                ? theme.accent
                                : theme.surfaceAlt,
                          },
                        ]}
                      >
                        <Text
                          style={{
                            color:
                              backupPassphrase.trim().length >= 6 ? "#FFFFFF" : theme.muted,
                            fontWeight: "700",
                            fontSize: 13.5,
                          }}
                        >
                          {exportingEncrypted
                            ? "Encrypting..."
                            : "Encrypt & Save to Drive / iCloud"}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  )}
                </View>
              )}

              {onExportData && (
                <TouchableOpacity
                  activeOpacity={0.75}
                  onPress={onExportData}
                  style={styles.listRow}
                >
                  <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
                    <Text style={{ color: theme.text, fontWeight: "600", fontSize: 14.5 }}>
                      Export My Data
                    </Text>
                    <Text style={{ color: theme.muted, fontSize: 12.5 }}>
                      Share or save a JSON copy of your chats, journal &amp; memories
                    </Text>
                  </View>
                  <Text style={{ color: theme.accent, fontWeight: "700", fontSize: 13.5 }}>
                    Export
                  </Text>
                </TouchableOpacity>
              )}

              {onDeleteAccount && (
                <TouchableOpacity
                  activeOpacity={0.75}
                  disabled={deletingAccount}
                  onPress={confirmDeleteAccount}
                  style={[
                    styles.listRow,
                    onExportData && { borderTopWidth: 1, borderTopColor: theme.border },
                  ]}
                >
                  <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
                    <Text style={{ color: theme.danger, fontWeight: "700", fontSize: 14.5 }}>
                      {authUser ? "Delete Account Permanently" : "Reset All Local Data"}
                    </Text>
                    <Text style={{ color: theme.muted, fontSize: 12.5 }}>
                      {authUser
                        ? "Permanently wipe your account and all encrypted data"
                        : "Remove all chats, journal entries, moods & memories"}
                    </Text>
                  </View>
                  <Text style={{ color: theme.danger, fontWeight: "700", fontSize: 13.5 }}>
                    {deletingAccount ? "Deleting…" : "Delete"}
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        </View>
        </ScrollView>
      </KeyboardAvoidingView>
    );
  }

  // --- Sub-Page 2: Appearance & AI ---
  if (subPage === "ai") {
    return (
      <ScrollView
        style={{ flex: 1, backgroundColor: theme.bg }}
        contentContainerStyle={{
          paddingHorizontal: horizontalPad,
          paddingTop: 18,
          paddingBottom: 36,
          alignItems: "center",
        }}
        showsVerticalScrollIndicator={false}
      >
        <View style={{ width: "100%", maxWidth, gap: 24 }}>
          <SubPageHeader
            title="Appearance & AI"
            subtitle="Customize theme, inference engine, and Aira's conversational tone."
            onBack={() => setSubPage(null)}
            theme={theme}
            typo={typo}
          />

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

          {/* AI Engine */}
          <View style={styles.section}>
            <Text style={[styles.sectionLabel, { color: theme.muted }]}>
              AI ENGINE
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
            {!localModelReady && (
              <Text style={{ color: theme.muted, fontSize: 12, paddingHorizontal: 4 }}>
                Download an on-device model to enable offline On-Device inference.
              </Text>
            )}
          </View>

          {/* Companion Tone */}
          <View style={styles.section}>
            <Text style={[styles.sectionLabel, { color: theme.muted }]}>
              COMPANION TONE
            </Text>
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

          {/* Daily Check-in Reminder */}
          {reminderPrefs && onChangeReminderPrefs && (
            <View style={styles.section}>
              <Text style={[typo.sectionLabel, { color: theme.muted, paddingHorizontal: 2 }]}>
                DAILY CHECK-IN REMINDER
              </Text>
              <View
                style={[
                  styles.groupBox,
                  { backgroundColor: theme.surface, borderColor: theme.border },
                ]}
              >
                <TouchableOpacity
                  activeOpacity={0.75}
                  onPress={() =>
                    onChangeReminderPrefs({
                      ...reminderPrefs,
                      enabled: !reminderPrefs.enabled,
                      dismissedDate: undefined,
                    })
                  }
                  style={styles.listRow}
                >
                  <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                    <Text style={[typo.rowTitle, { color: theme.text }]}>
                      Gentle Daily Prompt
                    </Text>
                    <Text style={[typo.caption, { color: theme.muted }]}>
                      Sends a quiet OS notification &amp; Today banner if you haven&apos;t checked in yet
                    </Text>
                  </View>
                  <Text
                    style={{
                      color: reminderPrefs.enabled ? theme.accent : theme.muted,
                      fontWeight: "700",
                      fontSize: 13.5,
                    }}
                  >
                    {reminderPrefs.enabled ? "On" : "Off"}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  activeOpacity={0.75}
                  onPress={() =>
                    onChangeReminderPrefs({
                      ...reminderPrefs,
                      smartNudgesEnabled: reminderPrefs.smartNudgesEnabled === false,
                    })
                  }
                  style={[
                    styles.listRow,
                    { borderTopWidth: 1, borderTopColor: theme.border },
                  ]}
                >
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={[typo.rowTitle, { color: theme.text }]}>
                      Pattern-Aware Smart Nudges
                    </Text>
                    <Text style={[typo.caption, { color: theme.muted }]}>
                      Subtle, guilt-free check-ins before flagged events or after rough stretches
                    </Text>
                  </View>
                  <Text
                    style={{
                      color:
                        reminderPrefs.smartNudgesEnabled !== false
                          ? theme.accent
                          : theme.muted,
                      fontWeight: "700",
                      fontSize: 13.5,
                    }}
                  >
                    {reminderPrefs.smartNudgesEnabled !== false ? "On" : "Off"}
                  </Text>
                </TouchableOpacity>

                {reminderPrefs.enabled && (
                  <View
                    style={[
                      styles.groupPadding,
                      { borderTopWidth: 1, borderTopColor: theme.border, gap: 8 },
                    ]}
                  >
                    <Text style={[typo.caption, { color: theme.muted }]}>
                      Preferred check-in time
                    </Text>
                    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                      {REMINDER_SLOTS.map((s) => {
                        const active = reminderPrefs.slot === s.id;
                        return (
                          <TouchableOpacity
                            key={s.id}
                            activeOpacity={0.75}
                            onPress={() =>
                              onChangeReminderPrefs({
                                ...reminderPrefs,
                                slot: s.id as ReminderSlot,
                                dismissedDate: undefined,
                              })
                            }
                            style={{
                              paddingHorizontal: 11,
                              paddingVertical: 8,
                              borderRadius: 10,
                              borderWidth: 1,
                              borderColor: active ? theme.accent : theme.border,
                              backgroundColor: active ? theme.accentSoft : theme.bg,
                            }}
                          >
                            <Text
                              style={[
                                typo.caption,
                                {
                                  color: active ? theme.accent : theme.text,
                                  fontWeight: active ? "700" : "500",
                                },
                              ]}
                            >
                              {s.label} · {s.timeLabel}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </View>
                )}

                {onSendTestNotification && (
                  <TouchableOpacity
                    activeOpacity={0.75}
                    onPress={onSendTestNotification}
                    style={[
                      styles.listRow,
                      { borderTopWidth: 1, borderTopColor: theme.border },
                    ]}
                  >
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={[typo.rowTitle, { color: theme.text }]}>
                        Send Test Notification
                      </Text>
                      <Text style={[typo.caption, { color: theme.muted }]}>
                        Fires a sample OS notification in 2 seconds to verify delivery
                      </Text>
                    </View>
                    <Text style={{ color: theme.accent, fontWeight: "700", fontSize: 13.5 }}>
                      Test
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          )}
        </View>
      </ScrollView>
    );
  }

  // --- Sub-Page 3: On-Device Model ---
  if (subPage === "model") {
    return (
      <ScrollView
        style={{ flex: 1, backgroundColor: theme.bg }}
        contentContainerStyle={{
          paddingHorizontal: horizontalPad,
          paddingTop: 18,
          paddingBottom: 36,
          alignItems: "center",
        }}
        showsVerticalScrollIndicator={false}
      >
        <View style={{ width: "100%", maxWidth, gap: 22 }}>
          <SubPageHeader
            title="On-Device Model"
            subtitle="Local GGUF runtime, downloads, and model switching."
            onBack={() => setSubPage(null)}
            theme={theme}
            typo={typo}
          />

          <View style={styles.section}>
            <Text style={[styles.sectionLabel, { color: theme.muted }]}>
              MODEL DETAILS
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
                    color: modelStatusColor,
                    fontWeight: "600",
                    fontSize: 14,
                  }}
                >
                  {modelStatusText}
                </Text>
              </View>
              {modelStatus === "downloading" && (
                <View
                  style={[
                    styles.groupPadding,
                    { borderTopWidth: 1, borderTopColor: theme.border, gap: 8 },
                  ]}
                >
                  <View
                    style={{
                      height: 7,
                      borderRadius: 99,
                      backgroundColor: theme.bg,
                      overflow: "hidden",
                    }}
                  >
                    <View
                      style={{
                        height: "100%",
                        width: `${downloadProgress}%`,
                        backgroundColor: theme.accent,
                        borderRadius: 99,
                      }}
                    />
                  </View>
                  {onPauseDownload && (
                    <TouchableOpacity
                      activeOpacity={0.7}
                      onPress={onPauseDownload}
                      style={{ alignSelf: "flex-end" }}
                    >
                      <Text style={{ color: theme.muted, fontSize: 12, fontWeight: "700" }}>
                        Pause Download
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>
              )}
              {onOpenModelPicker && (
                <TouchableOpacity
                  activeOpacity={0.78}
                  onPress={onOpenModelPicker}
                  style={[
                    styles.listRow,
                    { borderTopWidth: 1, borderTopColor: theme.border },
                  ]}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: theme.text, fontWeight: "600", fontSize: 14 }}>
                      Switch / Browse Models
                    </Text>
                    <Text style={{ color: theme.muted, fontSize: 12 }}>
                      Choose from available on-device GGUF models
                    </Text>
                  </View>
                  <Text style={{ color: theme.accent, fontWeight: "700", fontSize: 13.5 }}>
                    Choose
                  </Text>
                </TouchableOpacity>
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
        </View>
      </ScrollView>
    );
  }

  // --- Sub-Page 4: Server & Sync ---
  if (subPage === "sync") {
    return (
      <ScrollView
        style={{ flex: 1, backgroundColor: theme.bg }}
        contentContainerStyle={{
          paddingHorizontal: horizontalPad,
          paddingTop: 18,
          paddingBottom: 36,
          alignItems: "center",
        }}
        showsVerticalScrollIndicator={false}
      >
        <View style={{ width: "100%", maxWidth, gap: 22 }}>
          <SubPageHeader
            title="Server & Sync"
            subtitle="Encrypted cloud backup and real-time sync status."
            onBack={() => setSubPage(null)}
            theme={theme}
            typo={typo}
          />

          <View style={styles.section}>
            <View style={styles.sectionHeaderRow}>
              <Text style={[styles.sectionLabel, { color: theme.muted }]}>
                CONNECTION
              </Text>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flexShrink: 1 }}>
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
                  {backendHealth.online ? "Connected" : "Offline"}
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
                {pendingSyncCount > 0 && (
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 8,
                      paddingHorizontal: 11,
                      paddingVertical: 8,
                      borderRadius: 10,
                      backgroundColor: `${theme.warm}18`,
                      borderWidth: 1,
                      borderColor: `${theme.warm}55`,
                      marginBottom: 12,
                    }}
                  >
                    <View style={[styles.dot, { backgroundColor: theme.warm }]} />
                    <Text style={[typo.caption, { color: theme.warm, fontWeight: "700", flex: 1 }]}>
                      {pendingSyncCount} message{pendingSyncCount === 1 ? "" : "s"} waiting to sync
                    </Text>
                  </View>
                )}
                <Text
                  style={{ color: theme.muted, fontSize: 13, lineHeight: 18, marginBottom: 12 }}
                >
                  {backendHealth.online
                    ? `Encrypted sync active${backendHealth.model ? ` · ${backendHealth.model}` : ""}`
                    : "Server unreachable right now. Local data will sync automatically once online."}
                </Text>
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={onSyncNow}
                  disabled={syncing}
                  style={[
                    styles.smallBtn,
                    {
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
      </ScrollView>
    );
  }

  // --- Sub-Page 5: Storage & Data ---
  if (subPage === "data") {
    return (
      <ScrollView
        style={{ flex: 1, backgroundColor: theme.bg }}
        contentContainerStyle={{
          paddingHorizontal: horizontalPad,
          paddingTop: 18,
          paddingBottom: 36,
          alignItems: "center",
        }}
        showsVerticalScrollIndicator={false}
      >
        <View style={{ width: "100%", maxWidth, gap: 22 }}>
          <SubPageHeader
            title="Storage & Privacy"
            subtitle="Monitor your 10 MB cloud quota, PIN lock, and saved data."
            onBack={() => setSubPage(null)}
            theme={theme}
            typo={typo}
          />

          {/* App Lock (PIN Privacy) */}
          {(onOpenPinSetup || onDisableAppLock) && (
            <View style={styles.section}>
              <Text style={[typo.sectionLabel, { color: theme.muted, paddingHorizontal: 2 }]}>
                APP LOCK
              </Text>
              <View
                style={[
                  styles.groupBox,
                  { backgroundColor: theme.surface, borderColor: theme.border },
                ]}
              >
                <View style={styles.listRow}>
                  <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                    <Text style={[typo.rowTitle, { color: theme.text }]}>
                      4-Digit PIN Lock
                    </Text>
                    <Text style={[typo.caption, { color: theme.muted }]}>
                      {appLockEnabled
                        ? "Active · locks Aira when reopened or left in background"
                        : "Protect your chats and private journal on this phone"}
                    </Text>
                  </View>
                  {appLockEnabled ? (
                    <View style={{ flexDirection: "row", gap: 12 }}>
                      {onOpenPinSetup && (
                        <TouchableOpacity activeOpacity={0.75} onPress={onOpenPinSetup}>
                          <Text style={{ color: theme.accent, fontWeight: "700", fontSize: 13 }}>
                            Change
                          </Text>
                        </TouchableOpacity>
                      )}
                      {onDisableAppLock && (
                        <TouchableOpacity activeOpacity={0.75} onPress={onDisableAppLock}>
                          <Text style={{ color: theme.danger, fontWeight: "700", fontSize: 13 }}>
                            Turn Off
                          </Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  ) : (
                    onOpenPinSetup && (
                      <TouchableOpacity activeOpacity={0.75} onPress={onOpenPinSetup}>
                        <Text style={{ color: theme.accent, fontWeight: "700", fontSize: 13.5 }}>
                          Set PIN
                        </Text>
                      </TouchableOpacity>
                    )
                  )}
                </View>
              </View>
            </View>
          )}

          <View style={styles.section}>
            <Text style={[styles.sectionLabel, { color: theme.muted }]}>
              DATA &amp; PRIVACY
            </Text>
            <View
              style={[
                styles.groupBox,
                { backgroundColor: theme.surface, borderColor: theme.border },
              ]}
            >
              {storageUsage && (
                <View
                  style={{
                    paddingHorizontal: 16,
                    paddingVertical: 14,
                    borderBottomWidth: 1,
                    borderBottomColor: theme.border,
                    gap: 8,
                  }}
                >
                  <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 6 }}>
                    <Text style={[typo.rowTitle, { color: theme.text, fontSize: typo.scale(14.5) }]}>
                      DB Storage Quota{storageIsEstimate ? " (Est.)" : ""}
                    </Text>
                    <Text
                      style={[
                        typo.mono,
                        {
                          color: storageUsage.limit_reached
                            ? theme.danger
                            : storageUsage.warning
                              ? theme.warm
                              : theme.muted,
                          fontWeight: "600",
                        },
                      ]}
                      maxFontSizeMultiplier={1.2}
                    >
                      {formatBytes(storageUsage.used_bytes)} / {formatBytes(storageUsage.limit_bytes)} ({storageUsage.percent_used}%)
                    </Text>
                  </View>

                  <View
                    style={{
                      height: 6,
                      borderRadius: 999,
                      backgroundColor: theme.surfaceAlt,
                      overflow: "hidden",
                    }}
                  >
                    <View
                      style={{
                        width: `${Math.max(2, Math.min(100, storageUsage.percent_used))}%`,
                        height: "100%",
                        borderRadius: 999,
                        backgroundColor: storageUsage.limit_reached
                          ? theme.danger
                          : storageUsage.warning
                            ? theme.warm
                            : theme.accent,
                      }}
                    />
                  </View>

                  <Text
                    style={{
                      color: storageUsage.limit_reached ? theme.danger : theme.muted,
                      fontSize: 12,
                      fontVariant: ["tabular-nums"],
                    }}
                  >
                    {storageUsage.limit_reached
                      ? "10 MB limit reached. Clear old chat history or memories to sync new data."
                      : `Chats ${formatBytes(storageUsage.breakdown.messages)} · Journal ${formatBytes(storageUsage.breakdown.journal)} · Memory ${formatBytes(storageUsage.breakdown.memories)} · Moods ${formatBytes(storageUsage.breakdown.moods)}`}
                  </Text>
                </View>
              )}

              <TouchableOpacity
                activeOpacity={0.75}
                onPress={confirmClearChat}
                style={styles.listRow}
              >
                <View style={{ flex: 1, minWidth: 0 }}>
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
                <View style={{ flex: 1, minWidth: 0 }}>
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

              {onClearMemories && (
                <TouchableOpacity
                  activeOpacity={0.75}
                  onPress={confirmClearMemories}
                  style={[
                    styles.listRow,
                    { borderTopWidth: 1, borderTopColor: theme.border },
                  ]}
                >
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={{ color: theme.text, fontWeight: "600", fontSize: 14.5 }}>
                      Clear Saved Memories
                    </Text>
                    <Text
                      style={{
                        color: theme.muted,
                        fontSize: 12.5,
                        fontVariant: ["tabular-nums"],
                      }}
                    >
                      {memoryCount} saved memor{memoryCount === 1 ? "y" : "ies"}
                    </Text>
                  </View>
                  <Text style={{ color: theme.danger, fontWeight: "700", fontSize: 13.5 }}>
                    Clear
                  </Text>
                </TouchableOpacity>
              )}

              {onExportEncryptedBackup && (
                <View style={{ borderTopWidth: 1, borderTopColor: theme.border }}>
                  <TouchableOpacity
                    activeOpacity={0.75}
                    onPress={() => setShowEncryptedBox((v) => !v)}
                    style={styles.listRow}
                  >
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={{ color: theme.text, fontWeight: "600", fontSize: 14.5 }}>
                        Encrypted Cloud Backup (Drive / iCloud)
                      </Text>
                      <Text style={{ color: theme.muted, fontSize: 12.5 }}>
                        Passphrase-encrypted file to save to your own cloud drive
                      </Text>
                    </View>
                    <Text style={{ color: theme.accent, fontWeight: "700", fontSize: 13.5 }}>
                      {showEncryptedBox ? "Close" : "Encrypt"}
                    </Text>
                  </TouchableOpacity>
                  {showEncryptedBox && (
                    <View style={[styles.groupPadding, { paddingTop: 0, gap: 10 }]}>
                      <TextInput
                        style={[
                          styles.fieldInput,
                          {
                            backgroundColor: theme.bg,
                            color: theme.text,
                            borderColor: theme.border,
                          },
                        ]}
                        placeholder="Choose a backup passphrase (6+ chars)..."
                        placeholderTextColor={theme.muted}
                        secureTextEntry
                        value={backupPassphrase}
                        onChangeText={setBackupPassphrase}
                      />
                      <TouchableOpacity
                        activeOpacity={0.8}
                        disabled={exportingEncrypted || backupPassphrase.trim().length < 6}
                        onPress={async () => {
                          setExportingEncrypted(true);
                          try {
                            await onExportEncryptedBackup(backupPassphrase);
                            setBackupPassphrase("");
                            setShowEncryptedBox(false);
                          } catch (err) {
                            Alert.alert(
                              "Backup Failed",
                              err instanceof Error ? err.message : "Could not create encrypted backup.",
                            );
                          } finally {
                            setExportingEncrypted(false);
                          }
                        }}
                        style={[
                          styles.smallBtn,
                          {
                            backgroundColor:
                              backupPassphrase.trim().length >= 6
                                ? theme.accent
                                : theme.surfaceAlt,
                          },
                        ]}
                      >
                        <Text
                          style={{
                            color:
                              backupPassphrase.trim().length >= 6 ? "#FFFFFF" : theme.muted,
                            fontWeight: "700",
                            fontSize: 13.5,
                          }}
                        >
                          {exportingEncrypted
                            ? "Encrypting..."
                            : "Encrypt & Save to Drive / iCloud"}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  )}
                </View>
              )}

              {onExportData && (
                <TouchableOpacity
                  activeOpacity={0.75}
                  onPress={onExportData}
                  style={[
                    styles.listRow,
                    { borderTopWidth: 1, borderTopColor: theme.border },
                  ]}
                >
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={{ color: theme.text, fontWeight: "600", fontSize: 14.5 }}>
                      Export My Data
                    </Text>
                    <Text style={{ color: theme.muted, fontSize: 12.5 }}>
                      Download or share all your data as JSON
                    </Text>
                  </View>
                  <Text style={{ color: theme.accent, fontWeight: "700", fontSize: 13.5 }}>
                    Export
                  </Text>
                </TouchableOpacity>
              )}

              {onRestoreData && (
                <View style={{ borderTopWidth: 1, borderTopColor: theme.border }}>
                  <TouchableOpacity
                    activeOpacity={0.75}
                    onPress={() => setShowRestoreBox((v) => !v)}
                    style={styles.listRow}
                  >
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={{ color: theme.text, fontWeight: "600", fontSize: 14.5 }}>
                        Restore from JSON Backup
                      </Text>
                      <Text style={{ color: theme.muted, fontSize: 12.5 }}>
                        Import a previous Aira export onto this device
                      </Text>
                    </View>
                    <Text style={{ color: theme.accent, fontWeight: "700", fontSize: 13.5 }}>
                      {showRestoreBox ? "Close" : "Restore"}
                    </Text>
                  </TouchableOpacity>
                  {showRestoreBox && (
                    <View style={[styles.groupPadding, { paddingTop: 0, gap: 10 }]}>
                      <TextInput
                        style={[
                          styles.fieldInput,
                          {
                            backgroundColor: theme.bg,
                            color: theme.text,
                            borderColor: theme.border,
                            minHeight: 84,
                          },
                        ]}
                        placeholder="Paste your Aira JSON or encrypted backup here..."
                        placeholderTextColor={theme.muted}
                        value={restoreJson}
                        onChangeText={setRestoreJson}
                        multiline
                        textAlignVertical="top"
                      />
                      <TextInput
                        style={[
                          styles.fieldInput,
                          {
                            backgroundColor: theme.bg,
                            color: theme.text,
                            borderColor: theme.border,
                          },
                        ]}
                        placeholder="Passphrase (only if restoring encrypted backup)"
                        placeholderTextColor={theme.muted}
                        secureTextEntry
                        value={restorePassphrase}
                        onChangeText={setRestorePassphrase}
                      />
                      <TouchableOpacity
                        activeOpacity={0.8}
                        disabled={restoringJson || !restoreJson.trim()}
                        onPress={async () => {
                          setRestoringJson(true);
                          try {
                            await onRestoreData(restoreJson, restorePassphrase);
                            setRestoreJson("");
                            setRestorePassphrase("");
                            setShowRestoreBox(false);
                            Alert.alert("Restored", "Your backup data has been imported.");
                          } catch (err) {
                            Alert.alert(
                              "Restore Failed",
                              err instanceof Error ? err.message : "Invalid JSON backup.",
                            );
                          } finally {
                            setRestoringJson(false);
                          }
                        }}
                        style={[
                          styles.smallBtn,
                          {
                            backgroundColor: restoreJson.trim()
                              ? theme.accent
                              : theme.surfaceAlt,
                          },
                        ]}
                      >
                        <Text
                          style={{
                            color: restoreJson.trim() ? "#FFFFFF" : theme.muted,
                            fontWeight: "700",
                            fontSize: 13.5,
                          }}
                        >
                          {restoringJson ? "Restoring…" : "Import Backup"}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  )}
                </View>
              )}
            </View>
          </View>
        </View>
      </ScrollView>
    );
  }

  // --- Root Settings Hub ---
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: theme.bg }}
      contentContainerStyle={{
        paddingHorizontal: horizontalPad,
        paddingTop: 22,
        paddingBottom: 36,
        alignItems: "center",
      }}
      showsVerticalScrollIndicator={false}
    >
      <View style={{ width: "100%", maxWidth, gap: 22 }}>
        <View style={{ gap: 4 }}>
          <Text
            style={[typo.pageTitle, { color: theme.text }]}
            maxFontSizeMultiplier={1.25}
          >
            Settings
          </Text>
          <Text style={[typo.bodySmall, { color: theme.muted }]}>
            Manage your account, AI preferences, models, and privacy.
          </Text>
        </View>

        {/* Top Account & Profile Card */}
        <TouchableOpacity
          activeOpacity={0.78}
          onPress={() => setSubPage("account")}
          style={[
            styles.profileCard,
            {
              backgroundColor: theme.surface,
              borderColor: needsProfileSetup ? `${theme.warm}70` : theme.border,
            },
          ]}
        >
          <View
            style={[
              styles.avatar,
              {
                backgroundColor: theme.accentSoft,
                borderColor: `${theme.accent}40`,
              },
            ]}
          >
            <Text style={{ color: theme.accent, fontWeight: "700", fontSize: 17 }}>
              {avatarInitial}
            </Text>
          </View>
          <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
            <Text
              style={[typo.rowTitle, { color: theme.text, fontWeight: "700" }]}
              numberOfLines={1}
              maxFontSizeMultiplier={1.25}
            >
              {authUser?.display_name || userProfile?.preferredName || "Guest Account"}
            </Text>
            <Text style={[typo.caption, { color: theme.muted }]} numberOfLines={1}>
              {authUser
                ? authUser.email
                : "Account, personalization & memory"}
            </Text>
          </View>
          <Text style={{ color: theme.muted, fontSize: 20, lineHeight: 22 }}>›</Text>
        </TouchableOpacity>

        {/* Personalization Setup Callout (shown until user completes personalization) */}
        {needsProfileSetup && (
          <View
            style={[
              styles.groupBox,
              {
                backgroundColor: theme.surface,
                borderColor: `${theme.warm}80`,
                paddingHorizontal: 16,
                paddingVertical: 14,
                gap: 10,
              },
            ]}
          >
            <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
              <View style={{ flex: 1, minWidth: 180, gap: 3 }}>
                <Text style={[typo.rowTitle, { color: theme.text }]}>
                  Complete Your Personalization
                </Text>
                <Text style={[typo.caption, { color: theme.muted }]}>
                  Tell Aira your name, focus areas &amp; boundaries so replies feel tailored to you.
                </Text>
              </View>
              <TouchableOpacity
                activeOpacity={0.82}
                onPress={onEditProfile}
                style={{
                  backgroundColor: theme.warm,
                  paddingHorizontal: 14,
                  paddingVertical: 9,
                  borderRadius: 10,
                  flexShrink: 0,
                }}
              >
                <Text style={[typo.pill, { color: "#FFFFFF" }]}>
                  Set Up
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Live DB Storage Bar on Settings Hub */}
        {storageUsage && (
          <TouchableOpacity
            activeOpacity={0.78}
            onPress={() => setSubPage("data")}
            style={[
              styles.groupBox,
              {
                backgroundColor: theme.surface,
                borderColor: storageUsage.limit_reached
                  ? theme.danger
                  : storageUsage.warning
                    ? `${theme.warm}80`
                    : theme.border,
                paddingHorizontal: 16,
                paddingVertical: 13,
                gap: 8,
              },
            ]}
          >
            <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 6 }}>
              <Text style={[typo.rowTitle, { color: theme.text, fontSize: typo.scale(14) }]}>
                DB Storage Used
              </Text>
              <Text
                style={[
                  typo.mono,
                  {
                    color: storageUsage.limit_reached
                      ? theme.danger
                      : storageUsage.warning
                        ? theme.warm
                        : theme.muted,
                    fontWeight: "600",
                  },
                ]}
                maxFontSizeMultiplier={1.2}
              >
                {formatBytes(storageUsage.used_bytes)} / {formatBytes(storageUsage.limit_bytes)} ({storageUsage.percent_used}%)
              </Text>
            </View>
            <View
              style={{
                height: 6,
                borderRadius: 999,
                backgroundColor: theme.surfaceAlt,
                overflow: "hidden",
              }}
            >
              <View
                style={{
                  width: `${Math.max(2, Math.min(100, storageUsage.percent_used))}%`,
                  height: "100%",
                  borderRadius: 999,
                  backgroundColor: storageUsage.limit_reached
                    ? theme.danger
                    : storageUsage.warning
                      ? theme.warm
                      : theme.accent,
                }}
              />
            </View>
          </TouchableOpacity>
        )}

        {/* Preferences & AI Group */}
        <View style={styles.section}>
          <Text style={[styles.sectionLabel, { color: theme.muted }]}>
            PREFERENCES
          </Text>
          <View
            style={[
              styles.groupBox,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
          >
            <MenuRow
              title="Appearance & AI"
              subtitle={`${themeLabel} · ${engineLabel} · ${personaLabel} tone`}
              onPress={() => setSubPage("ai")}
              theme={theme}
              typo={typo}
            />
            <MenuRow
              title="On-Device Model"
              subtitle={`${modelStatusText} · ${installedModelVersion}${modelSizeMB ? ` · ${modelSizeMB} MB` : ""}`}
              statusColor={modelStatusColor}
              badge={
                availableModelUpdate && modelStatus === "ready"
                  ? "Update"
                  : undefined
              }
              badgeColor={theme.accent}
              onPress={() => setSubPage("model")}
              theme={theme}
              typo={typo}
              bordered
            />
          </View>
        </View>

        {/* Sync & Privacy Group */}
        <View style={styles.section}>
          <Text style={[typo.sectionLabel, { color: theme.muted, paddingHorizontal: 2 }]}>
            SYNC &amp; PRIVACY
          </Text>
          <View
            style={[
              styles.groupBox,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
          >
            <MenuRow
              title="Server & Sync"
              subtitle={
                pendingSyncCount > 0
                  ? `${pendingSyncCount} item${pendingSyncCount === 1 ? "" : "s"} waiting to sync`
                  : backendHealth.online
                    ? `Connected${backendHealth.model ? ` · ${backendHealth.model}` : ""}`
                    : "Offline · will sync when back online"
              }
              statusColor={
                pendingSyncCount > 0
                  ? theme.warm
                  : backendHealth.online
                    ? theme.success
                    : theme.muted
              }
              badge={pendingSyncCount > 0 ? `${pendingSyncCount} queued` : undefined}
              badgeColor={theme.warm}
              onPress={() => setSubPage("sync")}
              theme={theme}
              typo={typo}
            />
            <MenuRow
              title="Storage & Privacy"
              subtitle={storageSubtitle}
              badge={
                storageUsage?.limit_reached
                  ? "Full"
                  : storageUsage?.warning
                    ? `${storageUsage.percent_used}%`
                    : undefined
              }
              badgeColor={storageUsage?.limit_reached ? theme.danger : theme.warm}
              onPress={() => setSubPage("data")}
              theme={theme}
              typo={typo}
              bordered
            />
          </View>
        </View>

        <Text
          style={{
            color: theme.muted,
            fontSize: 12,
            textAlign: "center",
            paddingTop: 6,
            paddingBottom: 8,
          }}
        >
          Aira — Mental Support Companion · v1.0.0
        </Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  pageTitle: { fontSize: 30, fontWeight: "700", letterSpacing: -0.5 },
  subPageTitle: { fontSize: 26, fontWeight: "700", letterSpacing: -0.4 },
  pageSub: { fontSize: 14, lineHeight: 20 },
  backRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "flex-start",
    paddingVertical: 2,
  },
  profileCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 13,
    paddingHorizontal: 16,
    paddingVertical: 15,
    borderRadius: 16,
    borderWidth: 1,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  section: { gap: 8 },
  sectionHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 10,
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
    paddingHorizontal: 6,
    borderRadius: 10,
    minWidth: 0,
  },
  groupBox: {
    borderRadius: 16,
    borderWidth: 1,
    overflow: "hidden",
  },
  groupPadding: {
    padding: 15,
  },
  smallBtn: {
    paddingVertical: 11,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 44,
  },
  menuRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    minHeight: 58,
  },
  listRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 13,
    minHeight: 48,
  },
  fieldInput: {
    borderWidth: 1,
    borderRadius: 11,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    minWidth: 0,
  },
  inlineSaveBtn: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  dot: { width: 7, height: 7, borderRadius: 4 },
});
