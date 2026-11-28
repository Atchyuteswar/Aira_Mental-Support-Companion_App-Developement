import React, { Component, ReactNode, useEffect, useRef, useState } from "react";
import {
  Linking,
  Platform,
  SafeAreaView,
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
  AiEngineMode,
  BackendHealth,
  BackendInsights,
  checkBackendHealth,
  clearRemoteHistory,
  clearRemoteMoods,
  CompanionMemory,
  CompanionPersona,
  DEFAULT_API_BASE,
  deleteCompanionMemory,
  deleteRemoteJournalEntry,
  fetchBackendInsights,
  fetchModelManifest,
  fetchRemoteHistory,
  fetchRemoteJournal,
  fetchRemoteMemories,
  loadAppPreferences,
  loadLocalMemories,
  pushJournalEntries,
  saveAppPreferences,
  sendMessageToServer,
  setBackendUrl,
  syncMoodsToBackend,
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
  loadChatSessions,
  saveChatSessions,
} from "./src/chatHistoryStorage";
import { TabBar, TabId } from "./src/components/TabBar";
import { getOrCreateDeviceId } from "./src/deviceId";
import {
  JournalEntry,
  loadJournalEntries,
  mergeJournalEntries,
  saveJournalEntries,
} from "./src/journalStorage";
import {
  downloadModel,
  flushSyncQueue,
  loadLocalHistory,
  loadLocalModel,
  saveLocalHistory,
  sendMessageLocal,
  StoredMessage,
  verifyLocalModel,
} from "./src/llm";
import {
  loadMoodEntries,
  MoodEntry,
  MoodId,
  saveMoodEntries,
} from "./src/moodStorage";
import { AuthScreen } from "./src/screens/AuthScreen";
import { ChatScreen } from "./src/screens/ChatScreen";
import { HistoryScreen } from "./src/screens/HistoryScreen";
import { HomeScreen, ModelStatus } from "./src/screens/HomeScreen";
import { JournalScreen } from "./src/screens/JournalScreen";
import { SettingsScreen } from "./src/screens/SettingsScreen";
import { WellnessScreen } from "./src/screens/WellnessScreen";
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

  const [activeTab, setActiveTab] = useState<TabId>("home");
  const [authChecked, setAuthChecked] = useState(false);
  const [authSession, setAuthSession] = useState<AuthSession | null>(null);
  const [guestMode, setGuestMode] = useState(false);

  // Non-blocking background model state (never blocks app launch)
  const [modelStatus, setModelStatus] = useState<ModelStatus>("verifying");
  const [installedModelVersion, setInstalledModelVersion] = useState("v1");
  const [serverActiveModel, setServerActiveModel] =
    useState<ActiveModelInfo | null>(null);
  const [modelSizeMB, setModelSizeMB] = useState<number | null>(null);
  const [progress, setProgress] = useState(0);

  const availableModelUpdate =
    serverActiveModel && serverActiveModel.version !== installedModelVersion
      ? serverActiveModel
      : null;

  // Per-device identity & backend state
  const [deviceId, setDeviceId] = useState<string | null>(null);
  const userId = authSession?.user.id ?? deviceId;
  const localModelReady = modelStatus === "ready";
  const [backendUrlState, setBackendUrlState] = useState(DEFAULT_API_BASE);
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
  const [input, setInput] = useState("");
  const [thinking, setThinking] = useState(false);
  const [streamingText, setStreamingText] = useState("");

  const streamBufferRef = useRef("");
  const flushTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    (async () => {
      const [
        id,
        savedAuth,
        savedMessages,
        savedSessions,
        savedMoods,
        savedMemories,
        savedJournal,
        prefs,
      ] = await Promise.all([
        getOrCreateDeviceId(),
        loadAuthSession(),
        loadLocalHistory(),
        loadChatSessions(),
        loadMoodEntries(),
        loadLocalMemories(),
        loadJournalEntries(),
        loadAppPreferences(),
      ]);

      setDeviceId(id);
      if (savedAuth) setAuthSession(savedAuth);
      if (savedMessages.length > 0) setMessages(savedMessages);
      if (savedSessions.length > 0) setSessions(savedSessions);
      if (savedMoods.length > 0) setMoodEntries(savedMoods);
      if (savedMemories.length > 0) setMemories(savedMemories);
      if (savedJournal.length > 0) setJournalEntries(savedJournal);
      setBackendUrlState(prefs.apiBase);
      setEngineMode(prefs.engineMode);
      setPersona(prefs.persona);
      setAuthChecked(true);

      const effectiveUserId = savedAuth?.user.id ?? id;

      // 1. Background backend check & sync (non-blocking)
      checkBackendHealth().then((health) => {
        setBackendHealth(health);
        if (health.resolvedUrl) setBackendUrlState(health.resolvedUrl);
        if (health.online) {
          flushSyncQueue(effectiveUserId);
          if (savedMoods.length > 0) syncMoodsToBackend(effectiveUserId, savedMoods);
          if (savedJournal.length > 0) pushJournalEntries(effectiveUserId, savedJournal);
          fetchBackendInsights(effectiveUserId).then((res) => {
            if (res) setInsights(res);
          });
          fetchRemoteMemories(effectiveUserId).then((merged) => {
            if (merged) setMemories(merged);
          });
          fetchRemoteJournal(effectiveUserId).then((remote) => {
            if (remote) {
              const merged = mergeJournalEntries(savedJournal, remote);
              setJournalEntries(merged);
              saveJournalEntries(merged);
            }
          });
          fetchModelManifest().then((manifest) => {
            if (manifest?.active_model) {
              setServerActiveModel(manifest.active_model);
            }
          });
        }
      });

      // 2. Background local model verification & loading (non-blocking)
      if (Platform.OS === "web") {
        setModelStatus("not_downloaded");
        return;
      }

      setModelStatus("verifying");
      try {
        const { valid, sizeMB, version } = await verifyLocalModel();
        setInstalledModelVersion(version);
        if (sizeMB > 0) setModelSizeMB(sizeMB);

        if (valid) {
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
    })();
  }, []);

  const handleAuthenticated = async (session: AuthSession) => {
    await saveAuthSession(session);
    setAuthSession(session);
    setGuestMode(false);
    const uid = session.user.id;
    flushSyncQueue(uid);
    if (moodEntries.length > 0) syncMoodsToBackend(uid, moodEntries);
    if (journalEntries.length > 0) pushJournalEntries(uid, journalEntries);
    const [res, mergedMemories, remoteJournal] = await Promise.all([
      fetchBackendInsights(uid),
      fetchRemoteMemories(uid),
      fetchRemoteJournal(uid),
    ]);
    if (res) setInsights(res);
    if (mergedMemories) setMemories(mergedMemories);
    if (remoteJournal) {
      const merged = mergeJournalEntries(journalEntries, remoteJournal);
      setJournalEntries(merged);
      saveJournalEntries(merged);
    }
  };

  const handleSignOut = async () => {
    await clearAuthSession();
    setAuthSession(null);
    setGuestMode(false);
  };

  const handleDownloadModel = async () => {
    if (modelStatus === "downloading") return;
    setModelStatus("downloading");
    setProgress(0);
    try {
      const targetVersion =
        serverActiveModel?.version ?? installedModelVersion ?? "v1";
      const downloadedVersion = await downloadModel(setProgress, targetVersion);
      const { sizeMB } = await verifyLocalModel(downloadedVersion);
      setInstalledModelVersion(downloadedVersion);
      if (sizeMB > 0) setModelSizeMB(sizeMB);
      setModelStatus("loading");
      await loadLocalModel();
      setModelStatus("ready");
    } catch (err) {
      console.error("Download failed:", err);
      setModelStatus("error");
    }
  };

  const handleStartNewChat = async () => {
    if (thinking) return;
    const archived = createSessionFromMessages(messages);
    if (archived) {
      const updated = [archived, ...sessions];
      setSessions(updated);
      await saveChatSessions(updated);
    }
    const fresh = [createWelcomeMessage()];
    setMessages(fresh);
    await saveLocalHistory(fresh);
    setActiveTab("chat");
  };

  const handleClearChat = async () => {
    if (thinking) return;
    const fresh = [createWelcomeMessage()];
    setMessages(fresh);
    setSessions([]);
    await Promise.all([saveLocalHistory(fresh), saveChatSessions([])]);
    if (userId) clearRemoteHistory(userId);
  };

  const handleResumeSession = async (session: ChatSession) => {
    if (thinking) return;
    const remaining = sessions.filter((s) => s.id !== session.id);
    const archivedCurrent = createSessionFromMessages(messages);
    const updatedSessions = archivedCurrent
      ? [archivedCurrent, ...remaining]
      : remaining;

    setSessions(updatedSessions);
    setMessages(session.messages);
    await Promise.all([
      saveChatSessions(updatedSessions),
      saveLocalHistory(session.messages),
    ]);
    setActiveTab("chat");
  };

  const handleDeleteSession = async (sessionId: string) => {
    const updated = sessions.filter((s) => s.id !== sessionId);
    setSessions(updated);
    await saveChatSessions(updated);
  };

  const handleRestoreFromServer = async () => {
    if (!userId || restoringHistory) return;
    setRestoringHistory(true);
    try {
      const remote = await fetchRemoteHistory(userId, 100);
      if (remote && remote.length > 0) {
        const restoredMsgs: StoredMessage[] = remote.map((m) => ({
          id: `remote-${m.id}`,
          role: m.role,
          content: m.content,
          timestamp: m.timestamp,
        }));
        const restoredSession = createSessionFromMessages(restoredMsgs);
        if (restoredSession) {
          const updated = [
            { ...restoredSession, title: `Server Backup (${restoredSession.title})` },
            ...sessions,
          ];
          setSessions(updated);
          await saveChatSessions(updated);
        }
      }
    } finally {
      setRestoringHistory(false);
    }
  };

  const handleSelectMood = async (mood: MoodId, note?: string) => {
    const entry: MoodEntry = {
      id: Date.now().toString(),
      mood,
      note,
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

  const handleDeleteMemory = async (id: string) => {
    if (!userId) return;
    const updated = await deleteCompanionMemory(userId, id);
    setMemories(updated);
  };

  const handleSaveBackendUrl = async (url: string) => {
    const normalized = await setBackendUrl(url);
    setBackendUrlState(normalized);
  };

  const handleTestBackend = async (url: string) => {
    const health = await checkBackendHealth(url);
    setBackendHealth(health);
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
    setActiveTab("chat");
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
      const health = await checkBackendHealth();
      setBackendHealth(health);
      if (health.online) {
        const [res, mergedMemories, remoteJournal] = await Promise.all([
          fetchBackendInsights(userId),
          fetchRemoteMemories(userId),
          fetchRemoteJournal(userId),
        ]);
        if (res) setInsights(res);
        if (mergedMemories) setMemories(mergedMemories);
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
    setActiveTab("chat");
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

      const res =
        effectiveEngineMode === "server"
          ? await sendMessageToServer(uid, text, persona)
          : await sendMessageLocal(
            uid,
            text,
            history.slice(0, -1),
            (token) => {
              streamBufferRef.current += token;
            },
            persona,
          );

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

  const openResource = (contact: string) => {
    if (contact.startsWith("http")) {
      Linking.openURL(contact);
    } else {
      const num = contact.split("/")[0].replace(/[^+\d]/g, "");
      Linking.openURL(`tel:${num}`);
    }
  };

  // --- Auth Screen (shown only if not signed in and not in guest mode) ---
  if (authChecked && !authSession && !guestMode) {
    return (
      <SafeAreaView
        style={[styles.container, { backgroundColor: theme.bg, paddingTop: topInset }]}
      >
        <StatusBar barStyle={isDark ? "light-content" : "dark-content"} />
        <AuthScreen
          theme={theme}
          horizontalPad={horizontalPad}
          isWide={isWide}
          backendUrl={backendUrlState}
          onSaveBackendUrl={handleSaveBackendUrl}
          onAuthenticated={handleAuthenticated}
          onContinueAsGuest={() => setGuestMode(true)}
        />
      </SafeAreaView>
    );
  }

  // --- Main Multi-Page App (opens immediately; model verifies in background) ---
  return (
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
          onSelectTab={setActiveTab}
          theme={theme}
          maxWidth={maxWidth}
          variant="rail"
          expandedRail={isDesktop}
        />
      )}

      <View style={{ flex: 1 }}>
        {activeTab === "home" && (
          <HomeScreen
            theme={theme}
            horizontalPad={horizontalPad}
            maxWidth={maxWidth}
            isCompact={isCompact}
            isTablet={isTablet}
            messages={messages}
            moodEntries={moodEntries}
            streakDays={insights?.streak_days ?? 0}
            engineMode={effectiveEngineMode}
            modelStatus={modelStatus}
            downloadProgress={progress}
            availableModelUpdate={availableModelUpdate}
            onDownloadModel={handleDownloadModel}
            onSelectMood={handleSelectMood}
            onStartChatWithPrompt={handleStartChatWithPrompt}
            onOpenChat={() => setActiveTab("chat")}
            onOpenWellness={() => setActiveTab("wellness")}
          />
        )}

        {activeTab === "chat" && (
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
            onOpenResource={openResource}
          />
        )}

        {activeTab === "journal" && (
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
        )}

        {activeTab === "history" && (
          <HistoryScreen
            theme={theme}
            horizontalPad={horizontalPad}
            maxWidth={maxWidth}
            currentMessages={messages}
            sessions={sessions}
            restoring={restoringHistory}
            onOpenCurrentChat={() => setActiveTab("chat")}
            onStartNewChat={handleStartNewChat}
            onResumeSession={handleResumeSession}
            onDeleteSession={handleDeleteSession}
            onRestoreFromServer={handleRestoreFromServer}
          />
        )}

        {activeTab === "wellness" && (
          <WellnessScreen
            theme={theme}
            horizontalPad={horizontalPad}
            maxWidth={maxWidth}
            isCompact={isCompact}
            isTablet={isTablet}
            moodEntries={moodEntries}
            memories={memories}
            insights={insights}
            onRefreshInsights={handleRefreshInsights}
            onAddMemory={handleAddMemory}
            onDeleteMemory={handleDeleteMemory}
            onOpenResource={openResource}
          />
        )}

        {activeTab === "settings" && (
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
            onOpenAuth={() => setGuestMode(false)}
            onSignOut={handleSignOut}
            modelStatus={modelStatus}
            downloadProgress={progress}
            installedModelVersion={installedModelVersion}
            availableModelUpdate={availableModelUpdate}
            onDownloadModel={handleDownloadModel}
            localModelReady={localModelReady}
            modelSizeMB={modelSizeMB}
            userId={userId}
            messageCount={messages.length}
            moodCount={moodEntries.length}
            backendUrl={backendUrlState}
            backendHealth={backendHealth}
            syncing={syncing}
            onSaveBackendUrl={handleSaveBackendUrl}
            onTestBackend={handleTestBackend}
            onSyncNow={handleSyncNow}
            onClearChat={handleClearChat}
            onClearMoods={handleClearMoods}
          />
        )}
      </View>

      {!useSideRail && (
        <TabBar
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          theme={theme}
          maxWidth={maxWidth}
          compactVertical={compactVertical}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  logoOrb: {
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: "center",
    alignItems: "center",
  },
  logoCore: {
    width: 18,
    height: 18,
    borderRadius: 9,
  },
  setupScroll: {
    flexGrow: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 24,
  },
  setupCard: {
    width: "100%",
    padding: 26,
    borderRadius: 32,
    borderWidth: 1,
    gap: 12,
  },
  title: { fontSize: 24, fontWeight: "700", letterSpacing: -0.4, marginTop: 4 },
  subtitle: { fontSize: 14.5, lineHeight: 21 },
  tokenInput: {
    padding: 15,
    borderRadius: 18,
    borderWidth: 1,
    fontSize: 14.5,
    marginTop: 8,
  },
  primaryBtn: {
    padding: 16,
    borderRadius: 22,
    alignItems: "center",
    marginTop: 6,
  },
  primaryBtnText: { color: "#FFFFFF", fontWeight: "700", fontSize: 15.5 },
  progressTrack: { height: 10, borderRadius: 99, overflow: "hidden" },
  progressFill: { height: "100%", borderRadius: 99 },
  progressText: { textAlign: "center", marginTop: 10, fontSize: 13.5, fontWeight: "500" },
});
