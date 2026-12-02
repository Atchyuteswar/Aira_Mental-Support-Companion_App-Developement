import React, { useEffect, useRef, useState } from "react";
import {
  Animated,
  Easing,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { AppTheme, serifFont } from "../theme";
import { fonts, useTypography } from "../typography";
import { VoiceIcon } from "./Icons";

type VoicePhase = "idle" | "listening" | "thinking" | "speaking";

export function VoiceModeModal({
  visible,
  theme,
  onClose,
  onSendVoiceMessage,
}: {
  visible: boolean;
  theme: AppTheme;
  onClose: () => void;
  onSendVoiceMessage: (text: string) => Promise<string>;
}) {
  const typo = useTypography();
  const [phase, setPhase] = useState<VoicePhase>("idle");
  const [transcript, setTranscript] = useState("");
  const [lastReply, setLastReply] = useState(
    "I'm here and listening. Speak whenever you're ready.",
  );
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [autoSpeak, setAutoSpeak] = useState(true);
  const inputRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const recognitionRef = useRef<{ stop?: () => void } | null>(null);

  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (!visible) {
      recognitionRef.current?.stop?.();
      try {
        const synth = (globalThis as unknown as { speechSynthesis?: { cancel?: () => void } })
          .speechSynthesis;
        synth?.cancel?.();
      } catch {}
      setPhase("idle");
      setTranscript("");
      setStatusNote(null);
      return;
    }

    const duration = phase === "listening" ? 900 : phase === "speaking" ? 1100 : 2100;
    const target = phase === "listening" ? 1.18 : phase === "speaking" ? 1.12 : 1.05;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: target,
          duration,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 0.95,
          duration,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [visible, phase, pulseAnim]);

  const speakReply = (text: string) => {
    if (!autoSpeak) return;
    try {
      const g = globalThis as unknown as {
        speechSynthesis?: { cancel?: () => void; speak?: (u: unknown) => void };
        SpeechSynthesisUtterance?: new (t: string) => {
          rate: number;
          pitch: number;
          onend?: () => void;
        };
      };
      if (g.speechSynthesis?.speak && g.SpeechSynthesisUtterance) {
        g.speechSynthesis.cancel?.();
        const utter = new g.SpeechSynthesisUtterance(text);
        utter.rate = 0.94;
        utter.pitch = 1.0;
        utter.onend = () => setPhase("idle");
        setPhase("speaking");
        g.speechSynthesis.speak(utter);
        return;
      }
    } catch {}
    setPhase("idle");
  };

  const handleSubmit = async (overrideText?: string) => {
    const clean = (overrideText ?? transcript).trim();
    if (!clean || phase === "thinking") return;
    recognitionRef.current?.stop?.();
    setTranscript("");
    setStatusNote(null);
    setPhase("thinking");
    try {
      const reply = await onSendVoiceMessage(clean);
      setLastReply(reply);
      speakReply(reply);
    } catch {
      setLastReply("I couldn't reach the model just now. Take a breath and try again.");
      setPhase("idle");
    }
  };

  const handleTapOrb = () => {
    if (phase === "thinking") return;

    // Try Web Speech API when available
    const g = globalThis as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
        stop: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
        stop: () => void;
      };
    };

    const SR = g.SpeechRecognition || g.webkitSpeechRecognition;
    if (SR) {
      if (phase === "listening") {
        recognitionRef.current?.stop?.();
        setPhase("idle");
        return;
      }
      try {
        const rec = new SR();
        rec.lang = "en-US";
        rec.interimResults = true;
        recognitionRef.current = rec;
        let latest = "";
        rec.onresult = (e) => {
          let full = "";
          for (let i = 0; i < e.results.length; i++) {
            full += e.results[i][0]?.transcript ?? "";
          }
          latest = full;
          setTranscript(full);
        };
        rec.onerror = () => {
          setPhase("idle");
          setStatusNote("Tap the mic on your keyboard to dictate.");
        };
        rec.onend = () => {
          if (latest.trim()) {
            handleSubmit(latest);
          } else {
            setPhase("idle");
          }
        };
        setPhase("listening");
        setStatusNote("Listening — speak naturally...");
        rec.start();
        return;
      } catch {}
    }

    // Native mobile fallback: focus the dictation-ready composer so user's OS keyboard mic works seamlessly
    setPhase("listening");
    setStatusNote("Tap your keyboard's microphone key to speak, then tap Send.");
    inputRef.current?.focus();
  };

  return (
    <Modal visible={visible} animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={[styles.root, { backgroundColor: theme.bg }]}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <View style={styles.topBar}>
          <View>
            <Text style={[typo.subPageTitle, { color: theme.text }]}>Voice mode</Text>
            <Text style={[typo.caption, { color: theme.muted }]}>
              {phase === "listening"
                ? "Listening..."
                : phase === "thinking"
                  ? "Aira is thinking..."
                  : phase === "speaking"
                    ? "Aira is speaking..."
                    : "Hands-free late-night listening"}
            </Text>
          </View>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={() => setAutoSpeak((v) => !v)}
              style={[
                styles.topPill,
                {
                  backgroundColor: autoSpeak ? theme.accentSoft : theme.surface,
                  borderColor: autoSpeak ? theme.accent : theme.border,
                },
              ]}
            >
              <Text
                style={{
                  color: autoSpeak ? theme.accent : theme.muted,
                  fontSize: 12,
                  fontFamily: fonts.sansMedium,
                }}
              >
                {autoSpeak ? "Audio on" : "Audio muted"}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={onClose}
              style={[
                styles.topPill,
                { backgroundColor: theme.surface, borderColor: theme.border },
              ]}
            >
              <Text style={{ color: theme.text, fontSize: 12.5, fontWeight: "600" }}>
                Done
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        <ScrollView
          contentContainerStyle={styles.centerScroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Animated breathing voice orb */}
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={handleTapOrb}
            style={styles.orbWrap}
          >
            <Animated.View
              style={[
                styles.outerHalo,
                {
                  backgroundColor: theme.accentSoft,
                  borderColor: `${theme.accent}40`,
                  transform: [{ scale: pulseAnim }],
                },
              ]}
            />
            <View
              style={[
                styles.coreCircle,
                {
                  backgroundColor:
                    phase === "listening" ? theme.warm : theme.accent,
                },
              ]}
            >
              <VoiceIcon color="#FFFFFF" size={30} />
            </View>
          </TouchableOpacity>

          <Text style={[styles.replyText, { color: theme.text }]}>
            {lastReply}
          </Text>

          {statusNote && (
            <Text style={[typo.caption, { color: theme.muted, textAlign: "center" }]}>
              {statusNote}
            </Text>
          )}
        </ScrollView>

        {/* Dictation / quick-speak bar */}
        <View
          style={[
            styles.bottomBar,
            { backgroundColor: theme.surface, borderTopColor: theme.border },
          ]}
        >
          <TextInput
            ref={inputRef}
            style={[
              styles.voiceInput,
              {
                backgroundColor: theme.bg,
                borderColor: theme.border,
                color: theme.text,
              },
            ]}
            placeholder="Dictate with keyboard mic or type..."
            placeholderTextColor={theme.muted}
            value={transcript}
            onChangeText={setTranscript}
            onSubmitEditing={() => handleSubmit()}
            returnKeyType="send"
            multiline
          />
          <TouchableOpacity
            activeOpacity={0.8}
            disabled={!transcript.trim() || phase === "thinking"}
            onPress={() => handleSubmit()}
            style={[
              styles.sendBtn,
              {
                backgroundColor:
                  transcript.trim() && phase !== "thinking"
                    ? theme.accent
                    : theme.surfaceAlt,
              },
            ]}
          >
            <Text
              style={{
                color:
                  transcript.trim() && phase !== "thinking"
                    ? "#FFFFFF"
                    : theme.muted,
                fontWeight: "700",
                fontSize: 13.5,
              }}
            >
              Send
            </Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  topBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingTop: Platform.OS === "android" ? 42 : 56,
    paddingBottom: 14,
  },
  topPill: {
    paddingHorizontal: 13,
    minHeight: 38,
    borderRadius: 99,
    borderWidth: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  centerScroll: {
    flexGrow: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 28,
    paddingVertical: 24,
    gap: 28,
  },
  orbWrap: {
    width: 156,
    height: 156,
    alignItems: "center",
    justifyContent: "center",
  },
  outerHalo: {
    position: "absolute",
    width: 148,
    height: 148,
    borderRadius: 74,
    borderWidth: 1.2,
  },
  coreCircle: {
    width: 84,
    height: 84,
    borderRadius: 42,
    alignItems: "center",
    justifyContent: "center",
  },
  replyText: {
    fontFamily: serifFont,
    fontSize: 21,
    lineHeight: 31,
    textAlign: "center",
    maxWidth: 340,
  },
  bottomBar: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    paddingBottom: Platform.OS === "android" ? 22 : 28,
    borderTopWidth: 1,
  },
  voiceInput: {
    flex: 1,
    minHeight: 44,
    maxHeight: 110,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 15,
  },
  sendBtn: {
    minHeight: 44,
    paddingHorizontal: 18,
    borderRadius: 14,
    justifyContent: "center",
    alignItems: "center",
  },
});
