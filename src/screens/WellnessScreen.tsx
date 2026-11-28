import React, { useEffect, useRef, useState } from "react";
import {
  Animated,
  Easing,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { BackendInsights, CompanionMemory } from "../api";
import { MOOD_OPTIONS, MoodEntry } from "../moodStorage";
import { CRISIS_FALLBACK } from "../safety";
import { AppTheme, serifFont } from "../theme";

type BreathPhase = "Inhale" | "Hold" | "Exhale" | "Rest";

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

export function WellnessScreen({
  theme,
  horizontalPad,
  maxWidth,
  isCompact = false,
  isTablet = false,
  moodEntries,
  memories,
  insights,
  onRefreshInsights,
  onAddMemory,
  onDeleteMemory,
  onOpenResource,
}: {
  theme: AppTheme;
  horizontalPad: number;
  maxWidth: number | `${number}%`;
  isCompact?: boolean;
  isTablet?: boolean;
  moodEntries: MoodEntry[];
  memories: CompanionMemory[];
  insights: BackendInsights | null;
  onRefreshInsights: () => void;
  onAddMemory: (fact: string, category: CompanionMemory["category"]) => void;
  onDeleteMemory: (id: string) => void;
  onOpenResource: (contact: string) => void;
}) {
  const [breathing, setBreathing] = useState(false);
  const [phaseIdx, setPhaseIdx] = useState(0);
  const [memoryInput, setMemoryInput] = useState("");
  const [memoryCategory, setMemoryCategory] =
    useState<CompanionMemory["category"]>("context");
  const scaleAnim = useRef(new Animated.Value(0.88)).current;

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
  }, [breathing]);

  const localCounts = moodEntries.reduce<Record<string, number>>((acc, e) => {
    acc[e.mood] = (acc[e.mood] || 0) + 1;
    return acc;
  }, {});
  const displayCounts = insights?.mood_counts ?? localCounts;
  const totalForBars = Math.max(
    1,
    Object.values(displayCounts).reduce((a, b) => a + b, 0),
  );
  const recentMoods = moodEntries.slice(0, 6);

  // Build 7-day mood strip (oldest -> today)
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
        <View style={{ gap: 4 }}>
          <Text
            style={[
              styles.pageTitle,
              {
                color: theme.text,
                fontFamily: serifFont,
                fontSize: isCompact ? 26 : isTablet ? 34 : 30,
              },
            ]}
          >
            Calm & Insights
          </Text>
          <Text style={[styles.pageSub, { color: theme.muted }]}>
            Breathing, mood history, and what your companion remembers.
          </Text>
        </View>

        <View
          style={{
            flexDirection: isTablet ? "row" : "column",
            gap: 18,
            alignItems: isTablet ? "stretch" : undefined,
          }}
        >
        {/* Box Breathing */}
        <View
          style={[
            styles.card,
            {
              backgroundColor: theme.surface,
              borderColor: theme.border,
              flex: isTablet ? 1 : undefined,
            },
          ]}
        >
          <View>
            <Text style={[styles.cardTitle, { color: theme.text }]}>
              Box Breathing · 4-4-4-4
            </Text>
            <Text style={{ color: theme.muted, fontSize: 13, marginTop: 2 }}>
              Four-second counts: inhale, hold, exhale, rest.
            </Text>
          </View>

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

        {/* Mood Patterns & Reflection */}
        <View
          style={[
            styles.card,
            {
              backgroundColor: theme.surface,
              borderColor: theme.border,
              flex: isTablet ? 1 : undefined,
            },
          ]}
        >
          <View style={styles.cardHeader}>
            <Text style={[styles.cardTitle, { color: theme.text }]}>
              Mood Patterns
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

          {/* 7-day strip */}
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
        </View>

        {/* Companion Memory */}
        <View
          style={[
            styles.card,
            { backgroundColor: theme.surface, borderColor: theme.border },
          ]}
        >
          <View style={styles.cardHeader}>
            <Text style={[styles.cardTitle, { color: theme.text }]}>
              Personal Memory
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
          <Text style={{ color: theme.muted, fontSize: 13, lineHeight: 18.5 }}>
            Facts, goals, or preferences your companion keeps in mind across every conversation.
          </Text>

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
              {memories.map((mem, idx) => (
                <View
                  key={mem.id}
                  style={[
                    styles.memoryItem,
                    idx > 0 && { borderTopWidth: 1, borderTopColor: theme.border },
                  ]}
                >
                  <View style={{ flex: 1, gap: 2 }}>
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
                    <Text style={{ color: theme.text, fontSize: 13.5, lineHeight: 19 }}>
                      {mem.fact}
                    </Text>
                  </View>
                  <TouchableOpacity
                    activeOpacity={0.7}
                    onPress={() => onDeleteMemory(mem.id)}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Text style={{ color: theme.muted, fontSize: 12.5, fontWeight: "600" }}>
                      Remove
                    </Text>
                  </TouchableOpacity>
                </View>
              ))}
            </View>
          )}
        </View>

        {/* Recent Check-ins */}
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
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 9, flex: 1 }}>
                      <View
                        style={[
                          styles.moodDot,
                          { backgroundColor: opt?.color ?? theme.accent },
                        ]}
                      />
                      <View style={{ flex: 1 }}>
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

        {/* Support & Helplines */}
        <View
          style={[
            styles.card,
            { backgroundColor: theme.crisisBg, borderColor: theme.crisisBorder },
          ]}
        >
          <Text style={[styles.cardTitle, { color: theme.text }]}>
            Support & Helplines
          </Text>
          <Text style={{ color: theme.muted, fontSize: 13.5, lineHeight: 19 }}>
            Free, confidential helplines. Tap to call or open.
          </Text>
          <View style={{ gap: 8, marginTop: 2 }}>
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
                <Text style={{ color: theme.text, fontWeight: "700", fontSize: 13.5 }}>
                  {r.name}
                </Text>
                <Text style={{ color: theme.accent, fontWeight: "600", fontSize: 13 }}>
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

const styles = StyleSheet.create({
  pageTitle: { fontSize: 30, fontWeight: "700", letterSpacing: -0.5 },
  pageSub: { fontSize: 14, lineHeight: 20 },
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
  cardTitle: { fontSize: 16, fontWeight: "700", letterSpacing: -0.2 },
  orbArea: {
    height: 156,
    justifyContent: "center",
    alignItems: "center",
  },
  breathRing: {
    width: 106,
    height: 106,
    borderRadius: 53,
    justifyContent: "center",
    alignItems: "center",
  },
  breathCore: {
    width: 72,
    height: 72,
    borderRadius: 36,
    justifyContent: "center",
    alignItems: "center",
  },
  breathLabel: {
    color: "#FFFFFF",
    fontWeight: "700",
    fontSize: 13.5,
  },
  primaryBtn: {
    paddingVertical: 13,
    borderRadius: 14,
    alignItems: "center",
    minHeight: 46,
    justifyContent: "center",
  },
  moodDot: { width: 8, height: 8, borderRadius: 4 },
  weekStrip: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 6,
    paddingHorizontal: 4,
  },
  weekDay: {
    alignItems: "center",
    gap: 6,
  },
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
  barTrack: {
    height: 7,
    borderRadius: 99,
    overflow: "hidden",
  },
  barFill: {
    height: "100%",
    borderRadius: 99,
  },
  catRow: {
    flexDirection: "row",
    gap: 8,
  },
  catChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 99,
    borderWidth: 1,
  },
  memoryInputRow: {
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
  },
  memoryInput: {
    flex: 1,
    paddingHorizontal: 13,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    fontSize: 13.5,
  },
  addBtn: {
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
    minHeight: 42,
  },
  groupedList: {
    borderRadius: 12,
    borderWidth: 1,
    overflow: "hidden",
  },
  memoryItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 13,
    paddingVertical: 11,
  },
  moodRowItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 13,
    paddingVertical: 11,
  },
  resourceBtn: {
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    gap: 3,
  },
});
