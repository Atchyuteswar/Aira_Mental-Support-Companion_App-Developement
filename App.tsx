import React, { Component, ReactNode, useEffect, useRef, useState } from "react";
import {
  Alert,
  AppState,
  Linking,
  Platform,
  SafeAreaView,
  Share,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  useColorScheme,
  View,
} from "react-native";
import {
  ActiveModelInfo,
  addCompanionMemory,
  AdminAnnouncement,
  AiEngineMode,
  BackendHealth,
  BackendInsights,
  changeAccountPassword,
  checkBackendHealth,
  clearRemoteHistory,
  clearRemoteMemories,
  clearRemoteMoods,
  CompanionMemory,
  CompanionPersona,
  deleteCompanionMemory,
  deleteRemoteJournalEntry,
  deleteUserAccount,
  estimateLocalStorageUsage,
  fetchBackendInsights,
  fetchModelManifest,
  fetchNotificationInbox,
  fetchRemoteHistory,
  fetchRemoteJournal,
  fetchRemoteMemories,
  fetchRemoteProfile,
  fetchRemoteSafetyPlan,
  fetchUserStorageUsage,
  loadAppPreferences,
  loadLocalMemories,
  ModelManifest,
  pushJournalEntries,
  registerPushToken,
  saveAppPreferences,
  saveLocalMemories,
  saveRemoteProfile,
  saveRemoteSafetyPlan,
  sendMessageToServer,
  syncMoodsToBackend,
  updateAccountDisplayName,
  updateCompanionMemory,
  UserStorageUsage,
} from "./src/api";
import {
  AuthSession,
  clearAuthSession,
  loadAuthSession,
  saveAuthSession,
} from "./src/authStorage";
import {
  ChatSession,
  createSessionFromMessages,
  deduplicateChatSessions,
  extractMissingRemoteSessions,
  loadChatSessions,
  saveChatSessions,
  shouldArchiveOnReturn,
  summarizeConversationForMemory,
} from "./src/chatHistoryStorage";
import {
  disableAppLock,
  hasAppLockPin,
  loadAppLockPrefs,
  setAppLockPin,
  verifyAppLockPin,
} from "./src/appLockStorage";
import { AppLockOverlay } from "./src/components/AppLockOverlay";
import { CalendarAnticipationModal } from "./src/components/CalendarAnticipationModal";
import { QuickVentModal } from "./src/components/QuickVentModal";
import { ScreenView } from "./src/components/ScreenView";
import { SessionPrepModal } from "./src/components/SessionPrepModal";
import { SplashScreen } from "./src/components/SplashScreen";
import { TabBar } from "./src/components/TabBar";
import { VoiceModeModal } from "./src/components/VoiceModeModal";
import {
  AnticipatedEvent,
  loadAnticipatedEvents,
  saveAnticipatedEvents,
} from "./src/calendarEvents";
import {
  decryptBackupPayload,
  encryptBackupPayload,
  isEncryptedBackup,
} from "./src/encryptedBackup";
import { computeProactiveNudge } from "./src/proactiveCheckin";
import {
  deliverImmediateLocalNotification,
  loadSeenAnnouncementIds,
  markAnnouncementSeen,
  registerForExpoPushToken,
  sendTestNotificationNow,
  syncLocalNotifications,
} from "./src/localNotifications";
import { getOrCreateDeviceId } from "./src/deviceId";
import { useAppNavigation } from "./src/navigation";
import {
  getTodayKey,
  isReminderDueToday,
  loadReminderPrefs,
  REMINDER_SLOTS,
  ReminderPrefs,
  saveReminderPrefs,
} from "./src/reminderStorage";
import {
  loadSafetyPlan,
  parseTrustedContacts,
  SafetyPlan,
} from "./src/safetyPlanStorage";
import { buildWeeklyDigest } from "./src/weeklyDigest";
import {
  JournalEntry,
  loadJournalEntries,
  mergeJournalEntries,
  saveJournalEntries,
} from "./src/journalStorage";
import {
  abortAndResetActiveDownload,
  downloadModel,
  DownloadProgressInfo,
  flushSyncQueue,
  getPendingDownloadSnapshot,
  getSyncQueueCount,
  isDownloadStalled,
  loadLocalHistory,
  loadLocalModel,
  pauseModelDownload,
  saveLocalHistory,
  sendMessageLocal,
  snapshotActiveDownload,
  StoredMessage,
  verifyLocalModel,
} from "./src/llm";
import {
  loadMoodEntries,
  MoodEntry,
  MoodId,
  saveMoodEntries,
} from "./src/moodStorage";
import {
  createDefaultProfile,
  loadUserProfile,
  needsProfileSetupPrompt,
  UserProfile,
} from "./src/profileStorage";
import { AuthScreen } from "./src/screens/AuthScreen";
import { ChatScreen } from "./src/screens/ChatScreen";
import { HistoryScreen } from "./src/screens/HistoryScreen";
import { HomeScreen, ModelStatus } from "./src/screens/HomeScreen";
import { JournalScreen } from "./src/screens/JournalScreen";
import { ModelSelectionScreen } from "./src/screens/ModelSelectionScreen";
import { OnboardingScreen } from "./src/screens/OnboardingScreen";
import { SettingsScreen } from "./src/screens/SettingsScreen";
import { WellnessScreen, WellnessSubPage } from "./src/screens/WellnessScreen";
import { darkTheme, lightTheme, ThemeMode } from "./src/theme";
import { useResponsive } from "./src/useResponsive";

const createWelcomeMessage = (): StoredMessage => ({
  id: "welcome",
  role: "assistant",
  content: "Hey. What's going on today?",
  timestamp: new Date().toISOString(),
});

class AppErrorBoundary extends Component<
  { children: ReactNode },
  { error: Error | null }
> {
  state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <SafeAreaView
          style={{
            flex: 1,
            backgroundColor: "#111210",
            justifyContent: "center",
            padding: 24,
            gap: 12,
          }}
        >
          <Text style={{ color: "#F2EFE9", fontSize: 20, fontWeight: "700" }}>
            Something went wrong
          </Text>
          <Text style={{ color: "#E06C60", fontSize: 13.5, lineHeight: 20 }}>
            {this.state.error.message}
          </Text>
          <TouchableOpacity
            onPress={() => this.setState({ error: null })}
            style={{
              backgroundColor: "#5BB5AC",
              paddingVertical: 12,
              paddingHorizontal: 18,
              borderRadius: 12,
              alignSelf: "flex-start",
              marginTop: 8,
            }}
          >
            <Text style={{ color: "#111210", fontWeight: "700" }}>Try Again</Text>
          </TouchableOpacity>
        </SafeAreaView>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  return (
    <AppErrorBoundary>
      <AppRoot />
    </AppErrorBoundary>
  );
}

function AppRoot() {
  const {
    isCompact,
    isTablet,
    isDesktop,
    compactVertical,
    useSideRail,
    horizontalPad,
    maxContentWidth: maxWidth,
    maxBubbleWidth,
  } = useResponsive();
  const isWide = isTablet;
  const isLandscape = compactVertical;
  const topInset = Platform.OS === "android" ? StatusBar.currentHeight ?? 24 : 0;

  const systemScheme = useColorScheme();
  const [themeMode, setThemeMode] = useState<ThemeMode>("system");
  const isDark =
    themeMode === "system" ? systemScheme === "dark" : themeMode === "dark";
  const theme = isDark ? darkTheme : lightTheme;

  const { activeTab, subScreen, visitedTabs, navigate, goBack } =
    useAppNavigation("home");
  const showChatHistory = activeTab === "chat" && subScreen === "history";
  const [showSplash, setShowSplash] = useState(true);
  const [authChecked, setAuthChecked] = useState(false);
  const [profileChecked, setProfileChecked] = useState(false);
  const [authSession, setAuthSession] = useState<AuthSession | null>(null);
  const [guestMode, setGuestMode] = useState(false);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [editingProfile, setEditingProfile] = useState(false);

  // Non-blocking background model state (never blocks app launch)
  const [modelStatus, setModelStatus] = useState<ModelStatus>("verifying");
  const [installedModelVersion, setInstalledModelVersion] = useState("v1");
  const [serverManifest, setServerManifest] = useState<ModelManifest | null>(null);
  const [loadingManifest, setLoadingManifest] = useState(false);
  const [serverActiveModel, setServerActiveModel] =
    useState<ActiveModelInfo | null>(null);
  const [modelSizeMB, setModelSizeMB] = useState<number | null>(null);
  const [progress, setProgress] = useState(0);
  const [progressInfo, setProgressInfo] = useState<DownloadProgressInfo | null>(null);
  const [downloadingVersion, setDownloadingVersion] = useState("v1");
  const [pausedDownloadPercent, setPausedDownloadPercent] = useState<number | null>(null);
  const [modelChoiceDone, setModelChoiceDone] = useState(false);
  const [pickingModel, setPickingModel] = useState(false);
  const [wellnessLink, setWellnessLink] = useState<{
    page: WellnessSubPage;
    nonce: number;
  } | null>(null);
  const [showVoiceMode, setShowVoiceMode] = useState(false);
  const [showQuickVent, setShowQuickVent] = useState(false);
  const [quickVentFromLock, setQuickVentFromLock] = useState(false);
  const [showCalendarModal, setShowCalendarModal] = useState(false);
  const [showSessionPrep, setShowSessionPrep] = useState(false);
  const [anticipatedEvents, setAnticipatedEvents] = useState<AnticipatedEvent[]>([]);
  const [dismissedNudgeId, setDismissedNudgeId] = useState<string | null>(null);
  const [adminAnnouncement, setAdminAnnouncement] = useState<AdminAnnouncement | null>(null);
  const downloadInFlightRef = useRef(false);
  const manualPauseRef = useRef(false);

  const availableModelUpdate =
    serverActiveModel && serverActiveModel.version !== installedModelVersion
      ? serverActiveModel
      : null;

  // Per-device identity & backend state
  const [deviceId, setDeviceId] = useState<string | null>(null);
  const userId = authSession?.user.id ?? deviceId;
  const localModelReady = modelStatus === "ready";
  const [engineMode, setEngineMode] = useState<AiEngineMode>("local");
  const effectiveEngineMode: AiEngineMode =
    engineMode === "local" && modelStatus === "ready" ? "local" : "server";
  const [persona, setPersona] = useState<CompanionPersona>("warm");
  const [backendHealth, setBackendHealth] = useState<BackendHealth>({ online: false });
  const [syncing, setSyncing] = useState(false);

  const [messages, setMessages] = useState<StoredMessage[]>([createWelcomeMessage()]);
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [restoringHistory, setRestoringHistory] = useState(false);
  const [journalEntries, setJournalEntries] = useState<JournalEntry[]>([]);
  const [journalDraft, setJournalDraft] = useState("");
  const [moodEntries, setMoodEntries] = useState<MoodEntry[]>([]);
  const [memories, setMemories] = useState<CompanionMemory[]>([]);
  const [insights, setInsights] = useState<BackendInsights | null>(null);
  const [storageUsage, setStorageUsage] = useState<UserStorageUsage | null>(null);
  const [safetyPlan, setSafetyPlan] = useState<SafetyPlan | null>(null);
  const [pendingSyncCount, setPendingSyncCount] = useState(0);
  const [appLockEnabled, setAppLockEnabled] = useState(false);
  const [appLocked, setAppLocked] = useState(false);
  const [settingUpPin, setSettingUpPin] = useState(false);
  const [reminderPrefs, setReminderPrefs] = useState<ReminderPrefs>({
    enabled: false,
    slot: "evening",
  });
  const appLockEnabledRef = useRef(appLockEnabled);
  appLockEnabledRef.current = appLockEnabled;
  const downloadingVersionRef = useRef(downloadingVersion);
  downloadingVersionRef.current = downloadingVersion;
  const stallCheckTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [input, setInput] = useState("");
  const [thinking, setThinking] = useState(false);
  const [streamingText, setStreamingText] = useState("");

  const streamBufferRef = useRef("");
  const flushTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const messagesRef = useRef(messages);
  messagesRef.current = messages;
  const sessionsRef = useRef(sessions);
  sessionsRef.current = sessions;
  const thinkingRef = useRef(thinking);
  thinkingRef.current = thinking;
  const inputRef = useRef(input);
  inputRef.current = input;
  const userIdRef = useRef(userId);
  userIdRef.current = userId;
  const backgroundedAtRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (flushTimerRef.current) clearInterval(flushTimerRef.current);
    };
  }, []);

  const archiveMessagesToMemory = async (
    convoMessages: StoredMessage[],
    existingSessions: ChatSession[],
    targetUserId: string | null,
  ): Promise<ChatSession[]> => {
    const archived = createSessionFromMessages(convoMessages);
    if (!archived) return existingSessions;

    const memorySummary = summarizeConversationForMemory(convoMessages);
    const updatedSessions: ChatSession[] = [
      { ...archived, memorized: Boolean(memorySummary) },
      ...existingSessions,
    ];
    setSessions(updatedSessions);
    await saveChatSessions(updatedSessions);

    if (memorySummary && targetUserId) {
      addCompanionMemory(targetUserId, memorySummary, "context")
        .then((updatedMemories) => setMemories(updatedMemories))
        .catch(() => {});
    }

    return updatedSessions;
  };

  useEffect(() => {
    (async () => {
      try {
        const [
          id,
          savedAuth,
          savedMessages,
          savedSessions,
          savedMoods,
          savedMemories,
          savedJournal,
          prefs,
          lockPrefs,
          pinExists,
          savedReminder,
        ] = await Promise.all([
          getOrCreateDeviceId(),
          loadAuthSession(),
          loadLocalHistory(),
          loadChatSessions(),
          loadMoodEntries(),
          loadLocalMemories(),
          loadJournalEntries(),
          loadAppPreferences(),
          loadAppLockPrefs(),
          hasAppLockPin(),
          loadReminderPrefs(),
        ]);

        const lockOn = lockPrefs.enabled && pinExists;
        setAppLockEnabled(lockOn);
        if (lockOn) setAppLocked(true);
        setReminderPrefs(savedReminder);

        setDeviceId(id);
        if (savedAuth) setAuthSession(savedAuth);
        const effectiveUserId = savedAuth?.user.id ?? id;

        // Roll over any finished conversation from the previous app session
        // into Chat History + Companion Memory so the user starts fresh.
        const previousSession = createSessionFromMessages(savedMessages);
        let initialSessions = savedSessions;
        let memorySyncPromise: Promise<unknown> = Promise.resolve();

        if (previousSession) {
          const memorySummary = summarizeConversationForMemory(savedMessages);
          initialSessions = [
            { ...previousSession, memorized: Boolean(memorySummary) },
            ...savedSessions,
          ];
          setSessions(initialSessions);
          const fresh = [createWelcomeMessage()];
          setMessages(fresh);
          await Promise.all([
            saveChatSessions(initialSessions),
            saveLocalHistory(fresh),
          ]);
          if (memorySummary) {
            memorySyncPromise = addCompanionMemory(
              effectiveUserId,
              memorySummary,
              "context",
            )
              .then((updatedMemories) => setMemories(updatedMemories))
              .catch(() => {});
          }
        } else {
          if (savedSessions.length > 0) setSessions(savedSessions);
          if (savedMessages.length > 0) setMessages(savedMessages);
        }

        if (savedMoods.length > 0) setMoodEntries(savedMoods);
        if (savedMemories.length > 0) setMemories(savedMemories);
        if (savedJournal.length > 0) setJournalEntries(savedJournal);
        setEngineMode(prefs.engineMode);
        setPersona(prefs.persona);
        if (prefs.modelChoiceDone) setModelChoiceDone(true);
        const savedProfile = await loadUserProfile(effectiveUserId);
        setUserProfile(savedProfile);
        loadSafetyPlan(effectiveUserId).then((sp) => {
          if (sp) setSafetyPlan(sp);
        });
        loadAnticipatedEvents(effectiveUserId).then((evs) => {
          if (evs.length > 0) setAnticipatedEvents(evs);
        });
        getSyncQueueCount().then((cnt) => setPendingSyncCount(cnt));
        if (savedProfile?.onboardingCompleted) {
          setModelChoiceDone(true);
        }
        setProfileChecked(true);
        setAuthChecked(true);

        // 1. Background backend check & sync (non-blocking)
        checkBackendHealth().then((health) => {
          setBackendHealth(health);
          if (health.online) {
            flushSyncQueue(effectiveUserId);
            if (savedMoods.length > 0) syncMoodsToBackend(effectiveUserId, savedMoods);
            if (savedJournal.length > 0) pushJournalEntries(effectiveUserId, savedJournal);
            if (savedProfile) saveRemoteProfile(effectiveUserId, savedProfile);
            fetchRemoteProfile(effectiveUserId).then((remoteProf) => {
              if (remoteProf) {
                setUserProfile(remoteProf);
                if (remoteProf.onboardingCompleted) {
                  setModelChoiceDone(true);
                }
                if (remoteProf.supportStyle && remoteProf.onboardingCompleted) {
                  setPersona(remoteProf.supportStyle);
                }
              }
            });
            fetchBackendInsights(effectiveUserId).then((res) => {
              if (res) setInsights(res);
            });
            fetchUserStorageUsage(effectiveUserId).then((usage) => {
              if (usage) setStorageUsage(usage);
            });
            fetchRemoteSafetyPlan(effectiveUserId).then((sp) => {
              if (sp) setSafetyPlan(sp);
            });
            memorySyncPromise.finally(() => {
              fetchRemoteMemories(effectiveUserId).then((merged) => {
                if (merged) setMemories(merged);
              });
            });
            fetchRemoteJournal(effectiveUserId).then((remote) => {
              if (remote) {
                const merged = mergeJournalEntries(savedJournal, remote);
                setJournalEntries(merged);
                saveJournalEntries(merged);
              }
            });
            setLoadingManifest(true);
            fetchModelManifest()
              .then((manifest) => {
                if (manifest) {
                  setServerManifest(manifest);
                  if (manifest.active_model) {
                    setServerActiveModel(manifest.active_model);
                  }
                }
              })
              .finally(() => setLoadingManifest(false));
          }
        });

        // 2. Background local model verification & auto-resume pending download
        if (Platform.OS === "web") {
          setModelStatus("not_downloaded");
          return;
        }

        setModelStatus("verifying");
        try {
          const pending = await getPendingDownloadSnapshot();
          const { valid, sizeMB, version } = await verifyLocalModel();
          setInstalledModelVersion(version);
          if (sizeMB > 0) setModelSizeMB(sizeMB);

          if (pending && (!valid || pending.version !== version)) {
            setModelChoiceDone(true);
            setDownloadingVersion(pending.version);
            setPausedDownloadPercent(pending.percent);
            setProgress(pending.percent);
            setModelStatus("not_downloaded");
            // Automatically resume unfinished background download
            startDownloadTask(pending.version);
          } else if (valid) {
            setModelChoiceDone(true);
            setModelStatus("loading");
            await loadLocalModel();
            setModelStatus("ready");
          } else {
            setModelStatus("not_downloaded");
          }
        } catch (err) {
          console.error("Local model init failed:", err);
          setModelStatus("error");
        }
      } catch (err) {
        console.error("App boot error:", err);
        setProfileChecked(true);
        setAuthChecked(true);
      }
    })();
  }, []);

  const handleAuthenticated = async (session: AuthSession) => {
    await saveAuthSession(session);
    const uid = session.user.id;
    const localProf = await loadUserProfile(uid);

    // Fetch remote profile BEFORE switching out of AuthScreen so returning users
    // never flash ModelSelectionScreen while their profile is still loading.
    const remoteProf = await fetchRemoteProfile(uid);
    const resolvedProfile = remoteProf ?? localProf ?? null;

    if (resolvedProfile) {
      setUserProfile(resolvedProfile);
      if (resolvedProfile.onboardingCompleted) {
        setModelChoiceDone(true);
      }
      if (resolvedProfile.supportStyle && resolvedProfile.onboardingCompleted) {
        setPersona(resolvedProfile.supportStyle);
        saveAppPreferences({ persona: resolvedProfile.supportStyle });
      }
    } else {
      setUserProfile(null);
    }

    setProfileChecked(true);
    setAuthSession(session);
    setGuestMode(false);

    // Background data sync after entering the app
    flushSyncQueue(uid);
    if (moodEntries.length > 0) syncMoodsToBackend(uid, moodEntries);
    if (journalEntries.length > 0) pushJournalEntries(uid, journalEntries);
    if (localProf && !remoteProf) saveRemoteProfile(uid, localProf);

    Promise.all([
      fetchBackendInsights(uid),
      fetchRemoteMemories(uid),
      fetchRemoteJournal(uid),
      fetchUserStorageUsage(uid),
      fetchRemoteSafetyPlan(uid),
    ]).then(([res, mergedMemories, remoteJournal, usage, remotePlan]) => {
      if (res) setInsights(res);
      if (mergedMemories) setMemories(mergedMemories);
      if (usage) setStorageUsage(usage);
      if (remotePlan) setSafetyPlan(remotePlan);
      if (remoteJournal) {
        const merged = mergeJournalEntries(journalEntries, remoteJournal);
        setJournalEntries(merged);
        saveJournalEntries(merged);
      }
    });
  };

  const handleSignOut = async () => {
    await clearAuthSession();
    setAuthSession(null);
    setGuestMode(false);
    setEditingProfile(false);
    setStorageUsage(null);
    if (deviceId) {
      const devProf = await loadUserProfile(deviceId);
      setUserProfile(devProf);
    } else {
      setUserProfile(null);
    }
  };

  const handleUpdateDisplayName = async (nextName: string) => {
    const clean = nextName.trim();
    if (!clean || !authSession) return;
    const updatedUser = await updateAccountDisplayName(clean);
    const nextSession: AuthSession = { ...authSession, user: updatedUser };
    setAuthSession(nextSession);
    await saveAuthSession(nextSession);
  };

  const handleChangePassword = async (
    currentPassword: string,
    newPassword: string,
  ) => {
    await changeAccountPassword(currentPassword, newPassword);
  };

  const buildExportPayload = () => ({
    exported_at: new Date().toISOString(),
    account: authSession?.user ?? { id: userId, mode: "guest" },
    profile: userProfile,
    safety_plan: safetyPlan,
    anticipated_events: anticipatedEvents,
    memories,
    mood_checkins: moodEntries,
    journal_entries: journalEntries,
    active_chat: messages,
    archived_chats: sessions,
  });

  const handleExportUserData = async () => {
    await Share.share({
      title: "Aira Personal Data Export",
      message: JSON.stringify(buildExportPayload(), null, 2),
    });
  };

  const handleExportEncryptedBackup = async (passphrase: string) => {
    const encryptedText = encryptBackupPayload(buildExportPayload(), passphrase);
    await Share.share({
      title: "Aira Encrypted Cloud Backup (Save to Drive / iCloud)",
      message: encryptedText,
    });
  };

  const handleRestoreUserData = async (jsonText: string, passphrase?: string) => {
    const raw = jsonText.trim();
    const parsed = isEncryptedBackup(raw)
      ? (decryptBackupPayload(raw, passphrase || "") as Record<string, any>)
      : JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") {
      throw new Error("Backup must be a valid Aira JSON or encrypted backup.");
    }
    if (Array.isArray(parsed.anticipated_events) && userId) {
      setAnticipatedEvents(parsed.anticipated_events);
      await saveAnticipatedEvents(userId, parsed.anticipated_events);
    }
    if (Array.isArray(parsed.memories)) {
      setMemories(parsed.memories);
      await saveLocalMemories(parsed.memories);
    }
    if (Array.isArray(parsed.mood_checkins)) {
      setMoodEntries(parsed.mood_checkins);
      await saveMoodEntries(parsed.mood_checkins);
    }
    if (Array.isArray(parsed.journal_entries)) {
      const merged = mergeJournalEntries(journalEntries, parsed.journal_entries);
      setJournalEntries(merged);
      await saveJournalEntries(merged);
    }
    if (Array.isArray(parsed.archived_chats)) {
      const mergedSessions = deduplicateChatSessions([
        ...parsed.archived_chats,
        ...sessionsRef.current,
      ]);
      setSessions(mergedSessions);
      await saveChatSessions(mergedSessions);
    }
    if (parsed.profile && userId) {
      const savedProf = await saveRemoteProfile(userId, parsed.profile);
      setUserProfile(savedProf);
    }
    if (parsed.safety_plan && userId) {
      const savedPlan = await saveRemoteSafetyPlan(userId, parsed.safety_plan);
      setSafetyPlan(savedPlan);
    }
  };

  const handleClearMemories = async () => {
    setMemories([]);
    await saveLocalMemories([]);
    if (userId) {
      await clearRemoteMemories(userId);
      fetchUserStorageUsage(userId).then((u) => {
        if (u) setStorageUsage(u);
      });
    }
  };

  const handleDeleteAccount = async () => {
    if (authSession) {
      await deleteUserAccount();
    }
    const fresh = [createWelcomeMessage()];
    setMessages(fresh);
    setSessions([]);
    setMoodEntries([]);
    setJournalEntries([]);
    setMemories([]);
    setInsights(null);
    setStorageUsage(null);
    setSafetyPlan(null);
    setUserProfile(null);
    setAppLockEnabled(false);
    setAppLocked(false);
    setPendingSyncCount(0);
    await Promise.all([
      saveLocalHistory(fresh),
      saveChatSessions([]),
      saveMoodEntries([]),
      saveJournalEntries([]),
      saveLocalMemories([]),
      disableAppLock(),
      clearAuthSession(),
    ]);
    setAuthSession(null);
    setGuestMode(false);
    setEditingProfile(false);
  };

  const handleCompleteOnboarding = async (nextProfile: UserProfile) => {
    if (!userId) return;
    setEditingProfile(false);
    const completedProfile: UserProfile = {
      ...nextProfile,
      onboardingCompleted: true,
      onboardingSkipped: false,
      updatedAt: new Date().toISOString(),
    };
    setPersona(completedProfile.supportStyle);
    await saveAppPreferences({ persona: completedProfile.supportStyle });
    const saved = await saveRemoteProfile(userId, completedProfile);
    setUserProfile(saved);

    if (messages.length === 1 && messages[0]?.id === "welcome" && completedProfile.preferredName) {
      const personalized: StoredMessage[] = [
        {
          ...messages[0],
          content: `Hey ${completedProfile.preferredName}. I've noted what you shared so we can pick up naturally. What's on your mind today?`,
        },
      ];
      setMessages(personalized);
      await saveLocalHistory(personalized);
    }
  };

  const handleSkipOnboarding = async () => {
    if (editingProfile) {
      setEditingProfile(false);
      return;
    }
    if (!userId) return;
    const base = userProfile ?? createDefaultProfile("");
    const skippedProfile: UserProfile = {
      ...base,
      onboardingCompleted: true,
      onboardingSkipped: true,
      updatedAt: new Date().toISOString(),
    };
    const saved = await saveRemoteProfile(userId, skippedProfile);
    setUserProfile(saved);
  };

  useEffect(() => {
    if (Platform.OS === "web") return;
    const sub = AppState.addEventListener("change", (nextState) => {
      if (nextState === "background" || nextState === "inactive") {
        if (backgroundedAtRef.current === null) {
          backgroundedAtRef.current = Date.now();
        }
        // Persist resumable snapshot right away so progress survives OS backgrounding
        if (downloadInFlightRef.current) {
          snapshotActiveDownload().catch(() => {});
        }
        return;
      }

      if (nextState === "active") {
        const bgAt = backgroundedAtRef.current;
        backgroundedAtRef.current = null;

        if (appLockEnabledRef.current && bgAt !== null && Date.now() - bgAt >= 60 * 1000) {
          setAppLocked(true);
        }

        if (stallCheckTimerRef.current) {
          clearTimeout(stallCheckTimerRef.current);
          stallCheckTimerRef.current = null;
        }

        if (downloadInFlightRef.current) {
          // Verify whether the background download is still receiving bytes;
          // if Android dropped the socket while backgrounded, auto-recover & resume.
          stallCheckTimerRef.current = setTimeout(async () => {
            if (downloadInFlightRef.current && isDownloadStalled(3000)) {
              await abortAndResetActiveDownload();
              downloadInFlightRef.current = false;
              if (!manualPauseRef.current) {
                startDownloadTask(downloadingVersionRef.current);
              }
            }
          }, 2500);
        } else if (!manualPauseRef.current) {
          getPendingDownloadSnapshot().then((pending) => {
            if (pending) {
              startDownloadTask(pending.version);
            }
          });
        }

        if (
          !thinkingRef.current &&
          !inputRef.current.trim() &&
          shouldArchiveOnReturn(messagesRef.current, bgAt)
        ) {
          const fresh = [createWelcomeMessage()];
          archiveMessagesToMemory(
            messagesRef.current,
            sessionsRef.current,
            userIdRef.current,
          ).then(() => {
            setMessages(fresh);
            saveLocalHistory(fresh).catch(() => {});
          });
        }
      }
    });
    return () => {
      if (stallCheckTimerRef.current) clearTimeout(stallCheckTimerRef.current);
      sub.remove();
    };
  }, []);

  const handleRefreshManifest = async () => {
    if (loadingManifest) return;
    setLoadingManifest(true);
    try {
      const manifest = await fetchModelManifest();
      if (manifest) {
        setServerManifest(manifest);
        if (manifest.active_model) {
          setServerActiveModel(manifest.active_model);
        }
      }
    } finally {
      setLoadingManifest(false);
    }
  };

  const startDownloadTask = async (versionOverride?: string) => {
    if (Platform.OS === "web") return;
    if (downloadInFlightRef.current) {
      // If a previous download stalled after backgrounding, recover instead of ignoring the tap
      if (!isDownloadStalled(4000)) return;
      await abortAndResetActiveDownload();
      downloadInFlightRef.current = false;
    }
    const targetVersion =
      versionOverride ??
      serverActiveModel?.version ??
      installedModelVersion ??
      "v1";

    downloadInFlightRef.current = true;
    manualPauseRef.current = false;
    setDownloadingVersion(targetVersion);
    setPausedDownloadPercent(null);
    setModelStatus("downloading");

    try {
      const downloadedVersion = await downloadModel(
        (pct, info) => {
          setProgress(pct);
          if (info) setProgressInfo(info);
        },
        targetVersion,
      );
      const { sizeMB } = await verifyLocalModel(downloadedVersion);
      setInstalledModelVersion(downloadedVersion);
      if (sizeMB > 0) setModelSizeMB(sizeMB);
      setModelStatus("loading");
      await loadLocalModel();
      setModelStatus("ready");
      setPausedDownloadPercent(null);
      setProgressInfo(null);
    } catch (err) {
      if (err instanceof Error && err.message === "DOWNLOAD_PAUSED") {
        const pending = await getPendingDownloadSnapshot();
        setPausedDownloadPercent(pending?.percent ?? progress);
        setModelStatus("not_downloaded");
      } else {
        console.error("Download failed:", err);
        setModelStatus("error");
      }
    } finally {
      downloadInFlightRef.current = false;
    }
  };

  const handleDownloadModel = async (versionOverride?: string) => {
    await startDownloadTask(versionOverride);
  };

  const handlePauseModelDownload = async () => {
    manualPauseRef.current = true;
    const snap = await pauseModelDownload();
    if (snap) {
      setPausedDownloadPercent(snap.percent);
      setProgress(snap.percent);
    }
    setModelStatus("not_downloaded");
  };

  const handleSelectAndDownloadModel = async (version: string) => {
    setPickingModel(false);
    setModelChoiceDone(true);
    await saveAppPreferences({
      selectedModelVersion: version,
      modelChoiceDone: true,
      engineMode: "local",
    });
    setEngineMode("local");

    if (localModelReady && installedModelVersion === version) {
      return;
    }
    // Kick off non-blocking background download so onboarding proceeds immediately
    startDownloadTask(version);
  };

  const handleUseCloudOnly = async () => {
    setPickingModel(false);
    setModelChoiceDone(true);
    setEngineMode("server");
    await saveAppPreferences({
      modelChoiceDone: true,
      engineMode: "server",
    });
  };

  const handleStartNewChat = async () => {
    if (thinking) return;
    await archiveMessagesToMemory(messages, sessions, userId);
    const fresh = [createWelcomeMessage()];
    setMessages(fresh);
    await saveLocalHistory(fresh);
    navigate("chat");
  };

  const handleClearChat = async () => {
    if (thinking) return;
    const fresh = [createWelcomeMessage()];
    setMessages(fresh);
    setSessions([]);
    await Promise.all([saveLocalHistory(fresh), saveChatSessions([])]);
    if (userId) {
      await clearRemoteHistory(userId);
      fetchUserStorageUsage(userId).then((u) => {
        if (u) setStorageUsage(u);
      });
    }
  };

  const handleResumeSession = async (session: ChatSession) => {
    if (thinking) return;
    const remaining = sessions.filter((s) => s.id !== session.id);
    const updatedSessions = await archiveMessagesToMemory(
      messages,
      remaining,
      userId,
    );
    if (updatedSessions === remaining) {
      setSessions(remaining);
      await saveChatSessions(remaining);
    }
    setMessages(session.messages);
    await saveLocalHistory(session.messages);
    navigate("chat");
  };

  const handleDeleteSession = async (sessionId: string) => {
    const updated = sessions.filter((s) => s.id !== sessionId);
    setSessions(updated);
    await saveChatSessions(updated);
  };

  // Automatically clean up any duplicate sessions whenever History is opened
  useEffect(() => {
    if (!showChatHistory) return;
    const cleaned = deduplicateChatSessions(sessionsRef.current);
    if (cleaned.length !== sessionsRef.current.length) {
      setSessions(cleaned);
      saveChatSessions(cleaned).catch(() => {});
    }
  }, [showChatHistory]);

  const restoringRef = useRef(false);

  const handleRestoreFromServer = async () => {
    if (!userId || restoringHistory || restoringRef.current) return;
    restoringRef.current = true;
    setRestoringHistory(true);
    try {
      // First clean up any previously duplicated sessions already on disk
      const cleanLocalSessions = deduplicateChatSessions(sessionsRef.current);
      if (cleanLocalSessions.length !== sessionsRef.current.length) {
        setSessions(cleanLocalSessions);
        await saveChatSessions(cleanLocalSessions);
      }

      const remote = await fetchRemoteHistory(userId, 200);
      if (!remote || remote.length === 0) {
        Alert.alert("No Server Backup", "There are no backed-up messages on the server yet.");
        return;
      }

      const restoredMsgs: StoredMessage[] = remote.map((m) => ({
        id: `remote-${m.id}`,
        role: m.role,
        content: m.content,
        timestamp: m.timestamp,
      }));

      const { sessionsToAdd, missingMessageCount } = extractMissingRemoteSessions(
        restoredMsgs,
        messagesRef.current,
        cleanLocalSessions,
      );

      if (sessionsToAdd.length === 0) {
        Alert.alert(
          "Already Up to Date",
          "All conversations from your server backup are already on this device.",
        );
        return;
      }

      const updated = deduplicateChatSessions([...sessionsToAdd, ...cleanLocalSessions]);
      setSessions(updated);
      await saveChatSessions(updated);
      Alert.alert(
        "Backup Restored",
        `Added ${sessionsToAdd.length} missing conversation${sessionsToAdd.length === 1 ? "" : "s"} (${missingMessageCount} message${missingMessageCount === 1 ? "" : "s"}).`,
      );
    } finally {
      restoringRef.current = false;
      setRestoringHistory(false);
    }
  };

  const handleSelectMood = async (
    mood: MoodId,
    note?: string,
    tags?: string[],
  ) => {
    const entry: MoodEntry = {
      id: Date.now().toString(),
      mood,
      note,
      tags: tags && tags.length > 0 ? tags : undefined,
      timestamp: new Date().toISOString(),
    };
    const updated = [entry, ...moodEntries];
    setMoodEntries(updated);
    await saveMoodEntries(updated);
    if (userId) {
      await syncMoodsToBackend(userId, [entry]);
      fetchBackendInsights(userId).then((res) => {
        if (res) setInsights(res);
      });
    }
  };

  const handleClearMoods = async () => {
    setMoodEntries([]);
    setInsights(null);
    await saveMoodEntries([]);
    if (userId) clearRemoteMoods(userId);
  };

  const handleRefreshInsights = async () => {
    if (!userId) return;
    await syncMoodsToBackend(userId, moodEntries);
    const res = await fetchBackendInsights(userId);
    if (res) setInsights(res);
  };

  const handleAddMemory = async (
    fact: string,
    category: CompanionMemory["category"],
  ) => {
    if (!userId) return;
    const updated = await addCompanionMemory(userId, fact, category);
    setMemories(updated);
  };

  const handleUpdateMemory = async (
    id: string,
    patch: { fact?: string; category?: CompanionMemory["category"]; pinned?: boolean },
  ) => {
    if (!userId) return;
    const updated = await updateCompanionMemory(userId, id, patch);
    setMemories(updated);
  };

  const handleSaveSafetyPlan = async (plan: SafetyPlan) => {
    if (!userId) return;
    const saved = await saveRemoteSafetyPlan(userId, plan);
    setSafetyPlan(saved);
  };

  const handleDeleteMemory = async (id: string) => {
    if (!userId) return;
    const updated = await deleteCompanionMemory(userId, id);
    setMemories(updated);
  };

  const handleChangeEngineMode = async (mode: AiEngineMode) => {
    setEngineMode(mode);
    await saveAppPreferences({ engineMode: mode });
  };

  const handleChangePersona = async (nextPersona: CompanionPersona) => {
    setPersona(nextPersona);
    await saveAppPreferences({ persona: nextPersona });
  };

  const handleSaveJournal = async (body: string, editingId: string | null) => {
    const now = new Date().toISOString();
    let target: JournalEntry;
    let updated: JournalEntry[];

    if (editingId) {
      const existing = journalEntries.find((e) => e.id === editingId);
      target = {
        id: editingId,
        body,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      };
      updated = journalEntries.map((e) => (e.id === editingId ? target : e));
    } else {
      target = {
        id: `journal-${Date.now()}`,
        body,
        createdAt: now,
        updatedAt: now,
      };
      updated = [target, ...journalEntries];
    }

    setJournalEntries(updated);
    setJournalDraft("");
    await saveJournalEntries(updated);
    if (userId) pushJournalEntries(userId, [target]);
  };

  const handleDeleteJournal = async (entryId: string) => {
    const updated = journalEntries.filter((e) => e.id !== entryId);
    setJournalEntries(updated);
    await saveJournalEntries(updated);
    if (userId) deleteRemoteJournalEntry(userId, entryId);
  };

  const handleDiscussJournal = (body: string) => {
    const snippet = body.length > 260 ? `${body.slice(0, 260)}…` : body;
    setInput(`I just wrote this in my journal and wanted to talk it through:\n\n${snippet}`);
    navigate("chat");
  };

  const handleSyncNow = async () => {
    if (!userId || syncing) return;
    setSyncing(true);
    try {
      await Promise.all([
        flushSyncQueue(userId),
        syncMoodsToBackend(userId, moodEntries),
        pushJournalEntries(userId, journalEntries),
      ]);
      getSyncQueueCount().then((cnt) => setPendingSyncCount(cnt));
      const health = await checkBackendHealth();
      setBackendHealth(health);
      if (health.online) {
        const [res, mergedMemories, remoteJournal, usage] = await Promise.all([
          fetchBackendInsights(userId),
          fetchRemoteMemories(userId),
          fetchRemoteJournal(userId),
          fetchUserStorageUsage(userId),
        ]);
        if (res) setInsights(res);
        if (mergedMemories) setMemories(mergedMemories);
        if (usage) setStorageUsage(usage);
        if (remoteJournal) {
          const merged = mergeJournalEntries(journalEntries, remoteJournal);
          setJournalEntries(merged);
          await saveJournalEntries(merged);
        }
      }
    } finally {
      setSyncing(false);
    }
  };

  const handleStartChatWithPrompt = (prompt: string) => {
    setInput(prompt);
    navigate("chat");
  };

  const handleSend = async () => {
    const text = input.trim();
    if (!text || thinking || !userId) return;
    const uid = userId;

    const now = new Date().toISOString();
    const userMsg: StoredMessage = {
      id: Date.now().toString(),
      role: "user",
      content: text,
      timestamp: now,
    };

    const withUser = [...messages, userMsg];
    setMessages(withUser);
    setInput("");
    setThinking(true);
    setStreamingText("");
    streamBufferRef.current = "";

    flushTimerRef.current = setInterval(() => {
      if (streamBufferRef.current) {
        setStreamingText(streamBufferRef.current);
      }
    }, 50);

    try {
      const history = withUser
        .filter((m) => !m.isCrisis)
        .map((m) => ({ role: m.role, content: m.content }));

      const sendViaServer = () => sendMessageToServer(uid, text, persona);
      const sendViaLocal = () =>
        sendMessageLocal(
          uid,
          text,
          history.slice(0, -1),
          (token) => {
            streamBufferRef.current += token;
          },
          persona,
        );

      // Smart fallback: if the preferred engine fails, quietly try the other one.
      let res: Awaited<ReturnType<typeof sendViaServer>> | Awaited<ReturnType<typeof sendViaLocal>>;
      if (effectiveEngineMode === "server") {
        try {
          res = await sendViaServer();
        } catch (serverErr) {
          if (!localModelReady) throw serverErr;
          streamBufferRef.current = "";
          res = await sendViaLocal();
        }
      } else {
        try {
          res = await sendViaLocal();
        } catch (localErr) {
          streamBufferRef.current = "";
          try {
            res = await sendViaServer();
          } catch {
            throw localErr;
          }
        }
      }

      if (flushTimerRef.current) clearInterval(flushTimerRef.current);

      const finalBot: StoredMessage = {
        id: (Date.now() + 1).toString(),
        role: "assistant",
        content: res.reply,
        timestamp: new Date().toISOString(),
        isCrisis: res.is_crisis,
        resources:
          "resources" in res && Array.isArray(res.resources)
            ? res.resources
            : undefined,
      };

      const finalMessages = [...withUser, finalBot];
      setStreamingText("");
      setMessages(finalMessages);
      await saveLocalHistory(finalMessages);
      getSyncQueueCount().then((cnt) => setPendingSyncCount(cnt));
    } catch (err) {
      if (flushTimerRef.current) clearInterval(flushTimerRef.current);
      console.error("Inference error:", err);
      setStreamingText("");
      setMessages((prev) => [
        ...prev,
        {
          id: (Date.now() + 1).toString(),
          role: "assistant",
          content: "Something went wrong generating a reply. Try sending that again.",
          timestamp: new Date().toISOString(),
        },
      ]);
    } finally {
      setThinking(false);
    }
  };

  // Keep OS local notifications (daily prompt + pattern-aware smart nudges) synced
  useEffect(() => {
    if (!authChecked || !profileChecked) return;
    syncLocalNotifications({
      reminderPrefs,
      moodEntries,
      events: anticipatedEvents,
      requestPermission: false,
    }).catch(() => {});
  }, [authChecked, profileChecked, reminderPrefs, moodEntries, anticipatedEvents]);

  // Register Expo Push Token + check admin broadcast inbox on boot & foreground
  useEffect(() => {
    if (!userId || !authChecked) return;
    let cancelled = false;
    const syncRemoteNotifications = async () => {
      try {
        const token = await registerForExpoPushToken(
          "0fa7e56c-46be-45b0-a517-b1195fd5d5a2",
        );
        if (token && !cancelled) {
          registerPushToken(userId, token, Platform.OS).catch(() => {});
        }
        const [inbox, seen] = await Promise.all([
          fetchNotificationInbox(userId),
          loadSeenAnnouncementIds(),
        ]);
        if (cancelled) return;
        const newestUnseen = inbox.find((item) => !seen.includes(item.id));
        if (newestUnseen) {
          setAdminAnnouncement(newestUnseen);
          deliverImmediateLocalNotification(
            newestUnseen.title,
            newestUnseen.body,
          ).catch(() => {});
        }
      } catch {}
    };
    syncRemoteNotifications();
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") syncRemoteNotifications();
    });
    return () => {
      cancelled = true;
      sub.remove();
    };
  }, [userId, authChecked]);

  // Support quick-vent deep link (e.g. aira://quick-vent from lock-screen shortcut)
  useEffect(() => {
    const handleUrl = (url: string | null | undefined) => {
      if (!url) return;
      if (url.toLowerCase().includes("quick-vent")) {
        setQuickVentFromLock(appLocked);
        setShowQuickVent(true);
      }
    };
    Linking.getInitialURL().then(handleUrl).catch(() => {});
    const sub = Linking.addEventListener("url", (e) => handleUrl(e.url));
    return () => sub.remove();
  }, [appLocked]);

  const handleVoiceMessage = async (spokenText: string): Promise<string> => {
    if (!userId) return "Sign in or wait a moment for Aira to finish starting up.";
    const uid = userId;
    const now = new Date().toISOString();
    const userMsg: StoredMessage = {
      id: Date.now().toString(),
      role: "user",
      content: spokenText,
      timestamp: now,
    };
    const withUser = [...messages, userMsg];
    setMessages(withUser);
    const history = withUser
      .filter((m) => !m.isCrisis)
      .map((m) => ({ role: m.role, content: m.content }));

    const sendViaServer = () => sendMessageToServer(uid, spokenText, persona);
    const sendViaLocal = () =>
      sendMessageLocal(uid, spokenText, history.slice(0, -1), () => {}, persona);

    let res: Awaited<ReturnType<typeof sendViaServer>> | Awaited<ReturnType<typeof sendViaLocal>>;
    if (effectiveEngineMode === "server") {
      try {
        res = await sendViaServer();
      } catch (e) {
        if (!localModelReady) throw e;
        res = await sendViaLocal();
      }
    } else {
      try {
        res = await sendViaLocal();
      } catch (e) {
        try {
          res = await sendViaServer();
        } catch {
          throw e;
        }
      }
    }

    const botMsg: StoredMessage = {
      id: (Date.now() + 1).toString(),
      role: "assistant",
      content: res.reply,
      timestamp: new Date().toISOString(),
      isCrisis: res.is_crisis,
      resources:
        "resources" in res && Array.isArray(res.resources)
          ? res.resources
          : undefined,
    };
    const finalMsgs = [...withUser, botMsg];
    setMessages(finalMsgs);
    await saveLocalHistory(finalMsgs);
    return res.reply;
  };

  const parsedTrustedContacts = parseTrustedContacts(
    safetyPlan?.trustedContacts ?? "",
  ).filter((c) => Boolean(c.phone));

  const activeProactiveNudge = computeProactiveNudge({
    reminderPrefs,
    moodEntries,
    events: anticipatedEvents,
  });
  const visibleProactiveNudge =
    activeProactiveNudge && activeProactiveNudge.id !== dismissedNudgeId
      ? activeProactiveNudge
      : null;

  const openResource = (contact: string) => {
    if (contact.startsWith("http")) {
      Linking.openURL(contact);
    } else {
      const num = contact.split("/")[0].replace(/[^+\d]/g, "");
      Linking.openURL(`tel:${num}`);
    }
  };

  const bootReady = authChecked && profileChecked;
  const needsAuth = bootReady && !authSession && !guestMode;
  const needsModelSelection =
    bootReady &&
    !needsAuth &&
    (pickingModel ||
      (!editingProfile &&
        !userProfile?.onboardingCompleted &&
        !modelChoiceDone &&
        !localModelReady &&
        modelStatus !== "downloading" &&
        modelStatus !== "loading"));
  const needsOnboarding =
    bootReady &&
    !needsAuth &&
    !needsModelSelection &&
    (editingProfile || !userProfile?.onboardingCompleted);

  const showProfileSetupPrompt = needsProfileSetupPrompt(userProfile);
  return (
    <View style={[styles.container, { backgroundColor: theme.bg }]}>
      {!bootReady ? null : needsAuth ? (
        <SafeAreaView
          style={[styles.container, { backgroundColor: theme.bg, paddingTop: topInset }]}
        >
          <StatusBar barStyle={isDark ? "light-content" : "dark-content"} />
          <AuthScreen
            theme={theme}
            horizontalPad={horizontalPad}
            isWide={isWide}
            onAuthenticated={handleAuthenticated}
            onContinueAsGuest={() => setGuestMode(true)}
          />
        </SafeAreaView>
      ) : needsModelSelection ? (
        <SafeAreaView
          style={[styles.container, { backgroundColor: theme.bg, paddingTop: topInset }]}
        >
          <StatusBar barStyle={isDark ? "light-content" : "dark-content"} />
          <ModelSelectionScreen
            theme={theme}
            horizontalPad={horizontalPad}
            isWide={isWide}
            manifest={serverManifest}
            loadingManifest={loadingManifest}
            installedVersion={installedModelVersion}
            localModelReady={localModelReady}
            isSwitching={pickingModel}
            onRefreshManifest={handleRefreshManifest}
            onStartDownloadAndContinue={handleSelectAndDownloadModel}
            onUseCloudOnly={handleUseCloudOnly}
            onCancel={pickingModel ? () => setPickingModel(false) : undefined}
          />
        </SafeAreaView>
      ) : needsOnboarding ? (
        <SafeAreaView
          style={[styles.container, { backgroundColor: theme.bg, paddingTop: topInset }]}
        >
          <StatusBar barStyle={isDark ? "light-content" : "dark-content"} />
          <OnboardingScreen
            theme={theme}
            horizontalPad={horizontalPad}
            isWide={isWide}
            initialProfile={userProfile}
            defaultName={authSession?.user.display_name || ""}
            isEditing={editingProfile}
            modelStatus={modelStatus}
            downloadProgress={progress}
            downloadProgressInfo={progressInfo}
            targetModelVersion={downloadingVersion}
            pausedDownloadPercent={pausedDownloadPercent}
            onResumeModelDownload={() => handleDownloadModel(downloadingVersion)}
            onPauseModelDownload={handlePauseModelDownload}
            onComplete={handleCompleteOnboarding}
            onSkip={handleSkipOnboarding}
          />
        </SafeAreaView>
      ) : (
        <SafeAreaView
          style={[
            styles.container,
            {
              backgroundColor: theme.bg,
              paddingTop: topInset,
              flexDirection: useSideRail ? "row" : "column",
            },
          ]}
        >
          <StatusBar barStyle={isDark ? "light-content" : "dark-content"} />

          {useSideRail && (
            <TabBar
              activeTab={activeTab}
              onSelectTab={(tab) => navigate(tab)}
              theme={theme}
              maxWidth={maxWidth}
              variant="rail"
              expandedRail={isDesktop}
            />
          )}

          <View style={{ flex: 1 }}>
            <ScreenView active={activeTab === "home"} mounted={visitedTabs.home}>
              <HomeScreen
                theme={theme}
                horizontalPad={horizontalPad}
                maxWidth={maxWidth}
                isCompact={isCompact}
                isTablet={isTablet}
                userName={userProfile?.preferredName || authSession?.user.display_name}
                showProfileSetupPrompt={showProfileSetupPrompt}
                onOpenProfileSetup={() => setEditingProfile(true)}
                showCheckInReminder={isReminderDueToday(
                  reminderPrefs,
                  moodEntries.some(
                    (m) => new Date(m.timestamp).toDateString() === new Date().toDateString(),
                  ),
                )}
                reminderSlotLabel={
                  REMINDER_SLOTS.find((s) => s.id === reminderPrefs.slot)?.label ?? "Evening"
                }
                onDismissReminder={() => {
                  const next = { ...reminderPrefs, dismissedDate: getTodayKey() };
                  setReminderPrefs(next);
                  saveReminderPrefs(next).catch(() => {});
                }}
                proactiveNudge={visibleProactiveNudge}
                onDismissProactiveNudge={() => {
                  if (visibleProactiveNudge) {
                    setDismissedNudgeId(visibleProactiveNudge.id);
                  }
                }}
                adminAnnouncement={adminAnnouncement}
                onDismissAdminAnnouncement={() => {
                  if (adminAnnouncement) {
                    markAnnouncementSeen(adminAnnouncement.id).catch(() => {});
                    setAdminAnnouncement(null);
                  }
                }}
                messages={messages}
                moodEntries={moodEntries}
                journalEntries={journalEntries}
                streakDays={insights?.streak_days ?? 0}
                engineMode={effectiveEngineMode}
                modelStatus={modelStatus}
                downloadProgress={progress}
                availableModelUpdate={availableModelUpdate}
                onDownloadModel={() => handleDownloadModel()}
                onSelectMood={handleSelectMood}
                onStartChatWithPrompt={handleStartChatWithPrompt}
                onOpenChat={() => navigate("chat")}
                onOpenVoiceMode={() => setShowVoiceMode(true)}
                onOpenQuickVent={() => {
                  setQuickVentFromLock(false);
                  setShowQuickVent(true);
                }}
                onOpenCalendarEvents={() => setShowCalendarModal(true)}
                onOpenSessionPrep={() => setShowSessionPrep(true)}
                onOpenWellness={(page) => {
                  if (page) setWellnessLink({ page, nonce: Date.now() });
                  navigate("wellness");
                }}
                onOpenJournal={() => navigate("journal")}
                userProfile={userProfile}
                onOpenHistory={() => navigate("chat", "history")}
                onOpenSettings={() => navigate("settings")}
              />
            </ScreenView>

            <ScreenView
              active={activeTab === "chat" && !showChatHistory}
              mounted={visitedTabs.chat}
            >
              <ChatScreen
                theme={theme}
                horizontalPad={horizontalPad}
                maxWidth={maxWidth}
                maxBubbleWidth={maxBubbleWidth}
                isLandscape={isLandscape}
                engineMode={effectiveEngineMode}
                modelStatus={modelStatus}
                downloadProgress={progress}
                messages={messages}
                input={input}
                onChangeInput={setInput}
                thinking={thinking}
                streamingText={streamingText}
                onSend={handleSend}
                onClearChat={handleStartNewChat}
                onOpenHistory={() => navigate("chat", "history")}
                onOpenVoiceMode={() => setShowVoiceMode(true)}
                trustedContacts={parsedTrustedContacts}
                onOpenResource={openResource}
              />
            </ScreenView>

            {showChatHistory && (
              <ScreenView active={showChatHistory} mounted={showChatHistory}>
                <HistoryScreen
                  theme={theme}
                  horizontalPad={horizontalPad}
                  maxWidth={maxWidth}
                  currentMessages={messages}
                  sessions={sessions}
                  restoring={restoringHistory}
                  onOpenCurrentChat={() => goBack()}
                  onStartNewChat={handleStartNewChat}
                  onResumeSession={handleResumeSession}
                  onDeleteSession={handleDeleteSession}
                  onRestoreFromServer={handleRestoreFromServer}
                />
              </ScreenView>
            )}

            <ScreenView active={activeTab === "journal"} mounted={visitedTabs.journal}>
              <JournalScreen
                theme={theme}
                horizontalPad={horizontalPad}
                maxWidth={maxWidth}
                entries={journalEntries}
                draft={journalDraft}
                onChangeDraft={setJournalDraft}
                onSave={handleSaveJournal}
                onDelete={handleDeleteJournal}
                onTalkAbout={handleDiscussJournal}
              />
            </ScreenView>

            <ScreenView active={activeTab === "wellness"} mounted={visitedTabs.wellness}>
              <WellnessScreen
                deepLink={wellnessLink}
                theme={theme}
                horizontalPad={horizontalPad}
                maxWidth={maxWidth}
                isCompact={isCompact}
                isTablet={isTablet}
                moodEntries={moodEntries}
                journalEntries={journalEntries}
                memories={memories}
                insights={insights}
                weeklyDigest={buildWeeklyDigest({
                  moodEntries,
                  journalEntries,
                  messages,
                  sessions,
                  memories,
                })}
                safetyPlan={safetyPlan}
                onSaveSafetyPlan={handleSaveSafetyPlan}
                onSaveToJournal={(body) => handleSaveJournal(body, null)}
                onRefreshInsights={handleRefreshInsights}
                onAddMemory={handleAddMemory}
                onUpdateMemory={handleUpdateMemory}
                onDeleteMemory={handleDeleteMemory}
                onOpenResource={openResource}
                onStartChatWithPrompt={handleStartChatWithPrompt}
                onOpenSessionPrep={() => setShowSessionPrep(true)}
                onOpenCalendarEvents={() => setShowCalendarModal(true)}
              />
            </ScreenView>

            <ScreenView active={activeTab === "settings"} mounted={visitedTabs.settings}>
              <SettingsScreen
                theme={theme}
                horizontalPad={horizontalPad}
                maxWidth={maxWidth}
                themeMode={themeMode}
                onChangeThemeMode={setThemeMode}
                engineMode={engineMode}
                onChangeEngineMode={handleChangeEngineMode}
                persona={persona}
                onChangePersona={handleChangePersona}
                authUser={authSession?.user ?? null}
                userProfile={userProfile}
                needsProfileSetup={showProfileSetupPrompt}
                onEditProfile={() => setEditingProfile(true)}
                onOpenAuth={() => setGuestMode(false)}
                onSignOut={handleSignOut}
                onUpdateDisplayName={handleUpdateDisplayName}
                onChangePassword={handleChangePassword}
                onExportData={handleExportUserData}
                onExportEncryptedBackup={handleExportEncryptedBackup}
                onRestoreData={handleRestoreUserData}
                onDeleteAccount={handleDeleteAccount}
                modelStatus={modelStatus}
                downloadProgress={progress}
                installedModelVersion={installedModelVersion}
                availableModelUpdate={availableModelUpdate}
                onDownloadModel={() => handleDownloadModel()}
                onOpenModelPicker={() => {
                  handleRefreshManifest();
                  setPickingModel(true);
                }}
                onPauseDownload={handlePauseModelDownload}
                localModelReady={localModelReady}
                modelSizeMB={modelSizeMB}
                userId={userId}
                messageCount={messages.length}
                moodCount={moodEntries.length}
                memoryCount={memories.length}
                storageUsage={
                  storageUsage ??
                  estimateLocalStorageUsage({
                    userId: userId ?? "local",
                    messages,
                    sessions,
                    journalEntries,
                    moodEntries,
                    memories,
                    profile: userProfile,
                  })
                }
                storageIsEstimate={!storageUsage}
                backendHealth={backendHealth}
                syncing={syncing}
                pendingSyncCount={pendingSyncCount}
                onSyncNow={handleSyncNow}
                onClearChat={handleClearChat}
                onClearMoods={handleClearMoods}
                onClearMemories={handleClearMemories}
                appLockEnabled={appLockEnabled}
                onOpenPinSetup={() => setSettingUpPin(true)}
                onDisableAppLock={async () => {
                  await disableAppLock();
                  setAppLockEnabled(false);
                  setAppLocked(false);
                }}
                reminderPrefs={reminderPrefs}
                onChangeReminderPrefs={(next) => {
                  setReminderPrefs(next);
                  saveReminderPrefs(next).catch(() => {});
                  const turningOn =
                    (next.enabled && !reminderPrefs.enabled) ||
                    (next.smartNudgesEnabled !== false &&
                      reminderPrefs.smartNudgesEnabled === false) ||
                    next.slot !== reminderPrefs.slot;
                  syncLocalNotifications({
                    reminderPrefs: next,
                    moodEntries,
                    events: anticipatedEvents,
                    requestPermission: turningOn,
                  })
                    .then((res) => {
                      if (!turningOn) return;
                      if (res.status === "denied") {
                        Alert.alert(
                          "Notifications Blocked",
                          "Allow notifications for Aira in your phone's Settings so gentle daily prompts and smart nudges can arrive.",
                        );
                      } else if (res.status === "unavailable") {
                        Alert.alert(
                          "Rebuild Needed for OS Notifications",
                          "In-app nudges are active now. Rebuild your dev client once (eas build --profile development) to enable background OS notifications.",
                        );
                      }
                    })
                    .catch(() => {});
                }}
                onSendTestNotification={async () => {
                  const res = await sendTestNotificationNow();
                  if (res === "sent") {
                    Alert.alert(
                      "Test Scheduled",
                      "A sample Aira notification will arrive in 2 seconds.",
                    );
                  } else if (res === "denied") {
                    Alert.alert(
                      "Permission Denied",
                      "Please allow notifications for Aira in your phone Settings.",
                    );
                  } else {
                    Alert.alert(
                      "Rebuild Needed",
                      "expo-notifications was just added to this project. Rebuild your dev client once (eas build --profile development or npx expo run:android) to deliver OS notifications.",
                    );
                  }
                }}
              />
            </ScreenView>
          </View>

          {!useSideRail && (
            <TabBar
              activeTab={activeTab}
              onSelectTab={(tab) => navigate(tab)}
              theme={theme}
              maxWidth={maxWidth}
              compactVertical={compactVertical}
            />
          )}
        </SafeAreaView>
      )}

      {appLocked && !showSplash && (
        <AppLockOverlay
          mode="unlock"
          theme={theme}
          onVerifyPin={async (pin) => {
            const ok = await verifyAppLockPin(pin);
            if (ok) setAppLocked(false);
            return ok;
          }}
          onOpenQuickVent={() => {
            setQuickVentFromLock(true);
            setShowQuickVent(true);
          }}
        />
      )}

      <VoiceModeModal
        visible={showVoiceMode}
        theme={theme}
        onClose={() => setShowVoiceMode(false)}
        onSendVoiceMessage={handleVoiceMessage}
      />

      <QuickVentModal
        visible={showQuickVent}
        theme={theme}
        fromLockScreen={quickVentFromLock}
        onClose={() => setShowQuickVent(false)}
        onSaveVent={async (text) => {
          await handleSaveJournal(text, null);
        }}
      />

      <CalendarAnticipationModal
        visible={showCalendarModal}
        theme={theme}
        events={anticipatedEvents}
        onClose={() => setShowCalendarModal(false)}
        onSaveEvents={async (next) => {
          setAnticipatedEvents(next);
          if (userId) await saveAnticipatedEvents(userId, next);
        }}
      />

      <SessionPrepModal
        visible={showSessionPrep}
        theme={theme}
        profile={userProfile}
        moodEntries={moodEntries}
        journalEntries={journalEntries}
        messages={messages}
        onClose={() => setShowSessionPrep(false)}
      />

      {settingUpPin && (
        <AppLockOverlay
          mode="setup"
          theme={theme}
          onSavePin={async (pin) => {
            await setAppLockPin(pin);
            setAppLockEnabled(true);
            setAppLocked(false);
            setSettingUpPin(false);
          }}
          onCancel={() => setSettingUpPin(false)}
        />
      )}

      {showSplash && (
        <SplashScreen
          theme={theme}
          isDark={isDark}
          ready={bootReady}
          onFinish={() => setShowSplash(false)}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
});
