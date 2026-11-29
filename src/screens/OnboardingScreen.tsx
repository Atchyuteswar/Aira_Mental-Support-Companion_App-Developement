import React, { useEffect, useState } from "react";
import {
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
import { ModelDownloadBanner } from "../components/ModelDownloadBanner";
import { BreathingOrb, FadeInView, ScalePressable } from "../components/Motion";
import { DownloadProgressInfo } from "../llm";
import { createDefaultProfile, SupportStyle, UserProfile } from "../profileStorage";
import { AppTheme, serifFont } from "../theme";
import { ModelStatus } from "./HomeScreen";

const PRONOUN_OPTIONS = [
  "she / her",
  "he / him",
  "they / them",
  "prefer not to say",
];

const FOCUS_OPTIONS = [
  "Anxiety & stress",
  "Overthinking",
  "Sleep & rest",
  "Work or study burnout",
  "Loneliness",
  "Low mood",
  "Relationships",
  "Daily reflection",
  "Building habits",
];

const COPING_QUICK_CHIPS = [
  "Quiet walks",
  "Deep breathing",
  "Journaling",
  "Music",
  "Talking it out",
  "Taking a break from screens",
];

const STYLE_OPTIONS: {
  id: SupportStyle;
  title: string;
  desc: string;
}[] = [
  {
    id: "warm",
    title: "Warm & gentle",
    desc: "Patient, empathetic listening with soft pacing.",
  },
  {
    id: "direct",
    title: "Plain & direct",
    desc: "Honest, grounded, brief replies without fluff.",
  },
  {
    id: "coach",
    title: "Practical coach",
    desc: "Helps turn messy thoughts into one concrete next step.",
  },
];

export function OnboardingScreen({
  theme,
  horizontalPad,
  isWide,
  initialProfile,
  defaultName,
  isEditing = false,
  modelStatus,
  downloadProgress,
  downloadProgressInfo,
  targetModelVersion,
  pausedDownloadPercent,
  onResumeModelDownload,
  onPauseModelDownload,
  onComplete,
  onSkip,
}: {
  theme: AppTheme;
  horizontalPad: number;
  isWide: boolean;
  initialProfile: UserProfile | null;
  defaultName?: string;
  isEditing?: boolean;
  modelStatus?: ModelStatus;
  downloadProgress?: number;
  downloadProgressInfo?: DownloadProgressInfo | null;
  targetModelVersion?: string;
  pausedDownloadPercent?: number | null;
  onResumeModelDownload?: () => void;
  onPauseModelDownload?: () => void;
  onComplete: (profile: UserProfile) => Promise<void> | void;
  onSkip?: () => void;
}) {
  const base = initialProfile ?? createDefaultProfile(defaultName || "");
  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [preferredName, setPreferredName] = useState(
    base.preferredName || defaultName || "",
  );
  const [pronouns, setPronouns] = useState(base.pronouns);
  const [aboutMe, setAboutMe] = useState(base.aboutMe);
  const [focusAreas, setFocusAreas] = useState<string[]>(base.focusAreas);
  const [copingPreferences, setCopingPreferences] = useState(
    base.copingPreferences,
  );
  const [supportStyle, setSupportStyle] = useState<SupportStyle>(
    base.supportStyle,
  );
  const [triggersToAvoid, setTriggersToAvoid] = useState(base.triggersToAvoid);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (Platform.OS !== "android" || !isEditing || !onSkip) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      onSkip();
      return true;
    });
    return () => sub.remove();
  }, [isEditing, onSkip]);

  const toggleFocus = (item: string) => {
    setFocusAreas((prev) =>
      prev.includes(item) ? prev.filter((x) => x !== item) : [...prev, item],
    );
  };

  const appendCopingChip = (chip: string) => {
    setCopingPreferences((prev) => {
      const current = prev.trim();
      if (!current) return chip;
      if (current.toLowerCase().includes(chip.toLowerCase())) return prev;
      return `${current}, ${chip}`;
    });
  };

  const handleFinish = async () => {
    if (saving) return;
    setSaving(true);
    try {
      await onComplete({
        preferredName: preferredName.trim(),
        pronouns: pronouns.trim(),
        focusAreas,
        supportStyle,
        triggersToAvoid: triggersToAvoid.trim(),
        copingPreferences: copingPreferences.trim(),
        aboutMe: aboutMe.trim(),
        onboardingCompleted: true,
        updatedAt: new Date().toISOString(),
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: theme.bg }}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          { paddingHorizontal: horizontalPad },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View
          style={[
            styles.card,
            {
              backgroundColor: theme.surface,
              borderColor: theme.border,
              maxWidth: isWide ? 540 : "100%",
            },
          ]}
        >
          {/* Top Progress + Header */}
          <View style={styles.topRow}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <BreathingOrb
                outerColor={theme.accentSoft}
                innerColor={theme.accent}
                size={34}
                coreSize={11}
              />
              <Text style={{ color: theme.muted, fontSize: 12, fontWeight: "700", letterSpacing: 0.6 }}>
                STEP {step + 1} OF 3
              </Text>
            </View>
            {onSkip && (
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={onSkip}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Text style={{ color: theme.muted, fontSize: 13, fontWeight: "600" }}>
                  {isEditing ? "Cancel" : "Skip for now"}
                </Text>
              </TouchableOpacity>
            )}
          </View>

          <View style={styles.stepBarRow}>
            {[0, 1, 2].map((idx) => (
              <View
                key={idx}
                style={[
                  styles.stepBarSeg,
                  {
                    backgroundColor:
                      idx <= step ? theme.accent : theme.surfaceAlt,
                  },
                ]}
              />
            ))}
          </View>

          {modelStatus &&
            (modelStatus === "downloading" ||
              modelStatus === "loading" ||
              modelStatus === "ready" ||
              modelStatus === "error" ||
              (typeof pausedDownloadPercent === "number" && pausedDownloadPercent > 0)) && (
              <ModelDownloadBanner
                theme={theme}
                modelStatus={modelStatus}
                progress={downloadProgress ?? 0}
                progressInfo={downloadProgressInfo}
                targetVersion={targetModelVersion ?? "v1"}
                pausedPercent={pausedDownloadPercent}
                onResumeOrRetry={onResumeModelDownload}
                onPause={onPauseModelDownload}
              />
            )}

          {/* STEP 1: Identity & Life Context */}
          {step === 0 && (
            <FadeInView key="step-0" distance={10} style={styles.stepBody}>
              <Text style={[styles.title, { color: theme.text, fontFamily: serifFont }]}>
                Let Aira get to know you
              </Text>
              <Text style={[styles.subtitle, { color: theme.muted }]}>
                This becomes Aira’s long-term memory of who you are, so you don’t have to re-explain yourself every chat.
              </Text>

              <View style={styles.fieldGroup}>
                <Text style={[styles.label, { color: theme.text }]}>
                  What should Aira call you?
                </Text>
                <TextInput
                  value={preferredName}
                  onChangeText={setPreferredName}
                  placeholder="First name or nickname"
                  placeholderTextColor={theme.muted}
                  style={[
                    styles.input,
                    {
                      backgroundColor: theme.bg,
                      color: theme.text,
                      borderColor: theme.border,
                    },
                  ]}
                />
              </View>

              <View style={styles.fieldGroup}>
                <Text style={[styles.label, { color: theme.text }]}>
                  Pronouns (optional)
                </Text>
                <View style={styles.chipWrap}>
                  {PRONOUN_OPTIONS.map((p) => {
                    const active = pronouns.toLowerCase() === p;
                    return (
                      <TouchableOpacity
                        key={p}
                        activeOpacity={0.75}
                        onPress={() => setPronouns(active ? "" : p)}
                        style={[
                          styles.chip,
                          {
                            backgroundColor: active
                              ? theme.accentSoft
                              : theme.bg,
                            borderColor: active ? theme.accent : theme.border,
                          },
                        ]}
                      >
                        <Text
                          style={{
                            color: active ? theme.accent : theme.muted,
                            fontSize: 12.5,
                            fontWeight: active ? "700" : "500",
                          }}
                        >
                          {p}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              <View style={styles.fieldGroup}>
                <Text style={[styles.label, { color: theme.text }]}>
                  A little context about your life right now (optional)
                </Text>
                <TextInput
                  value={aboutMe}
                  onChangeText={setAboutMe}
                  placeholder="e.g., College final year, working night shifts, living away from family..."
                  placeholderTextColor={theme.muted}
                  multiline
                  numberOfLines={3}
                  textAlignVertical="top"
                  style={[
                    styles.input,
                    styles.textarea,
                    {
                      backgroundColor: theme.bg,
                      color: theme.text,
                      borderColor: theme.border,
                    },
                  ]}
                />
              </View>
            </FadeInView>
          )}

          {/* STEP 2: Focus Areas & Grounding */}
          {step === 1 && (
            <FadeInView key="step-1" distance={10} style={styles.stepBody}>
              <Text style={[styles.title, { color: theme.text, fontFamily: serifFont }]}>
                What brings you here?
              </Text>
              <Text style={[styles.subtitle, { color: theme.muted }]}>
                Pick anything on your mind lately. Aira will keep these themes in context during check-ins and chats.
              </Text>

              <View style={styles.chipWrap}>
                {FOCUS_OPTIONS.map((item) => {
                  const active = focusAreas.includes(item);
                  return (
                    <ScalePressable
                      key={item}
                      scaleTo={0.95}
                      onPress={() => toggleFocus(item)}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: active
                            ? theme.accentSoft
                            : theme.bg,
                          borderColor: active ? theme.accent : theme.border,
                        },
                      ]}
                    >
                      <Text
                        style={{
                          color: active ? theme.accent : theme.text,
                          fontSize: 13,
                          fontWeight: active ? "700" : "500",
                        }}
                      >
                        {item}
                      </Text>
                    </ScalePressable>
                  );
                })}
              </View>

              <View style={styles.fieldGroup}>
                <Text style={[styles.label, { color: theme.text }]}>
                  What usually helps when things feel heavy?
                </Text>
                <View style={styles.chipWrap}>
                  {COPING_QUICK_CHIPS.map((c) => (
                    <TouchableOpacity
                      key={c}
                      activeOpacity={0.75}
                      onPress={() => appendCopingChip(c)}
                      style={[
                        styles.smallChip,
                        { backgroundColor: theme.bg, borderColor: theme.border },
                      ]}
                    >
                      <Text style={{ color: theme.muted, fontSize: 12 }}>
                        + {c}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
                <TextInput
                  value={copingPreferences}
                  onChangeText={setCopingPreferences}
                  placeholder="e.g., Quiet walks, talking it through, breathing slowly..."
                  placeholderTextColor={theme.muted}
                  multiline
                  numberOfLines={2}
                  textAlignVertical="top"
                  style={[
                    styles.input,
                    {
                      backgroundColor: theme.bg,
                      color: theme.text,
                      borderColor: theme.border,
                      minHeight: 68,
                    },
                  ]}
                />
              </View>
            </FadeInView>
          )}

          {/* STEP 3: Support Style & Boundaries */}
          {step === 2 && (
            <FadeInView key="step-2" distance={10} style={styles.stepBody}>
              <Text style={[styles.title, { color: theme.text, fontFamily: serifFont }]}>
                How should Aira talk with you?
              </Text>
              <Text style={[styles.subtitle, { color: theme.muted }]}>
                Choose your preferred tone and any boundaries Aira should always respect.
              </Text>

              <View style={{ gap: 9 }}>
                {STYLE_OPTIONS.map((opt) => {
                  const active = supportStyle === opt.id;
                  return (
                    <ScalePressable
                      key={opt.id}
                      scaleTo={0.98}
                      onPress={() => setSupportStyle(opt.id)}
                      style={[
                        styles.styleCard,
                        {
                          backgroundColor: active
                            ? theme.accentSoft
                            : theme.bg,
                          borderColor: active ? theme.accent : theme.border,
                        },
                      ]}
                    >
                      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                        <Text
                          style={{
                            color: active ? theme.accent : theme.text,
                            fontSize: 14.5,
                            fontWeight: "700",
                          }}
                        >
                          {opt.title}
                        </Text>
                        <Text style={{ color: theme.muted, fontSize: 12.5, lineHeight: 18 }}>
                          {opt.desc}
                        </Text>
                      </View>
                      <View
                        style={[
                          styles.radioOuter,
                          { borderColor: active ? theme.accent : theme.border },
                        ]}
                      >
                        {active && (
                          <View
                            style={[
                              styles.radioInner,
                              { backgroundColor: theme.accent },
                            ]}
                          />
                        )}
                      </View>
                    </ScalePressable>
                  );
                })}
              </View>

              <View style={styles.fieldGroup}>
                <Text style={[styles.label, { color: theme.text }]}>
                  Anything to avoid or handle gently? (optional)
                </Text>
                <TextInput
                  value={triggersToAvoid}
                  onChangeText={setTriggersToAvoid}
                  placeholder="e.g., Don't give cliché pep talks, avoid asking about family..."
                  placeholderTextColor={theme.muted}
                  multiline
                  numberOfLines={2}
                  textAlignVertical="top"
                  style={[
                    styles.input,
                    {
                      backgroundColor: theme.bg,
                      color: theme.text,
                      borderColor: theme.border,
                      minHeight: 68,
                    },
                  ]}
                />
              </View>

              <View
                style={[
                  styles.privacyNote,
                  { backgroundColor: theme.bg, borderColor: theme.border },
                ]}
              >
                <Text style={{ color: theme.muted, fontSize: 12, lineHeight: 17.5 }}>
                  Encrypted on your device and in your synced profile. Both Cloud AI and On-Device AI use this context, and you can edit it anytime in Settings.
                </Text>
              </View>
            </FadeInView>
          )}

          {/* Footer Navigation */}
          <View style={styles.footerRow}>
            {step > 0 ? (
              <TouchableOpacity
                activeOpacity={0.75}
                onPress={() => setStep((s) => (s === 2 ? 1 : 0))}
                style={[
                  styles.backBtn,
                  { borderColor: theme.border, backgroundColor: theme.bg },
                ]}
              >
                <Text style={{ color: theme.text, fontWeight: "600", fontSize: 14 }}>
                  Back
                </Text>
              </TouchableOpacity>
            ) : (
              <View />
            )}

            <ScalePressable
              scaleTo={0.97}
              onPress={() => {
                if (step < 2) {
                  setStep((s) => (s === 0 ? 1 : 2));
                } else {
                  handleFinish();
                }
              }}
              disabled={saving}
              style={[
                styles.primaryBtn,
                { backgroundColor: theme.accent, opacity: saving ? 0.65 : 1 },
              ]}
            >
              <Text style={styles.primaryBtnText}>
                {step < 2
                  ? "Continue"
                  : saving
                    ? "Saving..."
                    : isEditing
                      ? "Save Profile"
                      : "Start with Aira"}
              </Text>
            </ScalePressable>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flexGrow: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 24,
  },
  card: {
    width: "100%",
    padding: 22,
    borderRadius: 24,
    borderWidth: 1,
    gap: 16,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  stepBarRow: {
    flexDirection: "row",
    gap: 6,
  },
  stepBarSeg: {
    flex: 1,
    height: 4,
    borderRadius: 99,
  },
  stepBody: {
    gap: 14,
  },
  title: {
    fontSize: 24,
    fontWeight: "700",
    letterSpacing: -0.4,
  },
  subtitle: {
    fontSize: 13.5,
    lineHeight: 19.5,
  },
  fieldGroup: {
    gap: 7,
  },
  label: {
    fontSize: 13,
    fontWeight: "600",
  },
  input: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 13,
    borderWidth: 1,
    fontSize: 14.5,
  },
  textarea: {
    minHeight: 84,
  },
  chipWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  chip: {
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  smallChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  styleCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 13,
    borderRadius: 14,
    borderWidth: 1,
  },
  radioOuter: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  privacyNote: {
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  footerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    marginTop: 4,
  },
  backBtn: {
    paddingHorizontal: 18,
    paddingVertical: 13,
    borderRadius: 13,
    borderWidth: 1,
    minHeight: 46,
    justifyContent: "center",
  },
  primaryBtn: {
    paddingHorizontal: 22,
    paddingVertical: 13,
    borderRadius: 13,
    minHeight: 46,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryBtnText: {
    color: "#FFFFFF",
    fontWeight: "700",
    fontSize: 14.5,
  },
});
