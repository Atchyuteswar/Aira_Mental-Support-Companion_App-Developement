import React, { useMemo, useState } from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { ActiveModelInfo, AdminAnnouncement, AiEngineMode } from "../api";
import {
  CalendarIcon,
  ChartIcon,
  DocIcon,
  FeatherIcon,
  HistoryIcon,
  JournalIcon,
  ShieldIcon,
  VoiceIcon,
  WellnessIcon,
} from "../components/Icons";
import { FadeInView, ScalePressable } from "../components/Motion";
import { computeGentleRhythm } from "../gentleRhythm";
import { JournalEntry } from "../journalStorage";
import { StoredMessage } from "../llm";
import { computeMoodCorrelations } from "../moodCorrelations";
import { MOOD_OPTIONS, MOOD_TRIGGER_TAGS, MoodEntry, MoodId } from "../moodStorage";
import { buildSuggestions, personalTagline } from "../personalization";
import { ProactiveNudge } from "../proactiveCheckin";
import type { UserProfile } from "../profileStorage";
import { AppTheme, serifFont } from "../theme";
import { fonts, useTypography } from "../typography";
import type { WellnessSubPage } from "./WellnessScreen";

export type ModelStatus =
  | "verifying"
  | "loading"
  | "ready"
  | "not_downloaded"
  | "downloading"
  | "error";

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
  proactiveNudge,
  onDismissProactiveNudge,
  adminAnnouncement,
  onDismissAdminAnnouncement,
  messages,
  moodEntries,
  journalEntries = [],
  streakDays,
  engineMode,
  modelStatus,
  downloadProgress,
  availableModelUpdate,
  onDownloadModel,
  onSelectMood,
  onStartChatWithPrompt,
  onOpenChat,
  onOpenVoiceMode,
  onOpenQuickVent,
  onOpenCalendarEvents,
  onOpenSessionPrep,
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
  proactiveNudge?: ProactiveNudge | null;
  onDismissProactiveNudge?: () => void;
  adminAnnouncement?: AdminAnnouncement | null;
  onDismissAdminAnnouncement?: () => void;
  messages: StoredMessage[];
  moodEntries: MoodEntry[];
  journalEntries?: JournalEntry[];
  streakDays: number;
  engineMode: AiEngineMode;
  modelStatus: ModelStatus;
  downloadProgress: number;
  availableModelUpdate: ActiveModelInfo | null;
  onDownloadModel: () => void;
  onSelectMood: (mood: MoodId, note?: string, tags?: string[]) => void;
  onStartChatWithPrompt: (prompt: string) => void;
  onOpenChat: () => void;
  onOpenVoiceMode?: () => void;
  onOpenQuickVent?: () => void;
  onOpenCalendarEvents?: () => void;
  onOpenSessionPrep?: () => void;
  onOpenWellness: (page?: WellnessSubPage) => void;
  onOpenJournal?: () => void;
  onOpenHistory?: () => void;
  onOpenSettings?: () => void;
  userProfile?: UserProfile | null;
}) {
  const typo = useTypography();
  const [moodNote, setMoodNote] = useState("");
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [showTags, setShowTags] = useState(false);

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

  const rhythm = useMemo(
    () => computeGentleRhythm(moodEntries, now),
    [moodEntries],
  );
  const topCorrelation = useMemo(
    () => computeMoodCorrelations(moodEntries, journalEntries)[0] ?? null,
    [moodEntries, journalEntries],
  );

  const weekDays = useMemo(
    () =>
      Array.from({ length: 7 }, (_, i) => {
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
      }),
    [moodEntries],
  );

  const suggestions = buildSuggestions(userProfile ?? null, moodEntries, now);
  const runSuggestion = (s: (typeof suggestions)[number]) => {
    if (s.action.type === "chat") onStartChatWithPrompt(s.action.prompt);
    else if (s.action.type === "tool") onOpenWellness(s.action.page);
    else onOpenJournal?.();
  };

  const lastMessage = messages[messages.length - 1];
  const dayPrompt = DAILY_PROMPTS[now.getDate() % DAILY_PROMPTS.length];

  const quickActions = [
    onOpenQuickVent && {
      id: "vent",
      label: "Quick vent",
      icon: <FeatherIcon color={theme.accent} size={18} />,
      onPress: onOpenQuickVent,
    },
    {
      id: "breathe",
      label: "Breathe",
      icon: <WellnessIcon color={theme.accent} size={18} />,
      onPress: () => onOpenWellness("breathing"),
    },
    onOpenCalendarEvents && {
      id: "events",
      label: "Upcoming",
      icon: <CalendarIcon color={theme.accent} size={18} />,
      onPress: onOpenCalendarEvents,
    },
    onOpenSessionPrep && {
      id: "prep",
      label: "Session prep",
      icon: <DocIcon color={theme.accent} size={18} />,
      onPress: onOpenSessionPrep,
    },
    {
      id: "safety",
      label: "Safety SOS",
      icon: <ShieldIcon color={theme.warm} size={18} />,
      onPress: () => onOpenWellness("safetyplan"),
    },
    {
      id: "insights",
      label: "Patterns",
      icon: <ChartIcon color={theme.accent} size={18} />,
      onPress: () => onOpenWellness("moods"),
    },
    onOpenJournal && {
      id: "journal",
      label: "Journal",
      icon: <JournalIcon color={theme.accent} size={18} />,
      onPress: onOpenJournal,
    },
    onOpenHistory && {
      id: "history",
      label: "History",
      icon: <HistoryIcon color={theme.accent} size={18} />,
      onPress: onOpenHistory,
    },
  ].filter(Boolean) as {
    id: string;
    label: string;
    icon: React.ReactNode;
    onPress: () => void;
  }[];

  const renderSuggestionIcon = (actionType: string, id: string) => {
    if (id.includes("ground") || id.includes("breathe") || id.includes("sleep")) {
      return <WellnessIcon color={theme.accent} size={18} />;
    }
    if (actionType === "journal") {
      return <JournalIcon color={theme.accent} size={18} />;
    }
    return <FeatherIcon color={theme.accent} size={18} />;
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: theme.bg }}
      contentContainerStyle={{
        paddingHorizontal: horizontalPad,
        paddingTop: 20,
        paddingBottom: 36,
        alignItems: "center",
      }}
      showsVerticalScrollIndicator={false}
    >
      <View style={{ width: "100%", maxWidth, gap: 24 }}>
        {/* Editorial Sanctuary Header */}
        <FadeInView delay={0} distance={8} style={styles.headerBlock}>
          <View style={styles.metaRow}>
            <Text
              style={[typo.caption, { color: theme.muted, fontFamily: fonts.sansMedium }]}
              numberOfLines={1}
              maxFontSizeMultiplier={1.2}
            >
              {dateString}
            </Text>
            <View style={styles.statusInline}>
              <View style={[styles.dot, { backgroundColor: theme.success }]} />
              <Text
                style={[typo.caption, { fontFamily: fonts.sansMedium, color: theme.muted }]}
                numberOfLines={1}
                maxFontSizeMultiplier={1.2}
              >
                {engineMode === "server" ? "Cloud ready" : "On-device"}
                {rhythm.daysThisMonth > 0
                  ? ` · ${rhythm.daysThisMonth}d this month`
                  : ""}
              </Text>
            </View>
          </View>
          <Text
            style={[
              typo.pageTitle,
              {
                color: theme.text,
                fontSize: typo.scale(isCompact ? 28 : isTablet ? 35 : 32),
                lineHeight: Math.round(
                  typo.scale(isCompact ? 28 : isTablet ? 35 : 32) * 1.16,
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

        {/* Subtle Contextual Banners */}
        {adminAnnouncement && (
          <View
            style={[
              styles.nudgeCard,
              { backgroundColor: theme.surface, borderColor: theme.accent },
            ]}
          >
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={[typo.rowTitle, { color: theme.text }]}>
                {adminAnnouncement.title}
              </Text>
              <Text style={[typo.caption, { color: theme.muted, lineHeight: 18 }]}>
                {adminAnnouncement.body}
              </Text>
            </View>
            {onDismissAdminAnnouncement && (
              <TouchableOpacity
                activeOpacity={0.75}
                onPress={onDismissAdminAnnouncement}
                style={[styles.bannerBtn, { backgroundColor: theme.accentSoft, alignSelf: "flex-start" }]}
              >
                <Text style={{ color: theme.accent, fontWeight: "700", fontSize: 12.5 }}>
                  Got it
                </Text>
              </TouchableOpacity>
            )}
          </View>
        )}

        {proactiveNudge && (
          <View
            style={[
              styles.nudgeCard,
              { backgroundColor: theme.accentSoft, borderColor: `${theme.accent}35` },
            ]}
          >
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={[typo.rowTitle, { color: theme.text }]}>
                {proactiveNudge.title}
              </Text>
              <Text style={[typo.caption, { color: theme.muted, lineHeight: 18 }]}>
                {proactiveNudge.body}
              </Text>
            </View>
            <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => onStartChatWithPrompt(proactiveNudge.chatPrompt)}
                style={[styles.bannerBtn, { backgroundColor: theme.accent }]}
              >
                <Text style={{ color: "#FFFFFF", fontWeight: "700", fontSize: 12.5 }}>
                  {proactiveNudge.actionLabel}
                </Text>
              </TouchableOpacity>
              {onDismissProactiveNudge && (
                <TouchableOpacity
                  activeOpacity={0.7}
                  onPress={onDismissProactiveNudge}
                  style={{ paddingHorizontal: 8, paddingVertical: 8 }}
                >
                  <Text style={[typo.caption, { color: theme.muted }]}>Later</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        )}

        {showCheckInReminder && !proactiveNudge && (
          <View
            style={[
              styles.modelBanner,
              { backgroundColor: theme.surface, borderColor: `${theme.accent}50` },
            ]}
          >
            <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
              <Text style={[typo.rowTitle, { color: theme.text, fontSize: typo.scale(14) }]}>
                {reminderSlotLabel
                  ? `${reminderSlotLabel} check-in`
                  : "Gentle check-in"}
              </Text>
              <Text style={[typo.caption, { color: theme.muted }]}>
                Whenever you have a quiet moment, log how today feels.
              </Text>
            </View>
            {onDismissReminder && (
              <TouchableOpacity
                activeOpacity={0.75}
                onPress={onDismissReminder}
                style={[styles.bannerBtn, { backgroundColor: theme.surfaceAlt }]}
              >
                <Text style={[typo.pill, { color: theme.muted }]}>Later</Text>
              </TouchableOpacity>
            )}
          </View>
        )}

        {showProfileSetupPrompt && onOpenProfileSetup && (
          <View
            style={[
              styles.modelBanner,
              { backgroundColor: theme.warmSoft, borderColor: `${theme.warm}45` },
            ]}
          >
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={{ color: theme.text, fontSize: 14, fontWeight: "700" }}>
                Personalize Aira
              </Text>
              <Text style={{ color: theme.muted, fontSize: 12.5 }}>
                Share your focus areas and boundaries so replies fit you.
              </Text>
            </View>
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={onOpenProfileSetup}
              style={[styles.bannerBtn, { backgroundColor: theme.warm }]}
            >
              <Text style={{ color: "#FFFFFF", fontWeight: "700", fontSize: 12.5 }}>
                Set up
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {modelStatus === "ready" && availableModelUpdate && (
          <View
            style={[
              styles.modelBanner,
              { backgroundColor: theme.surface, borderColor: theme.accent },
            ]}
          >
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={{ color: theme.text, fontSize: 13.5, fontWeight: "700" }}>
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
              <Text style={{ color: "#FFFFFF", fontWeight: "700", fontSize: 12.5 }}>
                Update
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {modelStatus !== "ready" && (
          <View
            style={[
              styles.modelBanner,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
          >
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={{ color: theme.text, fontSize: 13.5, fontWeight: "600" }}>
                {modelStatus === "verifying" && "Verifying on-device model..."}
                {modelStatus === "loading" && "Loading on-device model..."}
                {modelStatus === "downloading" &&
                  `Downloading on-device model (${downloadProgress}%)...`}
                {modelStatus === "not_downloaded" && "On-device model not downloaded"}
                {modelStatus === "error" && "On-device model unavailable"}
              </Text>
              <Text style={{ color: theme.muted, fontSize: 12 }}>
                {modelStatus === "verifying" || modelStatus === "loading"
                  ? "Running quietly in the background — chat is ready now."
                  : modelStatus === "downloading"
                    ? "Online Aira is active while your offline model downloads."
                    : "Download once for private offline conversations."}
              </Text>
            </View>
            {(modelStatus === "not_downloaded" || modelStatus === "error") && (
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={onDownloadModel}
                style={[styles.bannerBtn, { backgroundColor: theme.accentSoft }]}
              >
                <Text style={{ color: theme.accent, fontWeight: "700", fontSize: 12.5 }}>
                  Download
                </Text>
              </TouchableOpacity>
            )}
          </View>
        )}

        {/* Primary Sanctuary Card: Talk + Primary Voice Mode */}
        <View style={[styles.heroCard, { backgroundColor: theme.accent }]}>
          <ScalePressable
            scaleTo={0.985}
            onPress={onOpenChat}
            style={{ gap: 6 }}
          >
            <Text
              style={[typo.heroTitle, { color: "#FFFFFF", fontSize: typo.scale(22) }]}
              maxFontSizeMultiplier={1.25}
            >
              {messages.length > 1
                ? "Pick up where you left off"
                : "What's on your mind today?"}
            </Text>
            {lastMessage && (
              <Text style={[typo.bodySmall, styles.heroPreview]} numberOfLines={2}>
                {lastMessage.content}
              </Text>
            )}
          </ScalePressable>

          <View style={styles.heroActionsRow}>
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={onOpenChat}
              style={[styles.heroPrimaryBtn, { backgroundColor: "#FFFFFF" }]}
            >
              <Text style={{ color: theme.accent, fontSize: 14, fontWeight: "700" }}>
                {messages.length > 1 ? "Open chat" : "Start writing"}
              </Text>
            </TouchableOpacity>
            {onOpenVoiceMode && (
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={onOpenVoiceMode}
                style={styles.heroVoiceBtn}
              >
                <VoiceIcon color="#FFFFFF" size={18} />
                <Text style={{ color: "#FFFFFF", fontSize: 14, fontWeight: "700" }}>
                  Talk aloud
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Quick Actions Strip */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ flexGrow: 0, marginHorizontal: -horizontalPad }}
          contentContainerStyle={{ paddingHorizontal: horizontalPad, gap: 8 }}
        >
          {quickActions.map((a) => (
            <ScalePressable
              key={a.id}
              scaleTo={0.96}
              onPress={a.onPress}
              style={[
                styles.quickChip,
                { backgroundColor: theme.surface, borderColor: theme.border },
              ]}
            >
              {a.icon}
              <Text style={[typo.pill, { color: theme.text }]} numberOfLines={1}>
                {a.label}
              </Text>
            </ScalePressable>
          ))}
        </ScrollView>

        {/* Mood Check-in */}
        <View
          style={[
            styles.surfaceCard,
            { backgroundColor: theme.surface, borderColor: theme.border },
          ]}
        >
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: theme.text }]} maxFontSizeMultiplier={1.3}>
              How are you landing today?
            </Text>
            {selectedMoodOption && (
              <Text style={{ color: theme.accent, fontSize: 12.5, fontWeight: "600" }}>
                {selectedMoodOption.label}
              </Text>
            )}
          </View>

          <View style={styles.moodRow}>
            {MOOD_OPTIONS.map((m) => {
              const active = latestTodayMood?.mood === m.id;
              return (
                <ScalePressable
                  key={m.id}
                  scaleTo={0.95}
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
                      backgroundColor: active ? theme.accentSoft : theme.bg,
                      borderColor: active ? m.color : theme.border,
                    },
                  ]}
                >
                  <View style={[styles.moodDot, { backgroundColor: m.color }]} />
                  <Text
                    style={{
                      fontSize: 13,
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

          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <TextInput
              style={[
                styles.noteInput,
                {
                  flex: 1,
                  backgroundColor: theme.bg,
                  color: theme.text,
                  borderColor: theme.border,
                },
              ]}
              placeholder="Add a brief note before tapping a mood..."
              placeholderTextColor={theme.muted}
              value={moodNote}
              onChangeText={setMoodNote}
            />
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={() => setShowTags((v) => !v)}
              style={[
                styles.tagToggleBtn,
                {
                  backgroundColor:
                    showTags || selectedTags.length > 0 ? theme.accentSoft : theme.bg,
                  borderColor:
                    showTags || selectedTags.length > 0 ? theme.accent : theme.border,
                },
              ]}
            >
              <Text
                style={{
                  color:
                    showTags || selectedTags.length > 0 ? theme.accent : theme.muted,
                  fontSize: 12.5,
                  fontWeight: "600",
                }}
              >
                {selectedTags.length > 0 ? `Tags (${selectedTags.length})` : "Tags"}
              </Text>
            </TouchableOpacity>
          </View>

          {showTags && (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
              {MOOD_TRIGGER_TAGS.map((tag) => {
                const active = selectedTags.includes(tag);
                return (
                  <TouchableOpacity
                    key={tag}
                    activeOpacity={0.75}
                    onPress={() => toggleTag(tag)}
                    style={{
                      paddingHorizontal: 11,
                      paddingVertical: 6,
                      borderRadius: 99,
                      borderWidth: 1,
                      borderColor: active ? theme.accent : theme.border,
                      backgroundColor: active ? theme.accentSoft : theme.bg,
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
          )}

          {selectedMoodOption && (
            <TouchableOpacity
              activeOpacity={0.78}
              onPress={() => onStartChatWithPrompt(selectedMoodOption.prompt)}
              style={{ paddingTop: 2 }}
            >
              <Text style={{ color: theme.accent, fontWeight: "700", fontSize: 13.5 }}>
                Talk about feeling {selectedMoodOption.label.toLowerCase()} →
              </Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Personalised "For you" — clean stacked heading + horizontal cards */}
        <View style={{ gap: 10 }}>
          <View style={{ gap: 2 }}>
            <Text style={[styles.sectionTitle, { color: theme.text }]} maxFontSizeMultiplier={1.3}>
              For you
            </Text>
            <Text style={[typo.caption, { color: theme.muted }]} numberOfLines={2}>
              {personalTagline(userProfile ?? null, now)}
            </Text>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={{ flexGrow: 0, marginHorizontal: -horizontalPad }}
            contentContainerStyle={{ paddingHorizontal: horizontalPad, gap: 10 }}
          >
            {suggestions.map((s) => (
              <ScalePressable
                key={s.id}
                scaleTo={0.97}
                onPress={() => runSuggestion(s)}
                style={[
                  styles.suggestionCard,
                  { backgroundColor: theme.surface, borderColor: theme.border },
                ]}
              >
                <View style={[styles.iconBadge, { backgroundColor: theme.accentSoft }]}>
                  {renderSuggestionIcon(s.action.type, s.id)}
                </View>
                <Text style={[typo.rowTitle, { color: theme.text }]} numberOfLines={1}>
                  {s.title}
                </Text>
                <Text style={[typo.caption, { color: theme.muted, lineHeight: 17 }]} numberOfLines={3}>
                  {s.subtitle}
                </Text>
              </ScalePressable>
            ))}
          </ScrollView>
        </View>

        {/* Gentle Rhythm (Zero-Guilt Consistency + Top Correlation) */}
        <View
          style={[
            styles.surfaceCard,
            { backgroundColor: theme.surface, borderColor: theme.border },
          ]}
        >
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: theme.text }]} maxFontSizeMultiplier={1.3}>
              Your rhythm
            </Text>
            <Text style={{ color: theme.accent, fontSize: 12.5, fontWeight: "600" }}>
              {rhythm.statusLabel}
            </Text>
          </View>

          <View style={styles.weekRow}>
            {weekDays.map((d) => (
              <View key={d.key} style={styles.weekDayCol}>
                <View
                  style={[
                    styles.weekDot,
                    {
                      backgroundColor: d.color ?? theme.surfaceAlt,
                      borderColor: d.color
                        ? d.color
                        : d.isToday
                          ? theme.accent
                          : "transparent",
                      borderWidth: d.isToday && !d.color ? 1.5 : 0,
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

          <Text style={[typo.caption, { color: theme.muted, lineHeight: 18 }]}>
            {rhythm.encouragement}
          </Text>

          {topCorrelation && (
            <TouchableOpacity
              activeOpacity={0.78}
              onPress={() => onOpenWellness("moods")}
              style={[
                styles.insightStrip,
                { backgroundColor: theme.bg, borderColor: theme.border },
              ]}
            >
              <ChartIcon color={theme.accent} size={17} />
              <Text
                style={[typo.caption, { color: theme.text, flex: 1, lineHeight: 18 }]}
                numberOfLines={2}
              >
                {topCorrelation.headline}
              </Text>
              <Text style={{ color: theme.accent, fontWeight: "700", fontSize: 13 }}>
                →
              </Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Quiet Daily Reflection */}
        <View
          style={[
            styles.reflectionCard,
            { backgroundColor: theme.surface, borderColor: theme.border },
          ]}
        >
          <Text style={[styles.reflectionQuote, { color: theme.text }]}>
            “{dayPrompt}”
          </Text>
          <View style={styles.reflectionActions}>
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={() => onStartChatWithPrompt(dayPrompt)}
              style={styles.textActionBtn}
            >
              <Text style={{ color: theme.accent, fontWeight: "700", fontSize: 13.5 }}>
                Reflect on this →
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={() => onOpenWellness("breathing")}
              style={styles.textActionBtn}
            >
              <Text style={{ color: theme.muted, fontWeight: "600", fontSize: 13.5 }}>
                One-minute breath
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  headerBlock: { gap: 4 },
  metaRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 6,
  },
  statusInline: { flexDirection: "row", alignItems: "center", gap: 6 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  nudgeCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 15,
    gap: 12,
  },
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
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: 10,
    flexShrink: 0,
  },
  heroCard: {
    borderRadius: 18,
    padding: 20,
    gap: 16,
  },
  heroPreview: {
    color: "rgba(255,255,255,0.84)",
    fontSize: 13.5,
    lineHeight: 20,
  },
  heroActionsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  heroPrimaryBtn: {
    minHeight: 44,
    paddingHorizontal: 18,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  heroVoiceBtn: {
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.34)",
    backgroundColor: "rgba(255,255,255,0.12)",
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  quickChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 14,
    minHeight: 44,
    borderRadius: 99,
    borderWidth: 1,
  },
  surfaceCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    gap: 13,
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 10,
  },
  sectionTitle: {
    fontFamily: serifFont,
    fontSize: 18,
    fontWeight: "700",
    letterSpacing: -0.2,
  },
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
    minHeight: 44,
    paddingHorizontal: 13,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    fontSize: 13.5,
  },
  tagToggleBtn: {
    minHeight: 44,
    paddingHorizontal: 13,
    borderRadius: 12,
    borderWidth: 1,
    justifyContent: "center",
  },
  suggestionCard: {
    width: 214,
    borderRadius: 16,
    borderWidth: 1,
    padding: 15,
    gap: 6,
  },
  iconBadge: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  weekRow: { flexDirection: "row", justifyContent: "space-between" },
  weekDayCol: { alignItems: "center", gap: 6, flex: 1 },
  weekDot: { width: 22, height: 22, borderRadius: 11 },
  insightStrip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  reflectionCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 18,
    gap: 12,
  },
  reflectionQuote: {
    fontFamily: serifFont,
    fontSize: 17.5,
    lineHeight: 26,
  },
  reflectionActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 18,
  },
  textActionBtn: {
    paddingVertical: 6,
  },
});
