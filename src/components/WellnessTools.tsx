import React, { useEffect, useState } from "react";
import {
  Alert,
  Linking,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import {
  buildSosSmsUrl,
  buildSosTelUrl,
  createEmptySafetyPlan,
  formatContactLine,
  parseTrustedContacts,
  SafetyPlan,
} from "../safetyPlanStorage";
import { AppTheme } from "../theme";
import { AppTypography } from "../typography";

// --- 1. Sleep & Wind-Down Routine (Brain Dump + Gratitude + 4-7-8 Breathing) ---
const SLEEP_PHASES = [
  { label: "Inhale", seconds: 4 },
  { label: "Hold", seconds: 7 },
  { label: "Exhale slowly", seconds: 8 },
];

export function WindDownTool({
  theme,
  typo,
  onSaveToJournal,
  onDone,
}: {
  theme: AppTheme;
  typo: AppTypography;
  onSaveToJournal?: (body: string) => void;
  onDone: () => void;
}) {
  const [brainDump, setBrainDump] = useState("");
  const [gratitude, setGratitude] = useState("");
  const [runningBreath, setRunningBreath] = useState(false);
  const [breathState, setBreathState] = useState({
    phaseIdx: 0,
    countdown: SLEEP_PHASES[0].seconds,
  });

  useEffect(() => {
    if (!runningBreath) {
      setBreathState({ phaseIdx: 0, countdown: SLEEP_PHASES[0].seconds });
      return;
    }
    const timer = setInterval(() => {
      setBreathState((prev) => {
        if (prev.countdown > 1) {
          return { phaseIdx: prev.phaseIdx, countdown: prev.countdown - 1 };
        }
        const nextIdx = (prev.phaseIdx + 1) % SLEEP_PHASES.length;
        return { phaseIdx: nextIdx, countdown: SLEEP_PHASES[nextIdx].seconds };
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [runningBreath]);

  const { phaseIdx, countdown } = breathState;

  const handleSaveEvening = () => {
    const parts: string[] = [];
    if (brainDump.trim()) parts.push(`Evening brain dump:\n${brainDump.trim()}`);
    if (gratitude.trim()) parts.push(`Grateful for tonight:\n${gratitude.trim()}`);
    if (parts.length > 0 && onSaveToJournal) {
      onSaveToJournal(parts.join("\n\n"));
      setBrainDump("");
      setGratitude("");
      Alert.alert("Saved to Journal", "Your evening wind-down note has been saved.");
    }
  };

  return (
    <View style={{ gap: 16 }}>
      {/* Warm-dimmed 4-7-8 Breathing Card */}
      <View
        style={[
          styles.card,
          { backgroundColor: theme.surface, borderColor: `${theme.warm}55` },
        ]}
      >
        <Text style={[typo.sectionLabel, { color: theme.warm }]}>
          4-7-8 SLEEP BREATHING
        </Text>
        <Text style={[typo.bodySmall, { color: theme.muted }]}>
          Inhale 4s · Hold 7s · Exhale 8s to quiet your nervous system before sleep.
        </Text>
        <View
          style={{
            paddingVertical: 16,
            borderRadius: 14,
            backgroundColor: theme.bg,
            alignItems: "center",
            gap: 4,
          }}
        >
          <Text style={[typo.subPageTitle, { color: theme.text }]}>
            {runningBreath ? SLEEP_PHASES[phaseIdx].label : "Ready for rest"}
          </Text>
          <Text style={[typo.mono, { color: theme.warm, fontSize: typo.scale(15), fontWeight: "700" }]}>
            {runningBreath ? `${countdown}s` : "4 · 7 · 8"}
          </Text>
        </View>
        <TouchableOpacity
          activeOpacity={0.82}
          onPress={() => setRunningBreath((v) => !v)}
          style={[
            styles.primaryBtn,
            { backgroundColor: runningBreath ? theme.surfaceAlt : theme.warm },
          ]}
        >
          <Text style={[typo.button, { color: runningBreath ? theme.text : "#FFFFFF" }]}>
            {runningBreath ? "Pause Breathing" : "Start 4-7-8 Breathing"}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Brain Dump & Gratitude */}
      <View
        style={[
          styles.card,
          { backgroundColor: theme.surface, borderColor: theme.border },
        ]}
      >
        <Text style={[typo.cardTitle, { color: theme.text }]}>
          Set Down Today&apos;s Thoughts
        </Text>
        <TextInput
          style={[
            styles.textArea,
            { backgroundColor: theme.bg, color: theme.text, borderColor: theme.border },
          ]}
          placeholder="1-minute brain dump: anything still looping in your head..."
          placeholderTextColor={theme.muted}
          value={brainDump}
          onChangeText={setBrainDump}
          multiline
          textAlignVertical="top"
        />
        <TextInput
          style={[
            styles.textArea,
            { backgroundColor: theme.bg, color: theme.text, borderColor: theme.border, minHeight: 74 },
          ]}
          placeholder="1–3 small things you're grateful for tonight..."
          placeholderTextColor={theme.muted}
          value={gratitude}
          onChangeText={setGratitude}
          multiline
          textAlignVertical="top"
        />
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
          {onSaveToJournal && (
            <TouchableOpacity
              activeOpacity={0.82}
              disabled={!brainDump.trim() && !gratitude.trim()}
              onPress={handleSaveEvening}
              style={[
                styles.primaryBtn,
                {
                  flex: 1,
                  minWidth: 140,
                  backgroundColor:
                    brainDump.trim() || gratitude.trim() ? theme.accent : theme.surfaceAlt,
                },
              ]}
            >
              <Text
                style={[
                  typo.button,
                  { color: brainDump.trim() || gratitude.trim() ? "#FFFFFF" : theme.muted },
                ]}
              >
                Save to Journal
              </Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity
            activeOpacity={0.78}
            onPress={onDone}
            style={[
              styles.primaryBtn,
              { paddingHorizontal: 18, backgroundColor: theme.surfaceAlt },
            ]}
          >
            <Text style={[typo.button, { color: theme.text }]}>Goodnight</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

// --- 2. CBT Thought Reframing Mini-Flow ---
export function ThoughtReframeTool({
  theme,
  typo,
  onSaveToJournal,
  onDiscuss,
}: {
  theme: AppTheme;
  typo: AppTypography;
  onSaveToJournal?: (body: string) => void;
  onDiscuss?: (prompt: string) => void;
}) {
  const [worry, setWorry] = useState("");
  const [evidence, setEvidence] = useState("");
  const [reframe, setReframe] = useState("");

  const hasContent = Boolean(worry.trim() || evidence.trim() || reframe.trim());

  const buildText = () =>
    [
      worry.trim() ? `Worry: ${worry.trim()}` : "",
      evidence.trim() ? `Evidence & perspective: ${evidence.trim()}` : "",
      reframe.trim() ? `Kinder, realistic view: ${reframe.trim()}` : "",
    ]
      .filter(Boolean)
      .join("\n\n");

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: theme.surface, borderColor: theme.border },
      ]}
    >
      <View style={{ gap: 6 }}>
        <Text style={[typo.sectionLabel, { color: theme.accent }]}>
          1. WHAT&apos;S THE WORRY?
        </Text>
        <TextInput
          style={[
            styles.textArea,
            { backgroundColor: theme.bg, color: theme.text, borderColor: theme.border, minHeight: 72 },
          ]}
          placeholder="Write the anxious thought as it feels right now..."
          placeholderTextColor={theme.muted}
          value={worry}
          onChangeText={setWorry}
          multiline
          textAlignVertical="top"
        />
      </View>

      <View style={{ gap: 6 }}>
        <Text style={[typo.sectionLabel, { color: theme.accent }]}>
          2. WHAT&apos;S THE EVIDENCE?
        </Text>
        <TextInput
          style={[
            styles.textArea,
            { backgroundColor: theme.bg, color: theme.text, borderColor: theme.border, minHeight: 72 },
          ]}
          placeholder="What facts support or challenge this thought? What would you tell a friend?"
          placeholderTextColor={theme.muted}
          value={evidence}
          onChangeText={setEvidence}
          multiline
          textAlignVertical="top"
        />
      </View>

      <View style={{ gap: 6 }}>
        <Text style={[typo.sectionLabel, { color: theme.accent }]}>
          3. A KINDER, REALISTIC VIEW
        </Text>
        <TextInput
          style={[
            styles.textArea,
            { backgroundColor: theme.bg, color: theme.text, borderColor: theme.border, minHeight: 72 },
          ]}
          placeholder="Write one calmer, balanced way to look at this..."
          placeholderTextColor={theme.muted}
          value={reframe}
          onChangeText={setReframe}
          multiline
          textAlignVertical="top"
        />
      </View>

      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 4 }}>
        {onSaveToJournal && (
          <TouchableOpacity
            activeOpacity={0.82}
            disabled={!hasContent}
            onPress={() => {
              onSaveToJournal(`Thought Reframe\n\n${buildText()}`);
              setWorry("");
              setEvidence("");
              setReframe("");
              Alert.alert("Saved to Journal", "Your thought reframe is saved privately.");
            }}
            style={[
              styles.primaryBtn,
              {
                flex: 1,
                minWidth: 135,
                backgroundColor: hasContent ? theme.accent : theme.surfaceAlt,
              },
            ]}
          >
            <Text style={[typo.button, { color: hasContent ? "#FFFFFF" : theme.muted }]}>
              Save to Journal
            </Text>
          </TouchableOpacity>
        )}
        {onDiscuss && (
          <TouchableOpacity
            activeOpacity={0.8}
            disabled={!hasContent}
            onPress={() =>
              onDiscuss(
                `I worked through a thought reframe and want to talk it through:\n\n${buildText()}`,
              )
            }
            style={[
              styles.primaryBtn,
              {
                flex: 1,
                minWidth: 135,
                backgroundColor: theme.surfaceAlt,
                opacity: hasContent ? 1 : 0.5,
              },
            ]}
          >
            <Text style={[typo.button, { color: theme.text }]}>
              Discuss with Aira
            </Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

// --- 3. Personal Safety Plan Editor ---
export function SafetyPlanTool({
  theme,
  typo,
  initialPlan,
  onSavePlan,
}: {
  theme: AppTheme;
  typo: AppTypography;
  initialPlan: SafetyPlan | null;
  onSavePlan: (plan: SafetyPlan) => Promise<void>;
}) {
  const base = initialPlan ?? createEmptySafetyPlan();
  const [warningSigns, setWarningSigns] = useState(base.warningSigns);
  const [copingSteps, setCopingSteps] = useState(base.copingSteps);
  const [trustedContacts, setTrustedContacts] = useState(base.trustedContacts);
  const [safePlaces, setSafePlaces] = useState(base.safePlaces);
  const [quickName, setQuickName] = useState("");
  const [quickPhone, setQuickPhone] = useState("");
  const [saving, setSaving] = useState(false);

  const parsedContacts = parseTrustedContacts(trustedContacts).filter((c) => Boolean(c.phone));

  const handleAddContact = () => {
    const line = formatContactLine(quickName, quickPhone);
    if (!line) return;
    setTrustedContacts((prev) => (prev.trim() ? `${prev.trim()}\n${line}` : line));
    setQuickName("");
    setQuickPhone("");
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSavePlan({
        warningSigns: warningSigns.trim(),
        copingSteps: copingSteps.trim(),
        trustedContacts: trustedContacts.trim(),
        safePlaces: safePlaces.trim(),
        updatedAt: new Date().toISOString(),
      });
      Alert.alert("Safety Plan Saved", "Your encrypted safety plan is ready whenever you need it.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: theme.surface, borderColor: theme.border },
      ]}
    >
      <View style={{ gap: 6 }}>
        <Text style={[typo.sectionLabel, { color: theme.warm }]}>
          WARNING SIGNS
        </Text>
        <TextInput
          style={[
            styles.textArea,
            { backgroundColor: theme.bg, color: theme.text, borderColor: theme.border, minHeight: 68 },
          ]}
          placeholder="Thoughts, feelings, or physical cues that tell me I'm struggling..."
          placeholderTextColor={theme.muted}
          value={warningSigns}
          onChangeText={setWarningSigns}
          multiline
          textAlignVertical="top"
        />
      </View>

      <View style={{ gap: 6 }}>
        <Text style={[typo.sectionLabel, { color: theme.accent }]}>
          THINGS THAT CALM ME
        </Text>
        <TextInput
          style={[
            styles.textArea,
            { backgroundColor: theme.bg, color: theme.text, borderColor: theme.border, minHeight: 68 },
          ]}
          placeholder="Cold water, stepping outside, 5-4-3-2-1 grounding, favorite music..."
          placeholderTextColor={theme.muted}
          value={copingSteps}
          onChangeText={setCopingSteps}
          multiline
          textAlignVertical="top"
        />
      </View>

      <View style={{ gap: 8 }}>
        <Text style={[typo.sectionLabel, { color: theme.accent }]}>
          TRUSTED PEOPLE TO CALL OR TEXT (SOS)
        </Text>

        {parsedContacts.length > 0 && (
          <View style={{ gap: 8 }}>
            {parsedContacts.map((c) => (
              <View
                key={c.id}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 8,
                  padding: 12,
                  borderRadius: 12,
                  borderWidth: 1,
                  borderColor: theme.crisisBorder,
                  backgroundColor: theme.crisisBg,
                }}
              >
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={{ color: theme.text, fontWeight: "700", fontSize: 14 }} numberOfLines={1}>
                    {c.name}
                  </Text>
                  <Text style={{ color: theme.muted, fontSize: 12 }} numberOfLines={1}>
                    {c.phone}
                  </Text>
                </View>
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => Linking.openURL(buildSosTelUrl(c.phone))}
                  style={{
                    minHeight: 38,
                    paddingHorizontal: 13,
                    borderRadius: 10,
                    backgroundColor: theme.danger,
                    justifyContent: "center",
                  }}
                >
                  <Text style={{ color: "#FFFFFF", fontWeight: "700", fontSize: 12.5 }}>
                    Call now
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => Linking.openURL(buildSosSmsUrl(c.phone))}
                  style={{
                    minHeight: 38,
                    paddingHorizontal: 13,
                    borderRadius: 10,
                    borderWidth: 1,
                    borderColor: theme.crisisBorder,
                    backgroundColor: theme.surface,
                    justifyContent: "center",
                  }}
                >
                  <Text style={{ color: theme.text, fontWeight: "700", fontSize: 12.5 }}>
                    Text
                  </Text>
                </TouchableOpacity>
              </View>
            ))}
          </View>
        )}

        <View style={{ flexDirection: "row", gap: 8 }}>
          <TextInput
            style={[
              styles.textArea,
              { flex: 1, backgroundColor: theme.bg, color: theme.text, borderColor: theme.border, minHeight: 44 },
            ]}
            placeholder="Name (e.g. Mom)"
            placeholderTextColor={theme.muted}
            value={quickName}
            onChangeText={setQuickName}
          />
          <TextInput
            style={[
              styles.textArea,
              { flex: 1, backgroundColor: theme.bg, color: theme.text, borderColor: theme.border, minHeight: 44 },
            ]}
            placeholder="Phone number"
            placeholderTextColor={theme.muted}
            keyboardType="phone-pad"
            value={quickPhone}
            onChangeText={setQuickPhone}
          />
          <TouchableOpacity
            activeOpacity={0.8}
            disabled={!quickPhone.trim()}
            onPress={handleAddContact}
            style={{
              minHeight: 44,
              paddingHorizontal: 14,
              borderRadius: 12,
              backgroundColor: quickPhone.trim() ? theme.accent : theme.surfaceAlt,
              justifyContent: "center",
            }}
          >
            <Text style={{ color: quickPhone.trim() ? "#FFFFFF" : theme.muted, fontWeight: "700", fontSize: 13 }}>
              Add
            </Text>
          </TouchableOpacity>
        </View>

        <TextInput
          style={[
            styles.textArea,
            { backgroundColor: theme.bg, color: theme.text, borderColor: theme.border, minHeight: 68 },
          ]}
          placeholder="One per line: Mom — +1 555-019-2834"
          placeholderTextColor={theme.muted}
          value={trustedContacts}
          onChangeText={setTrustedContacts}
          multiline
          textAlignVertical="top"
        />
      </View>

      <View style={{ gap: 6 }}>
        <Text style={[typo.sectionLabel, { color: theme.accent }]}>
          SAFE PLACES &amp; REASONS TO KEEP GOING
        </Text>
        <TextInput
          style={[
            styles.textArea,
            { backgroundColor: theme.bg, color: theme.text, borderColor: theme.border, minHeight: 68 },
          ]}
          placeholder="A quiet park, coffee shop, someone's home, or a grounding reminder..."
          placeholderTextColor={theme.muted}
          value={safePlaces}
          onChangeText={setSafePlaces}
          multiline
          textAlignVertical="top"
        />
      </View>

      <TouchableOpacity
        activeOpacity={0.82}
        disabled={saving}
        onPress={handleSave}
        style={[styles.primaryBtn, { backgroundColor: theme.accent, opacity: saving ? 0.65 : 1 }]}
      >
        <Text style={[typo.button, { color: "#FFFFFF" }]}>
          {saving ? "Saving…" : "Save Safety Plan"}
        </Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 18,
    gap: 14,
  },
  textArea: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    lineHeight: 20,
    minHeight: 84,
  },
  primaryBtn: {
    paddingVertical: 13,
    paddingHorizontal: 16,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
});
