import React, { useEffect, useRef, useState } from "react";
import {
  Animated,
  BackHandler,
  Easing,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { BackendInsights, CompanionMemory } from "../api";
import {
  SafetyPlanTool,
  ThoughtReframeTool,
  WindDownTool,
} from "../components/WellnessTools";
import { JournalEntry } from "../journalStorage";
import { computeMoodCorrelations } from "../moodCorrelations";
import { MOOD_OPTIONS, MoodEntry } from "../moodStorage";
import { CRISIS_FALLBACK } from "../safety";
import { hasSafetyPlanContent, SafetyPlan } from "../safetyPlanStorage";
import { AppTheme } from "../theme";
import { AppTypography, fonts, useTypography } from "../typography";
import { WeeklyDigest } from "../weeklyDigest";

export type WellnessSubPage =
  | "breathing"
  | "grounding"
  | "winddown"
  | "reframe"
  | "safetyplan"
  | "digest"
  | "moods"
  | "memory"
  | "helplines";
type BreathPhase = "Inhale" | "Hold" | "Exhale" | "Rest";

const GROUNDING_STEPS = [
  {
    count: 5,
    sense: "See",
    prompt: "Look around slowly and name 5 things you can see right now.",
    hint: "A shadow, a texture, a color, an object on a desk…",
  },
  {
    count: 4,
    sense: "Touch",
    prompt: "Notice 4 things you can physically feel against your body.",
    hint: "Your feet on the floor, fabric on your skin, cool air…",
  },
  {
    count: 3,
    sense: "Hear",
    prompt: "Listen gently for 3 distinct sounds around you.",
    hint: "A hum, distant traffic, your own breathing…",
  },
  {
    count: 2,
    sense: "Smell",
    prompt: "Notice 2 scents in the air, or recall 2 comforting smells.",
    hint: "Coffee, rain, soap, fresh air…",
  },
  {
    count: 1,
    sense: "Taste & Breathe",
    prompt: "Notice 1 taste in your mouth, then take one slow, unhurried breath.",
    hint: "You are here. You are safe in this moment.",
  },
];

const PHASES: { label: BreathPhase; targetScale: number }[] = [
  { label: "Inhale", targetScale: 1.36 },
  { label: "Hold", targetScale: 1.36 },
  { label: "Exhale", targetScale: 0.88 },
  { label: "Rest", targetScale: 0.88 },
];

const MEMORY_CATEGORIES: CompanionMemory["category"][] = [
  "context",
  "goal",
  "preference",
];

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
          Calm &amp; Insights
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

function WellnessMenuRow({
  title,
  subtitle,
  accentColor,
  badge,
  onPress,
  theme,
  typo,
  bordered,
}: {
  title: string;
  subtitle: string;
  accentColor?: string;
  badge?: string;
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
        <View style={{ flexDirection: "row", alignItems: "center", gap: 7 }}>
          {accentColor ? (
            <View style={[styles.moodDot, { backgroundColor: accentColor }]} />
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
                backgroundColor: theme.accentSoft,
                flexShrink: 0,
              }}
            >
              <Text
                style={[
                  typo.mono,
                  {
                    color: theme.accent,
                    fontSize: typo.scale(10.5),
                    fontWeight: "700",
                  },
                ]}
                maxFontSizeMultiplier={1.2}
              >
                {badge}
              </Text>
            </View>
          ) : null}
        </View>
        <Text style={[typo.caption, { color: theme.muted }]} numberOfLines={2}>
          {subtitle}
        </Text>
      </View>
      <Text style={{ color: theme.muted, fontSize: typo.scale(20), lineHeight: typo.scale(22) }}>›</Text>
    </TouchableOpacity>
  );
}

export function WellnessScreen({
  theme,
  horizontalPad,
  maxWidth,
  isCompact = false,
  isTablet = false,
  moodEntries,
  journalEntries = [],
  memories,
  insights,
  weeklyDigest,
  safetyPlan,
  onSaveSafetyPlan,
  onSaveToJournal,
  onRefreshInsights,
  onAddMemory,
  onUpdateMemory,
  onDeleteMemory,
  onOpenResource,
  onStartChatWithPrompt,
  onOpenSessionPrep,
  onOpenCalendarEvents,
  deepLink,
}: {
  theme: AppTheme;
  horizontalPad: number;
  maxWidth: number | `${number}%`;
  isCompact?: boolean;
  isTablet?: boolean;
  moodEntries: MoodEntry[];
  journalEntries?: JournalEntry[];
  memories: CompanionMemory[];
  insights: BackendInsights | null;
  weeklyDigest?: WeeklyDigest;
  safetyPlan?: SafetyPlan | null;
  onSaveSafetyPlan?: (plan: SafetyPlan) => Promise<void>;
  onSaveToJournal?: (body: string) => void;
  onRefreshInsights: () => void;
  onAddMemory: (fact: string, category: CompanionMemory["category"]) => void;
  onUpdateMemory?: (
    id: string,
    patch: { fact?: string; category?: CompanionMemory["category"]; pinned?: boolean },
  ) => void;
  onDeleteMemory: (id: string) => void;
  onOpenResource: (contact: string) => void;
  onStartChatWithPrompt?: (prompt: string) => void;
  onOpenSessionPrep?: () => void;
  onOpenCalendarEvents?: () => void;
  deepLink?: { page: WellnessSubPage; nonce: number } | null;
}) {
  const typo = useTypography();
  const [subPage, setSubPage] = useState<WellnessSubPage | null>(null);
  useEffect(() => {
    if (deepLink) setSubPage(deepLink.page);
  }, [deepLink]);
  const [breathing, setBreathing] = useState(false);
  const [phaseIdx, setPhaseIdx] = useState(0);
  const [groundStepIdx, setGroundStepIdx] = useState(0);
  const [groundChecked, setGroundChecked] = useState<number>(0);
  const [groundDone, setGroundDone] = useState(false);
  const [editingMemoryId, setEditingMemoryId] = useState<string | null>(null);
  const [editingMemoryFact, setEditingMemoryFact] = useState("");
  const [memoryInput, setMemoryInput] = useState("");
  const [memoryCategory, setMemoryCategory] =
    useState<CompanionMemory["category"]>("context");
  const scaleAnim = useRef(new Animated.Value(0.88)).current;

  useEffect(() => {
    if (!subPage) {
      setBreathing(false);
      return;
    }
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      setSubPage(null);
      return true;
    });
    return () => sub.remove();
  }, [subPage]);

  useEffect(() => {
    if (!breathing) {
      scaleAnim.stopAnimation();
      scaleAnim.setValue(0.88);
      setPhaseIdx(0);
      return;
    }

    let cancelled = false;
    let current = 0;

    const runStep = () => {
      if (cancelled) return;
      const phase = PHASES[current];
      setPhaseIdx(current);

      Animated.timing(scaleAnim, {
        toValue: phase.targetScale,
        duration: 4000,
        easing: Easing.inOut(Easing.sin),
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (finished && !cancelled) {
          current = (current + 1) % PHASES.length;
          runStep();
        }
      });
    };

    runStep();
    return () => {
      cancelled = true;
      scaleAnim.stopAnimation();
    };
  }, [breathing, scaleAnim]);

  const localCounts = moodEntries.reduce<Record<string, number>>((acc, e) => {
    acc[e.mood] = (acc[e.mood] || 0) + 1;
    return acc;
  }, {});
  const displayCounts = insights?.mood_counts ?? localCounts;
  const totalForBars = Math.max(
    1,
    Object.values(displayCounts).reduce((a, b) => a + b, 0),
  );
  const recentMoods = moodEntries.slice(0, 10);

  const last7Days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    const dateKey = d.toDateString();
    const match = moodEntries.find(
      (e) => new Date(e.timestamp).toDateString() === dateKey,
    );
    const opt = match ? MOOD_OPTIONS.find((m) => m.id === match.mood) : undefined;
    return {
      key: dateKey,
      dayInitial: d.toLocaleDateString([], { weekday: "narrow" }),
      dayNum: d.getDate(),
      color: opt?.color ?? null,
      isToday: i === 6,
    };
  });

  const handleSaveMemory = () => {
    if (!memoryInput.trim()) return;
    onAddMemory(memoryInput.trim(), memoryCategory);
    setMemoryInput("");
  };

  // --- Sub-Page 1: Box Breathing ---
  if (subPage === "breathing") {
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
            title="Box Breathing · 4-4-4-4"
            subtitle="Four-second counts: inhale, hold, exhale, rest."
            onBack={() => setSubPage(null)}
            theme={theme}
            typo={typo}
          />

          <View
            style={[
              styles.card,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
          >
            <View style={styles.orbArea}>
              <Animated.View
                style={[
                  styles.breathRing,
                  {
                    backgroundColor: theme.accentSoft,
                    transform: [{ scale: scaleAnim }],
                  },
                ]}
              >
                <View style={[styles.breathCore, { backgroundColor: theme.accent }]}>
                  <Text style={styles.breathLabel}>
                    {breathing ? PHASES[phaseIdx].label : "Ready"}
                  </Text>
                </View>
              </Animated.View>
            </View>

            <TouchableOpacity
              activeOpacity={0.82}
              onPress={() => setBreathing((prev) => !prev)}
              style={[
                styles.primaryBtn,
                { backgroundColor: breathing ? theme.surfaceAlt : theme.accent },
              ]}
            >
              <Text
                style={{
                  color: breathing ? theme.text : "#FFFFFF",
                  fontWeight: "700",
                  fontSize: 14.5,
                }}
              >
                {breathing ? "Stop Exercise" : "Begin Exercise"}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    );
  }

  // --- Sub-Page 1b: 5-4-3-2-1 Grounding Reset ---
  if (subPage === "grounding") {
    const step = GROUNDING_STEPS[groundStepIdx];
    const totalDone =
      GROUNDING_STEPS.slice(0, groundStepIdx).reduce((s, x) => s + x.count, 0) +
      groundChecked;
    const pct = Math.round((totalDone / 15) * 100);

    const handleTapCircle = () => {
      const next = groundChecked + 1;
      if (next >= step.count) {
        if (groundStepIdx + 1 >= GROUNDING_STEPS.length) {
          setGroundChecked(step.count);
          setGroundDone(true);
        } else {
          setGroundStepIdx((prev) => prev + 1);
          setGroundChecked(0);
        }
      } else {
        setGroundChecked(next);
      }
    };

    const resetGrounding = () => {
      setGroundStepIdx(0);
      setGroundChecked(0);
      setGroundDone(false);
    };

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
        <View style={{ width: "100%", maxWidth, gap: 20 }}>
          <SubPageHeader
            title="5-4-3-2-1 Grounding"
            subtitle="A gentle 60-second sensory reset for moments of overwhelm."
            onBack={() => {
              resetGrounding();
              setSubPage(null);
            }}
            theme={theme}
            typo={typo}
          />

          <View
            style={[
              styles.card,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
          >
            {/* Progress Bar */}
            <View style={{ gap: 6 }}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                <Text style={[typo.sectionLabel, { color: theme.accent }]}>
                  {groundDone ? "COMPLETE" : `STEP ${groundStepIdx + 1} OF 5 · ${step.sense.toUpperCase()}`}
                </Text>
                <Text style={[typo.mono, { color: theme.muted }]}>
                  {groundDone ? "100%" : `${pct}%`}
                </Text>
              </View>
              <View style={[styles.barTrack, { backgroundColor: theme.surfaceAlt }]}>
                <View
                  style={[
                    styles.barFill,
                    {
                      width: `${groundDone ? 100 : Math.max(4, pct)}%`,
                      backgroundColor: theme.accent,
                    },
                  ]}
                />
              </View>
            </View>

            {groundDone ? (
              <View style={{ gap: 14, paddingVertical: 10 }}>
                <Text style={[typo.heroTitle, { color: theme.text }]}>
                  You made it through.
                </Text>
                <Text style={[typo.body, { color: theme.muted }]}>
                  Take one more slow exhale. Notice how your shoulders feel right now.
                </Text>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 4 }}>
                  <TouchableOpacity
                    activeOpacity={0.82}
                    onPress={() => {
                      resetGrounding();
                      setSubPage(null);
                    }}
                    style={[styles.primaryBtn, { backgroundColor: theme.accent, paddingHorizontal: 18 }]}
                  >
                    <Text style={[typo.button, { color: "#FFFFFF" }]}>Done</Text>
                  </TouchableOpacity>
                  {onStartChatWithPrompt && (
                    <TouchableOpacity
                      activeOpacity={0.8}
                      onPress={() => {
                        resetGrounding();
                        setSubPage(null);
                        onStartChatWithPrompt(
                          "I just finished a 5-4-3-2-1 grounding exercise because I was feeling overwhelmed. Can we talk gently for a minute?",
                        );
                      }}
                      style={[
                        styles.primaryBtn,
                        {
                          backgroundColor: theme.surfaceAlt,
                          paddingHorizontal: 18,
                        },
                      ]}
                    >
                      <Text style={[typo.button, { color: theme.text }]}>
                        Talk with Aira
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            ) : (
              <View style={{ gap: 16, paddingVertical: 6 }}>
                <Text style={[typo.heroTitle, { color: theme.text }]}>
                  {step.count} {step.count === 1 ? "thing" : "things"} you can {step.sense.toLowerCase()}
                </Text>
                <Text style={[typo.body, { color: theme.text }]}>
                  {step.prompt}
                </Text>
                <Text style={[typo.caption, { color: theme.muted, fontStyle: "italic" }]}>
                  {step.hint}
                </Text>

                {/* Tap-to-check sensory circles */}
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12, paddingVertical: 6 }}>
                  {Array.from({ length: step.count }, (_, idx) => {
                    const checked = idx < groundChecked;
                    return (
                      <TouchableOpacity
                        key={idx}
                        activeOpacity={0.75}
                        onPress={handleTapCircle}
                        style={{
                          width: 46,
                          height: 46,
                          borderRadius: 23,
                          borderWidth: 2,
                          borderColor: checked ? theme.accent : theme.border,
                          backgroundColor: checked ? theme.accent : theme.bg,
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        <Text
                          style={[
                            typo.mono,
                            {
                              color: checked ? "#FFFFFF" : theme.muted,
                              fontWeight: "700",
                              fontSize: 14,
                            },
                          ]}
                        >
                          {checked ? "✓" : idx + 1}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <TouchableOpacity
                  activeOpacity={0.82}
                  onPress={handleTapCircle}
                  style={[styles.primaryBtn, { backgroundColor: theme.accent }]}
                >
                  <Text style={[typo.button, { color: "#FFFFFF" }]}>
                    Noticed one ({groundChecked + 1}/{step.count})
                  </Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        </View>
      </ScrollView>
    );
  }

  // --- Sub-Page 1c: Weekly Reflection Digest ---
  if (subPage === "digest" && weeklyDigest) {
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
        <View style={{ width: "100%", maxWidth, gap: 20 }}>
          <SubPageHeader
            title="Weekly Reflection"
            subtitle={`${weeklyDigest.windowLabel} · Private on-device summary.`}
            onBack={() => setSubPage(null)}
            theme={theme}
            typo={typo}
          />

          {/* Compact 7-day Stats Grid */}
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
            {[
              { label: "Active Days", value: `${weeklyDigest.activeDays}/7` },
              { label: "Check-ins", value: String(weeklyDigest.moodCount) },
              { label: "Journal", value: String(weeklyDigest.journalCount) },
              { label: "Chats", value: String(weeklyDigest.chatCount) },
            ].map((stat) => (
              <View
                key={stat.label}
                style={{
                  flexBasis: "47%",
                  flexGrow: 1,
                  backgroundColor: theme.surface,
                  borderColor: theme.border,
                  borderWidth: 1,
                  borderRadius: 14,
                  padding: 14,
                  gap: 4,
                }}
              >
                <Text style={[typo.sectionLabel, { color: theme.muted }]}>
                  {stat.label}
                </Text>
                <Text style={[typo.subPageTitle, { color: theme.text, fontVariant: ["tabular-nums"] }]}>
                  {stat.value}
                </Text>
              </View>
            ))}
          </View>

          {/* 3-Bullet Reflection Card */}
          <View
            style={[
              styles.card,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
          >
            <Text style={[typo.cardTitle, { color: theme.text }]}>
              Your Week in Focus
            </Text>
            <View style={{ gap: 12 }}>
              {weeklyDigest.bullets.map((bullet, idx) => (
                <View key={idx} style={{ flexDirection: "row", alignItems: "flex-start", gap: 10 }}>
                  <View
                    style={[
                      styles.moodDot,
                      {
                        backgroundColor: idx === 0 && weeklyDigest.topMoodColor
                          ? weeklyDigest.topMoodColor
                          : theme.accent,
                        marginTop: 7,
                      },
                    ]}
                  />
                  <Text style={[typo.body, { color: theme.text, flex: 1, minWidth: 0 }]}>
                    {bullet}
                  </Text>
                </View>
              ))}
            </View>

            {onStartChatWithPrompt && (
              <TouchableOpacity
                activeOpacity={0.82}
                onPress={() => {
                  setSubPage(null);
                  onStartChatWithPrompt(weeklyDigest.discussionPrompt);
                }}
                style={[styles.primaryBtn, { backgroundColor: theme.accent, marginTop: 4 }]}
              >
                <Text style={[typo.button, { color: "#FFFFFF" }]}>
                  Reflect on This Week with Aira →
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </ScrollView>
    );
  }

  // --- Sub-Page 1d: Sleep & Wind-Down Mode ---
  if (subPage === "winddown") {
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
        keyboardShouldPersistTaps="handled"
      >
        <View style={{ width: "100%", maxWidth, gap: 20 }}>
          <SubPageHeader
            title="Sleep & Wind-Down"
            subtitle="Set down today's thoughts with 4-7-8 breathing and a quiet evening dump."
            onBack={() => setSubPage(null)}
            theme={theme}
            typo={typo}
          />
          <WindDownTool
            theme={theme}
            typo={typo}
            onSaveToJournal={onSaveToJournal}
            onDone={() => setSubPage(null)}
          />
        </View>
      </ScrollView>
    );
  }

  // --- Sub-Page 1e: Thought Reframing (CBT Mini-Flow) ---
  if (subPage === "reframe") {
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
        keyboardShouldPersistTaps="handled"
      >
        <View style={{ width: "100%", maxWidth, gap: 20 }}>
          <SubPageHeader
            title="Thought Reframing"
            subtitle="Untangle an anxious thought in 3 calm steps."
            onBack={() => setSubPage(null)}
            theme={theme}
            typo={typo}
          />
          <ThoughtReframeTool
            theme={theme}
            typo={typo}
            onSaveToJournal={onSaveToJournal}
            onDiscuss={
              onStartChatWithPrompt
                ? (prompt) => {
                    setSubPage(null);
                    onStartChatWithPrompt(prompt);
                  }
                : undefined
            }
          />
        </View>
      </ScrollView>
    );
  }

  // --- Sub-Page 1f: Personal Safety Plan ---
  if (subPage === "safetyplan" && onSaveSafetyPlan) {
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
        keyboardShouldPersistTaps="handled"
      >
        <View style={{ width: "100%", maxWidth, gap: 20 }}>
          <SubPageHeader
            title="Personal Safety Plan"
            subtitle="Private, encrypted plan for tough moments — always 1 tap away."
            onBack={() => setSubPage(null)}
            theme={theme}
            typo={typo}
          />
          <SafetyPlanTool
            theme={theme}
            typo={typo}
            initialPlan={safetyPlan ?? null}
            onSavePlan={onSaveSafetyPlan}
          />
        </View>
      </ScrollView>
    );
  }

  // --- Sub-Page 2: Mood Patterns & Check-ins ---
  if (subPage === "moods") {
    const correlations = computeMoodCorrelations(moodEntries, journalEntries);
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
        <View style={{ width: "100%", maxWidth, gap: 20 }}>
          <SubPageHeader
            title="Mood Patterns"
            subtitle="Observed correlations, 7-day rhythm, and recent check-ins."
            onBack={() => setSubPage(null)}
            theme={theme}
            typo={typo}
          />

          {/* Correlation Insights */}
          <View
            style={[
              styles.card,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
          >
            <Text style={[styles.cardTitle, { color: theme.text }]}>
              Observed correlations
            </Text>
            {correlations.length === 0 ? (
              <Text style={{ color: theme.muted, fontSize: 13.5, lineHeight: 20 }}>
                Keep tagging your check-ins (like Sleep, Work, Social) and writing in your journal — Aira will surface real correlations here once 2+ patterns emerge.
              </Text>
            ) : (
              <View style={{ gap: 10 }}>
                {correlations.map((c) => {
                  const accentColor =
                    MOOD_OPTIONS.find((m) => m.id === c.accentMood)?.color ?? theme.accent;
                  return (
                    <View
                      key={c.id}
                      style={{
                        padding: 13,
                        borderRadius: 12,
                        borderWidth: 1,
                        borderColor: theme.border,
                        backgroundColor: theme.bg,
                        gap: 4,
                      }}
                    >
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                        <View
                          style={{
                            width: 8,
                            height: 8,
                            borderRadius: 4,
                            backgroundColor: accentColor,
                          }}
                        />
                        <Text
                          style={{
                            color: theme.text,
                            fontWeight: "700",
                            fontSize: 14,
                            flex: 1,
                          }}
                        >
                          {c.headline}
                        </Text>
                      </View>
                      <Text style={{ color: theme.muted, fontSize: 12.5, lineHeight: 18 }}>
                        {c.detail}
                      </Text>
                    </View>
                  );
                })}
              </View>
            )}
          </View>

          <View
            style={[
              styles.card,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
          >
            <View style={styles.cardHeader}>
              <Text style={[styles.cardTitle, { color: theme.text }]}>
                Overview
              </Text>
              <TouchableOpacity activeOpacity={0.75} onPress={onRefreshInsights}>
                <Text style={{ color: theme.accent, fontWeight: "600", fontSize: 13 }}>
                  Refresh
                </Text>
              </TouchableOpacity>
            </View>

            <Text style={{ color: theme.text, fontSize: 14, lineHeight: 20 }}>
              {insights?.summary ??
                (moodEntries.length > 0
                  ? `${moodEntries.length} check-ins logged on this device.`
                  : "No check-ins yet. Log how you feel on the Today tab.")}
            </Text>

            <View style={styles.weekStrip}>
              {last7Days.map((d) => (
                <View key={d.key} style={styles.weekDay}>
                  <Text
                    style={{
                      color: d.isToday ? theme.text : theme.muted,
                      fontSize: 11,
                      fontWeight: d.isToday ? "700" : "500",
                    }}
                  >
                    {d.dayInitial}
                  </Text>
                  <View
                    style={[
                      styles.weekDot,
                      d.color
                        ? { backgroundColor: d.color, borderColor: d.color }
                        : { backgroundColor: "transparent", borderColor: theme.border },
                    ]}
                  />
                </View>
              ))}
            </View>

            {Object.keys(displayCounts).length > 0 && (
              <View style={{ gap: 9, marginTop: 4 }}>
                {MOOD_OPTIONS.filter((m) => displayCounts[m.id]).map((m) => {
                  const count = displayCounts[m.id] || 0;
                  const pct = Math.round((count / totalForBars) * 100);
                  return (
                    <View key={m.id} style={{ gap: 4 }}>
                      <View style={styles.barLabelRow}>
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 7 }}>
                          <View style={[styles.moodDot, { backgroundColor: m.color }]} />
                          <Text style={{ color: theme.text, fontSize: 13, fontWeight: "600" }}>
                            {m.label}
                          </Text>
                        </View>
                        <Text
                          style={{
                            color: theme.muted,
                            fontSize: 12,
                            fontVariant: ["tabular-nums"],
                          }}
                        >
                          {count} ({pct}%)
                        </Text>
                      </View>
                      <View style={[styles.barTrack, { backgroundColor: theme.bg }]}>
                        <View
                          style={[
                            styles.barFill,
                            { width: `${pct}%`, backgroundColor: m.color },
                          ]}
                        />
                      </View>
                    </View>
                  );
                })}
              </View>
            )}
          </View>

          {recentMoods.length > 0 && (
            <View
              style={[
                styles.card,
                { backgroundColor: theme.surface, borderColor: theme.border },
              ]}
            >
              <View style={styles.cardHeader}>
                <Text style={[styles.cardTitle, { color: theme.text }]}>
                  Recent Check-ins
                </Text>
                <Text
                  style={{
                    color: theme.muted,
                    fontSize: 12.5,
                    fontVariant: ["tabular-nums"],
                  }}
                >
                  {moodEntries.length} total
                </Text>
              </View>
              <View
                style={[
                  styles.groupedList,
                  { borderColor: theme.border, backgroundColor: theme.bg },
                ]}
              >
                {recentMoods.map((entry, idx) => {
                  const opt = MOOD_OPTIONS.find((m) => m.id === entry.mood);
                  const dateLabel = new Date(entry.timestamp).toLocaleString([], {
                    month: "short",
                    day: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                  });
                  return (
                    <View
                      key={entry.id}
                      style={[
                        styles.moodRowItem,
                        idx > 0 && { borderTopWidth: 1, borderTopColor: theme.border },
                      ]}
                    >
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 9, flex: 1, minWidth: 0 }}>
                        <View
                          style={[
                            styles.moodDot,
                            { backgroundColor: opt?.color ?? theme.accent },
                          ]}
                        />
                        <View style={{ flex: 1, minWidth: 0 }}>
                          <Text style={{ color: theme.text, fontWeight: "600", fontSize: 14 }}>
                            {opt?.label ?? entry.mood}
                          </Text>
                          {entry.note ? (
                            <Text
                              style={{ color: theme.muted, fontSize: 12.5, marginTop: 1 }}
                              numberOfLines={2}
                            >
                              {entry.note}
                            </Text>
                          ) : null}
                        </View>
                      </View>
                      <Text
                        style={{
                          color: theme.muted,
                          fontSize: 12,
                          fontVariant: ["tabular-nums"],
                        }}
                      >
                        {dateLabel}
                      </Text>
                    </View>
                  );
                })}
              </View>
            </View>
          )}
        </View>
      </ScrollView>
    );
  }

  // --- Sub-Page 3: Personal Memory ---
  if (subPage === "memory") {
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
        keyboardShouldPersistTaps="handled"
      >
        <View style={{ width: "100%", maxWidth, gap: 20 }}>
          <SubPageHeader
            title="Personal Memory"
            subtitle="Facts, goals, preferences, and past chat summaries Aira keeps in mind."
            onBack={() => setSubPage(null)}
            theme={theme}
            typo={typo}
          />

          <View
            style={[
              styles.card,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
          >
            <View style={styles.cardHeader}>
              <Text style={[styles.cardTitle, { color: theme.text }]}>
                Add Memory
              </Text>
              <Text
                style={{
                  color: theme.muted,
                  fontSize: 12.5,
                  fontVariant: ["tabular-nums"],
                }}
              >
                {memories.length} saved
              </Text>
            </View>

            <View style={styles.catRow}>
              {MEMORY_CATEGORIES.map((cat) => {
                const active = memoryCategory === cat;
                return (
                  <TouchableOpacity
                    key={cat}
                    activeOpacity={0.75}
                    onPress={() => setMemoryCategory(cat)}
                    style={[
                      styles.catChip,
                      {
                        backgroundColor: active ? theme.accentSoft : "transparent",
                        borderColor: active ? theme.accent : theme.border,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        fontSize: 12,
                        fontWeight: active ? "700" : "500",
                        color: active ? theme.accent : theme.muted,
                        textTransform: "capitalize",
                      }}
                    >
                      {cat}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={styles.memoryInputRow}>
              <TextInput
                style={[
                  styles.memoryInput,
                  {
                    backgroundColor: theme.bg,
                    color: theme.text,
                    borderColor: theme.border,
                  },
                ]}
                placeholder="e.g., Preparing for finals, prefer concise replies"
                placeholderTextColor={theme.muted}
                value={memoryInput}
                onChangeText={setMemoryInput}
              />
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={handleSaveMemory}
                disabled={!memoryInput.trim()}
                style={[
                  styles.addBtn,
                  {
                    backgroundColor: memoryInput.trim()
                      ? theme.accent
                      : theme.surfaceAlt,
                  },
                ]}
              >
                <Text
                  style={{
                    color: memoryInput.trim() ? "#FFFFFF" : theme.muted,
                    fontWeight: "700",
                    fontSize: 13.5,
                  }}
                >
                  Save
                </Text>
              </TouchableOpacity>
            </View>

            {memories.length > 0 && (
              <View
                style={[
                  styles.groupedList,
                  { borderColor: theme.border, backgroundColor: theme.bg },
                ]}
              >
                {memories.map((mem, idx) => {
                  const isEditingThis = editingMemoryId === mem.id;
                  return (
                    <View
                      key={mem.id}
                      style={[
                        styles.memoryItem,
                        idx > 0 && { borderTopWidth: 1, borderTopColor: theme.border },
                      ]}
                    >
                      <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                          <Text
                            style={{
                              color: theme.warm,
                              fontSize: 10.5,
                              fontWeight: "700",
                              textTransform: "uppercase",
                              letterSpacing: 0.7,
                            }}
                          >
                            {mem.category}
                          </Text>
                          {mem.pinned && (
                            <Text
                              style={{
                                color: theme.accent,
                                fontSize: 10,
                                fontWeight: "700",
                                textTransform: "uppercase",
                                letterSpacing: 0.6,
                              }}
                            >
                              ★ PINNED
                            </Text>
                          )}
                        </View>
                        {isEditingThis ? (
                          <View style={{ gap: 8, marginTop: 2 }}>
                            <TextInput
                              style={[
                                styles.memoryInput,
                                {
                                  backgroundColor: theme.surface,
                                  color: theme.text,
                                  borderColor: theme.accent,
                                },
                              ]}
                              value={editingMemoryFact}
                              onChangeText={setEditingMemoryFact}
                              multiline
                            />
                            <View style={{ flexDirection: "row", gap: 12 }}>
                              <TouchableOpacity
                                onPress={() => {
                                  if (editingMemoryFact.trim() && onUpdateMemory) {
                                    onUpdateMemory(mem.id, { fact: editingMemoryFact.trim() });
                                  }
                                  setEditingMemoryId(null);
                                }}
                              >
                                <Text style={{ color: theme.accent, fontSize: 12.5, fontWeight: "700" }}>
                                  Save
                                </Text>
                              </TouchableOpacity>
                              <TouchableOpacity onPress={() => setEditingMemoryId(null)}>
                                <Text style={{ color: theme.muted, fontSize: 12.5, fontWeight: "600" }}>
                                  Cancel
                                </Text>
                              </TouchableOpacity>
                            </View>
                          </View>
                        ) : (
                          <Text style={{ color: theme.text, fontSize: 13.5, lineHeight: 19 }}>
                            {mem.fact}
                          </Text>
                        )}
                      </View>
                      {!isEditingThis && (
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 10, flexShrink: 0 }}>
                          {onUpdateMemory && (
                            <>
                              <TouchableOpacity
                                activeOpacity={0.7}
                                onPress={() => onUpdateMemory(mem.id, { pinned: !mem.pinned })}
                                hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
                              >
                                <Text
                                  style={{
                                    color: mem.pinned ? theme.accent : theme.muted,
                                    fontSize: 12.5,
                                    fontWeight: "700",
                                  }}
                                >
                                  {mem.pinned ? "Unpin" : "Pin"}
                                </Text>
                              </TouchableOpacity>
                              <TouchableOpacity
                                activeOpacity={0.7}
                                onPress={() => {
                                  setEditingMemoryId(mem.id);
                                  setEditingMemoryFact(mem.fact);
                                }}
                                hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
                              >
                                <Text style={{ color: theme.muted, fontSize: 12.5, fontWeight: "600" }}>
                                  Edit
                                </Text>
                              </TouchableOpacity>
                            </>
                          )}
                          <TouchableOpacity
                            activeOpacity={0.7}
                            onPress={() => onDeleteMemory(mem.id)}
                            hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
                          >
                            <Text style={{ color: theme.muted, fontSize: 12.5, fontWeight: "600" }}>
                              Remove
                            </Text>
                          </TouchableOpacity>
                        </View>
                      )}
                    </View>
                  );
                })}
              </View>
            )}
          </View>
        </View>
      </ScrollView>
    );
  }

  // --- Sub-Page 4: Support & Helplines ---
  if (subPage === "helplines") {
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
        <View style={{ width: "100%", maxWidth, gap: 20 }}>
          <SubPageHeader
            title="Support & Helplines"
            subtitle="Free, confidential helplines. Tap any resource to call or open."
            onBack={() => setSubPage(null)}
            theme={theme}
            typo={typo}
          />

          <View
            style={[
              styles.card,
              { backgroundColor: theme.crisisBg, borderColor: theme.crisisBorder },
            ]}
          >
            <View style={{ gap: 8 }}>
              {CRISIS_FALLBACK.resources.map((r) => (
                <TouchableOpacity
                  key={r.name}
                  activeOpacity={0.78}
                  onPress={() => onOpenResource(r.contact)}
                  style={[
                    styles.resourceBtn,
                    { backgroundColor: theme.surface, borderColor: theme.crisisBorder },
                  ]}
                >
                  <Text style={[typo.rowTitle, { color: theme.text, fontSize: typo.scale(13.5), flexShrink: 1 }]}>
                    {r.name}
                  </Text>
                  <Text style={[typo.mono, { color: theme.accent, fontWeight: "700", fontSize: typo.scale(12.5) }]}>
                    {r.contact}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </View>
      </ScrollView>
    );
  }

  // --- Root Calm & Insights Hub ---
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
            Calm &amp; Insights
          </Text>
          <Text style={[typo.bodySmall, { color: theme.muted }]}>
            Breathing exercises, mood trends, memory, and support resources.
          </Text>
        </View>

        {/* Quick 7-Day Mood Glance */}
        <TouchableOpacity
          activeOpacity={0.78}
          onPress={() => setSubPage("moods")}
          style={[
            styles.card,
            { backgroundColor: theme.surface, borderColor: theme.border },
          ]}
        >
          <View style={styles.cardHeader}>
            <Text style={[styles.sectionLabel, { color: theme.muted, paddingHorizontal: 0 }]}>
              THIS WEEK
            </Text>
            <Text style={{ color: theme.accent, fontSize: 12.5, fontWeight: "600" }}>
              Details ›
            </Text>
          </View>
          <View style={styles.weekStrip}>
            {last7Days.map((d) => (
              <View key={d.key} style={styles.weekDay}>
                <Text
                  style={{
                    color: d.isToday ? theme.text : theme.muted,
                    fontSize: 11,
                    fontWeight: d.isToday ? "700" : "500",
                  }}
                >
                  {d.dayInitial}
                </Text>
                <View
                  style={[
                    styles.weekDot,
                    d.color
                      ? { backgroundColor: d.color, borderColor: d.color }
                      : { backgroundColor: "transparent", borderColor: theme.border },
                  ]}
                />
              </View>
            ))}
          </View>
        </TouchableOpacity>

        {/* Wellness Tools & Insights Menu */}
        <View style={styles.section}>
          <Text style={[styles.sectionLabel, { color: theme.muted }]}>
            TOOLS &amp; INSIGHTS
          </Text>
          <View
            style={[
              styles.groupBox,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
          >
            <WellnessMenuRow
              title="Box Breathing · 4-4-4-4"
              subtitle="Guided 4-second inhale, hold, exhale, rest"
              accentColor={theme.accent}
              onPress={() => setSubPage("breathing")}
              theme={theme}
              typo={typo}
            />
            <WellnessMenuRow
              title="5-4-3-2-1 Grounding Reset"
              subtitle="Interactive 60-second sensory calm for overwhelm"
              accentColor={theme.warm}
              onPress={() => setSubPage("grounding")}
              theme={theme}
              typo={typo}
              bordered
            />
            <WellnessMenuRow
              title="Sleep & Wind-Down Mode"
              subtitle="4-7-8 sleep breathing, brain dump & gratitude"
              accentColor={theme.warm}
              onPress={() => setSubPage("winddown")}
              theme={theme}
              typo={typo}
              bordered
            />
            <WellnessMenuRow
              title="Thought Reframing (CBT)"
              subtitle="3-step calm perspective check for anxious thoughts"
              accentColor={theme.accent}
              onPress={() => setSubPage("reframe")}
              theme={theme}
              typo={typo}
              bordered
            />
            {weeklyDigest && (
              <WellnessMenuRow
                title="Weekly Reflection Digest"
                subtitle={`${weeklyDigest.windowLabel} · ${weeklyDigest.activeDays}/7 active days`}
                badge="7d"
                onPress={() => setSubPage("digest")}
                theme={theme}
                typo={typo}
                bordered
              />
            )}
            <WellnessMenuRow
              title="Mood Patterns & Check-ins"
              subtitle={
                moodEntries.length > 0
                  ? `${moodEntries.length} check-in${moodEntries.length === 1 ? "" : "s"} logged · breakdown & history`
                  : "Track how you feel over time"
              }
              badge={moodEntries.length > 0 ? String(moodEntries.length) : undefined}
              onPress={() => setSubPage("moods")}
              theme={theme}
              typo={typo}
              bordered
            />
            <WellnessMenuRow
              title="Personal Memory"
              subtitle={
                memories.length > 0
                  ? `${memories.length} saved facts & past chat context`
                  : "Add facts, goals, or preferences for Aira"
              }
              badge={memories.length > 0 ? String(memories.length) : undefined}
              onPress={() => setSubPage("memory")}
              theme={theme}
              typo={typo}
              bordered
            />
          </View>
        </View>

        {/* Support & Crisis Resources */}
        <View style={styles.section}>
          <Text style={[typo.sectionLabel, { color: theme.muted, paddingHorizontal: 2 }]}>
            SUPPORT
          </Text>
          <View
            style={[
              styles.groupBox,
              { backgroundColor: theme.crisisBg, borderColor: theme.crisisBorder },
            ]}
          >
            <WellnessMenuRow
              title="Support & Helplines"
              subtitle="Free, confidential 24/7 crisis resources"
              accentColor={theme.warm}
              onPress={() => setSubPage("helplines")}
              theme={theme}
              typo={typo}
            />
            {onSaveSafetyPlan && (
              <WellnessMenuRow
                title="Personal Safety Plan"
                subtitle={
                  hasSafetyPlanContent(safetyPlan ?? null)
                    ? "Saved · 1-tap SOS call/text contacts & calming steps"
                    : "Create your private crisis & SOS contact plan"
                }
                badge={hasSafetyPlanContent(safetyPlan ?? null) ? "Ready" : undefined}
                onPress={() => setSubPage("safetyplan")}
                theme={theme}
                typo={typo}
                bordered
              />
            )}
            {onOpenSessionPrep && (
              <WellnessMenuRow
                title="Therapist Session Prep"
                subtitle="Generate an anonymized summary to share with a real therapist"
                onPress={onOpenSessionPrep}
                theme={theme}
                typo={typo}
                bordered
              />
            )}
            {onOpenCalendarEvents && (
              <WellnessMenuRow
                title="Upcoming Stressful Events"
                subtitle="Opt-in anticipation check-ins before exams, interviews & deadlines"
                onPress={onOpenCalendarEvents}
                theme={theme}
                typo={typo}
                bordered
              />
            )}
          </View>
        </View>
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
  section: { gap: 8 },
  sectionLabel: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1,
    paddingHorizontal: 2,
  },
  groupBox: {
    borderRadius: 16,
    borderWidth: 1,
    overflow: "hidden",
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
  card: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 18,
    gap: 12,
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  cardTitle: { fontSize: 16.5, fontWeight: "700", letterSpacing: -0.2 },
  orbArea: {
    height: 200,
    alignItems: "center",
    justifyContent: "center",
  },
  breathRing: {
    width: 126,
    height: 126,
    borderRadius: 63,
    alignItems: "center",
    justifyContent: "center",
  },
  breathCore: {
    width: 82,
    height: 82,
    borderRadius: 41,
    alignItems: "center",
    justifyContent: "center",
  },
  breathLabel: { color: "#FFFFFF", fontWeight: "700", fontSize: 14 },
  primaryBtn: {
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: "center",
  },
  weekStrip: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 6,
    paddingHorizontal: 4,
  },
  weekDay: { alignItems: "center", gap: 6 },
  weekDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 1.5,
  },
  barLabelRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  moodDot: { width: 8, height: 8, borderRadius: 4 },
  barTrack: { height: 7, borderRadius: 4, overflow: "hidden" },
  barFill: { height: "100%", borderRadius: 4 },
  catRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  catChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 99,
    borderWidth: 1,
  },
  memoryInputRow: { flexDirection: "row", gap: 8, alignItems: "center" },
  memoryInput: {
    flex: 1,
    minWidth: 0,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  addBtn: {
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: 12,
    flexShrink: 0,
  },
  groupedList: {
    borderWidth: 1,
    borderRadius: 12,
    overflow: "hidden",
  },
  memoryItem: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  moodRowItem: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  resourceBtn: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
});
