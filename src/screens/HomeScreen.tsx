import React, { useState } from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { ActiveModelInfo, AiEngineMode } from "../api";
import { FadeInView, ScalePressable } from "../components/Motion";
import { StoredMessage } from "../llm";
import {
  MOOD_OPTIONS,
  MOOD_TRIGGER_TAGS,
  MoodEntry,
  MoodId,
} from "../moodStorage";
import { AppTheme } from "../theme";
import type { UserProfile } from "../profileStorage";
import type { WellnessSubPage } from "./WellnessScreen";
import { fonts, useTypography } from "../typography";

export type ModelStatus =
  | "verifying"
  | "loading"
  | "ready"
  | "not_downloaded"
  | "downloading"
  | "error";

type StarterCard = {
  id: string;
  tag: string;
  title: string;
  prompt: string;
};

const STARTERS: StarterCard[] = [
  {
    id: "unpack",
    tag: "Reflect",
    title: "Unpack my day",
    prompt: "Can I unpack how my day went with you?",
  },
  {
    id: "calm",
    tag: "Ground",
    title: "Slow racing thoughts",
    prompt:
      "My mind is racing a bit right now. Can you help me slow down and ground myself?",
  },
  {
    id: "gratitude",
    tag: "Notice",
    title: "Find small wins",
    prompt:
      "Help me notice one or two small wins from today, even if the day felt tough.",
  },
  {
    id: "vent",
    tag: "Listen",
    title: "Just listen",
    prompt:
      "I just need to vent for a minute without trying to fix anything yet.",
  },
];

const DAILY_PROMPTS = [
  "What's taking up the most space in your head right now?",
  "What happened today that you haven't said out loud yet?",
  "What's one thing you'd rather not deal with this week?",
  "What went better than you expected recently?",
];

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export function HomeScreen({
  theme,
  horizontalPad,
  maxWidth,
  isCompact = false,
  isTablet = false,
  userName,
  showProfileSetupPrompt = false,
  onOpenProfileSetup,
  showCheckInReminder = false,
  reminderSlotLabel,
  onDismissReminder,
  messages,
  moodEntries,
  streakDays,
  engineMode,
  modelStatus,
  downloadProgress,
  availableModelUpdate,
  onDownloadModel,
  onSelectMood,
  onStartChatWithPrompt,
  onOpenChat,
  onOpenWellness,
  onOpenJournal,
  onOpenHistory,
  onOpenSettings,
  userProfile,
}: {
  theme: AppTheme;
  horizontalPad: number;
  maxWidth: number | `${number}%`;
  isCompact?: boolean;
  isTablet?: boolean;
  userName?: string;
  showProfileSetupPrompt?: boolean;
  onOpenProfileSetup?: () => void;
  showCheckInReminder?: boolean;
  reminderSlotLabel?: string;
  onDismissReminder?: () => void;
  messages: StoredMessage[];
  moodEntries: MoodEntry[];
  streakDays: number;
  engineMode: AiEngineMode;
  modelStatus: ModelStatus;
  downloadProgress: number;
  availableModelUpdate: ActiveModelInfo | null;
  onDownloadModel: () => void;
  onSelectMood: (mood: MoodId, note?: string, tags?: string[]) => void;
  onStartChatWithPrompt: (prompt: string) => void;
  onOpenChat: () => void;
  onOpenWellness: (page?: WellnessSubPage) => void;
  onOpenJournal?: () => void;
  onOpenHistory?: () => void;
  onOpenSettings?: () => void;
  userProfile?: UserProfile | null;
}) {
  const typo = useTypography();
  const [moodNote, setMoodNote] = useState("");
  const [selectedTags, setSelectedTags] = useState<string[]>([]);

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag],
    );
  };
  const now = new Date();
  const dateString = now.toLocaleDateString([], {
    weekday: "long",
    month: "short",
    day: "numeric",
  });
  const todayStr = now.toDateString();
  const latestTodayMood = moodEntries.find(
    (entry) => new Date(entry.timestamp).toDateString() === todayStr,
  );
  const selectedMoodOption = MOOD_OPTIONS.find(
    (m) => m.id === latestTodayMood?.mood,
  );

  const weekDays = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    const key = d.toDateString();
    const entry = moodEntries.find(
      (e) => new Date(e.timestamp).toDateString() === key,
    );
    return {
      key,
      label: d.toLocaleDateString([], { weekday: "narrow" }),
      isToday: i === 6,
      color: entry
        ? MOOD_OPTIONS.find((m) => m.id === entry.mood)?.color
        : undefined,
    };
  });
  const weekCheckins = weekDays.filter((d) => d.color).length;
  const userMessageCount = messages.filter((m) => m.role === "user").length;

  const shortcuts: {
    id: string;
    glyph: string;
    label: string;
    hint: string;
    onPress?: () => void;
  }[] = [
    {
      id: "journal",
      glyph: "✎",
      label: "Journal",
      hint: "Write it out",
      onPress: onOpenJournal,
    },
    {
      id: "calm",
      glyph: "◌",
      label: "Breathe",
      hint: "Calm tools",
      onPress: () => onOpenWellness("breathing"),
    },
    {
      id: "insights",
      glyph: "▤",
      label: "Insights",
      hint: "Mood patterns",
      onPress: () => onOpenWellness("moods"),
    },
    {
      id: "history",
      glyph: "⟲",
      label: "History",
      hint: "Past chats",
      onPress: onOpenHistory,
    },
    {
      id: "safety",
      glyph: "♡",
      label: "Safety plan",
      hint: "Helplines",
      onPress: () => onOpenWellness("safetyplan"),
    },
    {
      id: "settings",
      glyph: "⚙",
      label: "Settings",
      hint: "Make it yours",
      onPress: onOpenSettings,
    },
  ];

  const lastMessage = messages[messages.length - 1];
  const dayPrompt = DAILY_PROMPTS[now.getDate() % DAILY_PROMPTS.length];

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
      <View style={{ width: "100%", maxWidth, gap: 22 }}>
        {/* Editorial Header */}
        <FadeInView delay={0} distance={10} style={styles.headerBlock}>
          <View style={styles.metaRow}>
            <Text
              style={[typo.sectionLabel, { color: theme.muted, flexShrink: 1 }]}
              numberOfLines={1}
              maxFontSizeMultiplier={1.2}
            >
              {dateString.toUpperCase()}
            </Text>
            <View style={styles.statusInline}>
              <View style={[styles.dot, { backgroundColor: theme.success }]} />
              <Text
                style={[
                  typo.caption,
                  { fontFamily: fonts.sansMedium, color: theme.muted },
                ]}
                numberOfLines={1}
                maxFontSizeMultiplier={1.2}
              >
                {engineMode === "server" ? "Home Server" : "On-Device"}
                {streakDays > 0 ? ` · ${streakDays}d streak` : ""}
              </Text>
            </View>
          </View>
          <Text
            style={[
              typo.pageTitle,
              {
                color: theme.text,
                fontSize: typo.scale(isCompact ? 27 : isTablet ? 34 : 31),
                lineHeight: Math.round(
                  typo.scale(isCompact ? 27 : isTablet ? 34 : 31) * 1.18,
                ),
              },
            ]}
            maxFontSizeMultiplier={1.25}
          >
            {userName?.trim()
              ? `${getGreeting()}, ${userName.trim()}.`
              : `${getGreeting()}.`}
          </Text>
        </FadeInView>

        {/* Gentle Daily Check-in Reminder Banner */}
        {showCheckInReminder && (
          <FadeInView delay={25} distance={10}>
            <View
              style={[
                styles.modelBanner,
                {
                  backgroundColor: theme.surface,
                  borderColor: `${theme.accent}60`,
                },
              ]}
            >
              <View
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: 4,
                  backgroundColor: theme.accent,
                }}
              />
              <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                <Text
                  style={[
                    typo.rowTitle,
                    { color: theme.text, fontSize: typo.scale(13.5) },
                  ]}
                >
                  {reminderSlotLabel
                    ? `${reminderSlotLabel} check-in reminder`
                    : "Gentle check-in reminder"}
                </Text>
                <Text style={[typo.caption, { color: theme.muted }]}>
                  Take 10 seconds below to log how you&apos;re feeling today.
                </Text>
              </View>
              {onDismissReminder && (
                <TouchableOpacity
                  activeOpacity={0.75}
                  onPress={onDismissReminder}
                  style={[
                    styles.bannerBtn,
                    { backgroundColor: theme.surfaceAlt },
                  ]}
                >
                  <Text style={[typo.pill, { color: theme.muted }]}>Later</Text>
                </TouchableOpacity>
              )}
            </View>
          </FadeInView>
        )}

        {/* Profile setup reminder banner when onboarding was skipped */}
        {showProfileSetupPrompt && onOpenProfileSetup && (
          <FadeInView delay={30} distance={10}>
            <View
              style={[
                styles.modelBanner,
                {
                  backgroundColor: theme.surface,
                  borderColor: `${theme.warm}70`,
                },
              ]}
            >
              <View
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: 4,
                  backgroundColor: theme.warm,
                }}
              />
              <View style={{ flex: 1, gap: 2 }}>
                <Text
                  style={{
                    color: theme.text,
                    fontSize: 13.5,
                    fontWeight: "700",
                  }}
                >
                  Personalize how Aira supports you
                </Text>
                <Text style={{ color: theme.muted, fontSize: 12 }}>
                  Share your name, focus areas &amp; boundaries — saved to
                  Aira’s memory.
                </Text>
              </View>
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={onOpenProfileSetup}
                style={[styles.bannerBtn, { backgroundColor: theme.warm }]}
              >
                <Text
                  style={{
                    color: "#FFFFFF",
                    fontWeight: "700",
                    fontSize: 12.5,
                  }}
                >
                  Set Up
                </Text>
              </TouchableOpacity>
            </View>
          </FadeInView>
        )}

        {/* Model update banner when a newer active model is published */}
        {modelStatus === "ready" && availableModelUpdate && (
          <View
            style={[
              styles.modelBanner,
              { backgroundColor: theme.surface, borderColor: theme.accent },
            ]}
          >
            <View style={{ flex: 1, gap: 2 }}>
              <Text
                style={{ color: theme.text, fontSize: 13.5, fontWeight: "700" }}
              >
                Model update available ({availableModelUpdate.version})
              </Text>
              <Text style={{ color: theme.muted, fontSize: 12 }}>
                {availableModelUpdate.release_notes ||
                  `New ~${availableModelUpdate.size_mb} MB on-device model ready.`}
              </Text>
            </View>
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={onDownloadModel}
              style={[styles.bannerBtn, { backgroundColor: theme.accent }]}
            >
              <Text
                style={{ color: "#FFFFFF", fontWeight: "700", fontSize: 12.5 }}
              >
                Update
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Non-blocking local model status strip */}
        {modelStatus !== "ready" && (
          <View
            style={[
              styles.modelBanner,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
          >
            <View style={{ flex: 1, gap: 2 }}>
              <Text
                style={{ color: theme.text, fontSize: 13.5, fontWeight: "600" }}
              >
                {modelStatus === "verifying" && "Verifying on-device model..."}
                {modelStatus === "loading" &&
                  "Loading on-device model into memory..."}
                {modelStatus === "downloading" &&
                  `Downloading on-device model (${downloadProgress}%)...`}
                {modelStatus === "not_downloaded" &&
                  "On-device model not downloaded"}
                {modelStatus === "error" && "On-device model unavailable"}
              </Text>
              <Text style={{ color: theme.muted, fontSize: 12 }}>
                {modelStatus === "verifying" || modelStatus === "loading"
                  ? "Running in the background — you can use the app normally."
                  : modelStatus === "downloading"
                    ? "No Hugging Face token needed. Served from your backend."
                    : "Download once from your server for offline on-device chat."}
              </Text>
            </View>
            {(modelStatus === "not_downloaded" || modelStatus === "error") && (
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={onDownloadModel}
                style={[
                  styles.bannerBtn,
                  { backgroundColor: theme.accentSoft },
                ]}
              >
                <Text
                  style={{
                    color: theme.accent,
                    fontWeight: "700",
                    fontSize: 12.5,
                  }}
                >
                  Download
                </Text>
              </TouchableOpacity>
            )}
          </View>
        )}

        {/* Primary Conversation Entry */}
        <FadeInView delay={60} distance={12}>
          <ScalePressable
            scaleTo={0.975}
            onPress={onOpenChat}
            style={[styles.heroCard, { backgroundColor: theme.accent }]}
          >
            <View style={{ flex: 1, minWidth: 0, gap: 6 }}>
              <Text
                style={[typo.sectionLabel, styles.heroEyebrow]}
                maxFontSizeMultiplier={1.2}
              >
                {messages.length > 1 ? "CONTINUE THREAD" : "NEW CONVERSATION"}
              </Text>
              <Text
                style={[typo.heroTitle, { color: "#FFFFFF" }]}
                maxFontSizeMultiplier={1.25}
              >
                {messages.length > 1
                  ? "Pick up where you left off"
                  : "What's on your mind today?"}
              </Text>
              {lastMessage && (
                <Text
                  style={[typo.bodySmall, styles.heroPreview]}
                  numberOfLines={2}
                >
                  {lastMessage.content}
                </Text>
              )}
            </View>
            <View style={styles.heroArrow}>
              <Text
                style={{ color: theme.accent, fontSize: 17, fontWeight: "700" }}
              >
                →
              </Text>
            </View>
          </ScalePressable>
        </FadeInView>

        {/* Quick Shortcuts */}
        <FadeInView delay={90} distance={12} style={{ gap: 10 }}>
          <Text
            style={[styles.sectionTitle, { color: theme.text }]}
            maxFontSizeMultiplier={1.3}
          >
            Quick access
          </Text>
          <View style={styles.shortcutGrid}>
            {shortcuts
              .filter((s) => s.onPress)
              .map((s) => (
                <View key={s.id} style={styles.shortcutCell}>
                  <ScalePressable
                    scaleTo={0.95}
                    onPress={s.onPress!}
                    style={[
                      styles.shortcutTile,
                      {
                        backgroundColor: theme.surface,
                        borderColor: theme.border,
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.shortcutIcon,
                        { backgroundColor: theme.accentSoft },
                      ]}
                    >
                      <Text
                        style={{
                          color: theme.accent,
                          fontSize: 18,
                          fontWeight: "700",
                        }}
                      >
                        {s.glyph}
                      </Text>
                    </View>
                    <Text
                      style={[
                        typo.rowTitle,
                        { color: theme.text, fontSize: typo.scale(13.5) },
                      ]}
                      numberOfLines={1}
                    >
                      {s.label}
                    </Text>
                    <Text
                      style={[typo.caption, { color: theme.muted }]}
                      numberOfLines={1}
                    >
                      {s.hint}
                    </Text>
                  </ScalePressable>
                </View>
              ))}
          </View>
        </FadeInView>

        {/* Week at a glance */}
        <FadeInView
          delay={105}
          distance={12}
          style={[
            styles.weekCard,
            { backgroundColor: theme.surface, borderColor: theme.border },
          ]}
        >
          <View style={styles.sectionHeader}>
            <Text
              style={[styles.sectionTitle, { color: theme.text }]}
              maxFontSizeMultiplier={1.3}
            >
              Your week
            </Text>
            <Text
              style={{ color: theme.muted, fontSize: 12.5, fontWeight: "500" }}
            >
              {weekCheckins}/7 check-ins
            </Text>
          </View>
          <View style={styles.weekRow}>
            {weekDays.map((d) => (
              <View key={d.key} style={styles.weekDayCol}>
                <View
                  style={[
                    styles.weekDot,
                    {
                      backgroundColor: d.color ?? "transparent",
                      borderColor: d.color ?? theme.border,
                      borderWidth: d.isToday && !d.color ? 1.5 : 1,
                    },
                  ]}
                />
                <Text
                  style={{
                    color: d.isToday ? theme.accent : theme.muted,
                    fontSize: 11,
                    fontWeight: d.isToday ? "700" : "500",
                  }}
                >
                  {d.label}
                </Text>
              </View>
            ))}
          </View>
          <View style={[styles.statRow, { borderTopColor: theme.border }]}>
            <View style={styles.statCol}>
              <Text
                style={[styles.statValue, { color: theme.text }]}
                maxFontSizeMultiplier={1.2}
              >
                {streakDays}
              </Text>
              <Text style={[typo.caption, { color: theme.muted }]}>
                day streak
              </Text>
            </View>
            <View style={styles.statCol}>
              <Text
                style={[styles.statValue, { color: theme.text }]}
                maxFontSizeMultiplier={1.2}
              >
                {moodEntries.length}
              </Text>
              <Text style={[typo.caption, { color: theme.muted }]}>
                check-ins
              </Text>
            </View>
            <View style={styles.statCol}>
              <Text
                style={[styles.statValue, { color: theme.text }]}
                maxFontSizeMultiplier={1.2}
              >
                {userMessageCount}
              </Text>
              <Text style={[typo.caption, { color: theme.muted }]}>
                messages
              </Text>
            </View>
          </View>
        </FadeInView>

        {/* Mood Check-in Strip */}
        <FadeInView delay={120} distance={12} style={{ gap: 10 }}>
          <View style={styles.sectionHeader}>
            <Text
              style={[styles.sectionTitle, { color: theme.text }]}
              maxFontSizeMultiplier={1.3}
            >
              Check-in
            </Text>
            {selectedMoodOption && (
              <Text
                style={{
                  color: theme.muted,
                  fontSize: 12.5,
                  fontWeight: "500",
                }}
              >
                Logged: {selectedMoodOption.label}
              </Text>
            )}
          </View>

          <View style={styles.moodRow}>
            {MOOD_OPTIONS.map((m) => {
              const active = latestTodayMood?.mood === m.id;
              return (
                <ScalePressable
                  key={m.id}
                  scaleTo={0.94}
                  onPress={() => {
                    onSelectMood(
                      m.id,
                      moodNote.trim() || undefined,
                      selectedTags.length > 0 ? selectedTags : undefined,
                    );
                    setMoodNote("");
                    setSelectedTags([]);
                  }}
                  style={[
                    styles.moodChip,
                    {
                      backgroundColor: active ? theme.surface : "transparent",
                      borderColor: active ? m.color : theme.border,
                    },
                  ]}
                >
                  <View
                    style={[styles.moodDot, { backgroundColor: m.color }]}
                  />
                  <Text
                    style={{
                      fontSize: 12.5,
                      fontWeight: active ? "700" : "500",
                      color: active ? theme.text : theme.muted,
                    }}
                    numberOfLines={1}
                  >
                    {m.label}
                  </Text>
                </ScalePressable>
              );
            })}
          </View>

          {/* Optional Mood Trigger Tags */}
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
            {MOOD_TRIGGER_TAGS.map((tag) => {
              const active = selectedTags.includes(tag);
              return (
                <TouchableOpacity
                  key={tag}
                  activeOpacity={0.75}
                  onPress={() => toggleTag(tag)}
                  style={{
                    paddingHorizontal: 10,
                    paddingVertical: 5,
                    borderRadius: 99,
                    borderWidth: 1,
                    borderColor: active ? theme.accent : theme.border,
                    backgroundColor: active ? theme.accentSoft : "transparent",
                  }}
                >
                  <Text
                    style={[
                      typo.caption,
                      {
                        color: active ? theme.accent : theme.muted,
                        fontWeight: active ? "700" : "500",
                      },
                    ]}
                  >
                    {tag}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <TextInput
            style={[
              styles.noteInput,
              {
                backgroundColor: theme.surface,
                color: theme.text,
                borderColor: theme.border,
              },
            ]}
            placeholder="Optional note before tapping a mood..."
            placeholderTextColor={theme.muted}
            value={moodNote}
            onChangeText={setMoodNote}
          />

          {selectedMoodOption && (
            <TouchableOpacity
              activeOpacity={0.78}
              onPress={() => onStartChatWithPrompt(selectedMoodOption.prompt)}
              style={[
                styles.inlineAction,
                { backgroundColor: theme.surface, borderColor: theme.border },
              ]}
            >
              <Text
                style={{
                  color: theme.accent,
                  fontWeight: "600",
                  fontSize: 13.5,
                }}
              >
                Talk about feeling {selectedMoodOption.label.toLowerCase()} →
              </Text>
            </TouchableOpacity>
          )}
        </FadeInView>

        {/* Conversation Starters */}
        <FadeInView delay={180} distance={12} style={{ gap: 10 }}>
          <Text
            style={[styles.sectionTitle, { color: theme.text }]}
            maxFontSizeMultiplier={1.3}
          >
            Prompts
          </Text>
          <View style={styles.starterGrid}>
            {STARTERS.map((s) => (
              <View
                key={s.id}
                style={{
                  flexBasis: isCompact ? "100%" : isTablet ? "23%" : "47%",
                  flexGrow: 1,
                  minWidth: 0,
                }}
              >
                <ScalePressable
                  scaleTo={0.965}
                  onPress={() => onStartChatWithPrompt(s.prompt)}
                  style={[
                    styles.starterCard,
                    {
                      backgroundColor: theme.surface,
                      borderColor: theme.border,
                      width: "100%",
                    },
                  ]}
                >
                  <Text
                    style={[
                      typo.sectionLabel,
                      { color: theme.warm, fontSize: typo.scale(10) },
                    ]}
                    maxFontSizeMultiplier={1.2}
                  >
                    {s.tag.toUpperCase()}
                  </Text>
                  <Text
                    style={[typo.rowTitle, { color: theme.text }]}
                    numberOfLines={2}
                  >
                    {s.title}
                  </Text>
                </ScalePressable>
              </View>
            ))}
          </View>
        </FadeInView>

        {/* Editorial Daily Reflection */}
        <FadeInView
          delay={240}
          distance={12}
          style={[
            styles.reflectionBlock,
            { borderLeftColor: theme.accent, backgroundColor: theme.surface },
          ]}
        >
          <Text style={[typo.sectionLabel, { color: theme.muted }]}>
            DAILY REFLECTION
          </Text>
          <Text style={[typo.quote, { color: theme.text }]}>“{dayPrompt}”</Text>
          <View style={styles.reflectionActions}>
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={() => onStartChatWithPrompt(dayPrompt)}
              style={styles.textActionBtn}
            >
              <Text
                style={{
                  color: theme.accent,
                  fontWeight: "700",
                  fontSize: 13.5,
                }}
              >
                Write about this →
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={() => onOpenWellness("breathing")}
              style={styles.textActionBtn}
            >
              <Text
                style={{
                  color: theme.muted,
                  fontWeight: "600",
                  fontSize: 13.5,
                }}
              >
                Breathing exercise
              </Text>
            </TouchableOpacity>
          </View>
        </FadeInView>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  headerBlock: { gap: 6 },
  modelBanner: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  bannerBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    flexShrink: 0,
  },
  metaRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 6,
  },
  dateText: { fontSize: 11.5, fontWeight: "700", letterSpacing: 1.1 },
  statusInline: { flexDirection: "row", alignItems: "center", gap: 6 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  statusLabel: { fontSize: 12, fontWeight: "500" },
  greeting: { fontSize: 32, fontWeight: "700", letterSpacing: -0.6 },
  heroCard: {
    borderRadius: 20,
    padding: 20,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  heroEyebrow: {
    color: "rgba(255,255,255,0.75)",
    fontSize: 10.5,
    fontWeight: "700",
    letterSpacing: 1,
  },
  heroTitle: {
    color: "#FFFFFF",
    fontSize: 20,
    fontWeight: "700",
    letterSpacing: -0.2,
  },
  heroPreview: {
    color: "rgba(255,255,255,0.85)",
    fontSize: 13.5,
    lineHeight: 19,
  },
  heroArrow: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "#FFFFFF",
    justifyContent: "center",
    alignItems: "center",
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  sectionTitle: { fontSize: 15, fontWeight: "700", letterSpacing: -0.1 },
  moodRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  moodChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingVertical: 10,
    paddingHorizontal: 13,
    borderRadius: 99,
    borderWidth: 1,
    minHeight: 44,
  },
  moodDot: { width: 8, height: 8, borderRadius: 4 },
  noteInput: {
    paddingHorizontal: 13,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    fontSize: 13.5,
  },
  inlineAction: {
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 14,
    borderWidth: 1,
  },
  starterGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  starterCard: {
    width: "48.3%",
    flexGrow: 1,
    borderRadius: 16,
    borderWidth: 1,
    padding: 15,
    gap: 6,
    minHeight: 74,
    justifyContent: "center",
  },
  starterTag: { fontSize: 10.5, fontWeight: "700", letterSpacing: 0.9 },
  starterTitle: { fontSize: 15, fontWeight: "600", letterSpacing: -0.2 },
  reflectionBlock: {
    borderLeftWidth: 3,
    borderRadius: 12,
    paddingVertical: 16,
    paddingHorizontal: 18,
    gap: 10,
  },
  reflectionEyebrow: { fontSize: 10.5, fontWeight: "700", letterSpacing: 1 },
  reflectionText: { fontSize: 16.5, lineHeight: 24 },
  reflectionActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 16,
    marginTop: 2,
  },
  textActionBtn: {
    paddingVertical: 6,
  },
  suggestionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderRadius: 16,
    borderWidth: 1,
    padding: 13,
  },
  shortcutGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  shortcutCell: { flexBasis: "30%", flexGrow: 1, minWidth: 104 },
  shortcutTile: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 13,
    gap: 3,
    width: "100%",
  },
  shortcutIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 6,
  },
  weekCard: { borderRadius: 18, borderWidth: 1, padding: 16, gap: 14 },
  weekRow: { flexDirection: "row", justifyContent: "space-between" },
  weekDayCol: { alignItems: "center", gap: 6, flex: 1 },
  weekDot: { width: 22, height: 22, borderRadius: 11 },
  statRow: {
    flexDirection: "row",
    borderTopWidth: 1,
    paddingTop: 12,
  },
  statCol: { flex: 1, alignItems: "center", gap: 2 },
  statValue: { fontSize: 20, fontWeight: "700", letterSpacing: -0.3 },
});
