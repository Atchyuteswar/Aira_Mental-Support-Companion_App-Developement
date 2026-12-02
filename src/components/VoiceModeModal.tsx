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
import type * as SpeechNS from "expo-speech";
import type { ExpoSpeechRecognitionModule as NativeSTTType } from "expo-speech-recognition";
import { AppTheme, serifFont } from "../theme";
import { fonts, useTypography } from "../typography";
import { VoiceIcon } from "./Icons";

type VoicePhase = "idle" | "listening" | "thinking" | "speaking";

function getNativeSpeech(): typeof SpeechNS | null {
  if (Platform.OS === "web") return null;
  try {
    const expoGlobal = (
      globalThis as unknown as { expo?: { modules?: Record<string, unknown> } }
    ).expo;
    if (!expoGlobal?.modules?.ExpoSpeech) return null;
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require("expo-speech") as typeof SpeechNS;
  } catch {
    return null;
  }
}

function getNativeSTT(): typeof NativeSTTType | null {
  if (Platform.OS === "web") return null;
  try {
    const expoGlobal = (
      globalThis as unknown as { expo?: { modules?: Record<string, unknown> } }
    ).expo;
    if (!expoGlobal?.modules?.ExpoSpeechRecognition) return null;
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require("expo-speech-recognition") as {
      ExpoSpeechRecognitionModule?: typeof NativeSTTType;
    };
    return mod.ExpoSpeechRecognitionModule ?? null;
  } catch {
    return null;
  }
}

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
    "I'm here and listening. Tap the orb and speak whenever you're ready.",
  );
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [autoSpeak, setAutoSpeak] = useState(true);

  const inputRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const webRecRef = useRef<{ stop?: () => void } | null>(null);
  const latestTranscriptRef = useRef("");
  const submittedForTurnRef = useRef(false);
  const pulseAnim = useRef(new Animated.Value(1)).current;

  const nativeSpeech = getNativeSpeech();
  const nativeSTT = getNativeSTT();
  const needsDevClientRebuild =
    Platform.OS !== "web" && (!nativeSpeech || !nativeSTT);

  const stopAllAudio = () => {
    try {
      nativeSTT?.stop?.();
    } catch {}
    try {
      webRecRef.current?.stop?.();
    } catch {}
    try {
      nativeSpeech?.stop?.();
    } catch {}
    try {
      const synth = (
        globalThis as unknown as { speechSynthesis?: { cancel?: () => void } }
      ).speechSynthesis;
      synth?.cancel?.();
    } catch {}
  };

  // Attach native ExpoSpeechRecognition event listeners while modal is open
  useEffect(() => {
    if (!visible || !nativeSTT) return;

    const subs: { remove?: () => void }[] = [];
    try {
      const addListener = (
        nativeSTT as unknown as {
          addListener?: (
            event: string,
            cb: (e: any) => void,
          ) => { remove?: () => void };
        }
      ).addListener;

      if (addListener) {
        subs.push(
          addListener("start", () => {
            submittedForTurnRef.current = false;
            latestTranscriptRef.current = "";
            setPhase("listening");
            setStatusNote("Listening — speak naturally, pause when done.");
          }),
        );
        subs.push(
          addListener("result", (ev: { isFinal?: boolean; results?: { transcript?: string }[] }) => {
            const text = ev?.results?.[0]?.transcript?.trim() ?? "";
            if (text) {
              latestTranscriptRef.current = text;
              setTranscript(text);
            }
            if (ev?.isFinal && text && !submittedForTurnRef.current) {
              submittedForTurnRef.current = true;
              handleSubmit(text);
            }
          }),
        );
        subs.push(
          addListener("end", () => {
            if (!submittedForTurnRef.current && latestTranscriptRef.current.trim()) {
              submittedForTurnRef.current = true;
              handleSubmit(latestTranscriptRef.current);
            } else {
              setPhase((cur) => (cur === "listening" ? "idle" : cur));
            }
          }),
        );
        subs.push(
          addListener("error", (ev: { error?: string; message?: string }) => {
            setPhase("idle");
            if (ev?.error === "not-allowed") {
              setStatusNote(
                "Microphone permission was denied. Enable it in phone Settings.",
              );
            } else if (ev?.error === "no-speech" || ev?.error === "speech-timeout") {
              setStatusNote("Didn't catch that — tap the orb to try again.");
            } else {
              setStatusNote(
                ev?.message || "Voice recognition paused — tap the orb to try again.",
              );
            }
          }),
        );
      }
    } catch {}

    return () => {
      subs.forEach((s) => s?.remove?.());
    };
  }, [visible, nativeSTT]);

  // Orb breathing animation & cleanup on close
  useEffect(() => {
    if (!visible) {
      stopAllAudio();
      setPhase("idle");
      setTranscript("");
      setStatusNote(null);
      return;
    }

    const duration =
      phase === "listening" ? 850 : phase === "speaking" ? 1100 : 2100;
    const target =
      phase === "listening" ? 1.18 : phase === "speaking" ? 1.12 : 1.05;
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
    if (!autoSpeak) {
      setPhase("idle");
      return;
    }

    // 1. Native Android/iOS TTS via expo-speech
    if (nativeSpeech) {
      try {
        nativeSpeech.stop();
        setPhase("speaking");
        nativeSpeech.speak(text, {
          language: "en-US",
          rate: 0.94,
          pitch: 1.0,
          onDone: () => setPhase("idle"),
          onStopped: () => setPhase("idle"),
          onError: () => setPhase("idle"),
        });
        return;
      } catch {}
    }

    // 2. Web Speech Synthesis fallback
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
    try {
      nativeSTT?.stop?.();
      webRecRef.current?.stop?.();
    } catch {}
    setTranscript("");
    setStatusNote(null);
    setPhase("thinking");
    try {
      const reply = await onSendVoiceMessage(clean);
      setLastReply(reply);
      speakReply(reply);
    } catch {
      setLastReply(
        "I couldn't reach the model just now. Take a breath and try again.",
      );
      setPhase("idle");
    }
  };

  const handleTapOrb = async () => {
    if (phase === "thinking") return;

    // If currently speaking, tap interrupts Aira so user can talk immediately
    if (phase === "speaking") {
      try {
        nativeSpeech?.stop?.();
      } catch {}
      setPhase("idle");
    }

    // If already listening, stop and submit what was captured
    if (phase === "listening") {
      try {
        nativeSTT?.stop?.();
        webRecRef.current?.stop?.();
      } catch {}
      if (latestTranscriptRef.current.trim() && !submittedForTurnRef.current) {
        submittedForTurnRef.current = true;
        handleSubmit(latestTranscriptRef.current);
      } else {
        setPhase("idle");
      }
      return;
    }

    // 1. Real Native Android/iOS Speech Recognition via expo-speech-recognition
    if (nativeSTT) {
      try {
        const perm = await nativeSTT.requestPermissionsAsync();
        if (!perm.granted) {
          setStatusNote(
            "Microphone & speech permission needed. Please allow access and tap the orb again.",
          );
          return;
        }
        submittedForTurnRef.current = false;
        latestTranscriptRef.current = "";
        setTranscript("");
        setPhase("listening");
        setStatusNote("Listening — speak naturally...");
        nativeSTT.start({
          lang: "en-US",
          interimResults: true,
          continuous: false,
          addsPunctuation: true,
        });
        return;
      } catch (err) {
        setPhase("idle");
        setStatusNote(
          err instanceof Error
            ? err.message
            : "Could not start microphone. Try typing or keyboard dictation below.",
        );
        return;
      }
    }

    // 2. Web Speech API fallback
    const g = globalThis as unknown as {
      SpeechRecognition?: new () => any;
      webkitSpeechRecognition?: new () => any;
    };
    const SR = g.SpeechRecognition || g.webkitSpeechRecognition;
    if (SR) {
      try {
        const rec = new SR();
        rec.lang = "en-US";
        rec.interimResults = true;
        webRecRef.current = rec;
        let latest = "";
        rec.onresult = (e: any) => {
          let full = "";
          for (let i = 0; i < e.results.length; i++) {
            full += e.results[i][0]?.transcript ?? "";
          }
          latest = full;
          latestTranscriptRef.current = full;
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

    // 3. Graceful fallback when running in an older dev-client APK before rebuild
    setStatusNote(
      "Rebuild your dev client once (eas build --profile development) to enable native live mic & spoken voice. Meanwhile, tap your keyboard mic below.",
    );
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
                ? "Listening... tap orb to send"
                : phase === "thinking"
                  ? "Aira is thinking..."
                  : phase === "speaking"
                    ? "Aira is speaking... tap orb to interrupt"
                    : "Tap the orb to talk aloud"}
            </Text>
          </View>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={() => {
                const next = !autoSpeak;
                setAutoSpeak(next);
                if (!next) {
                  try {
                    nativeSpeech?.stop?.();
                  } catch {}
                  setPhase((p) => (p === "speaking" ? "idle" : p));
                }
              }}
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
                {autoSpeak ? "Voice on" : "Muted"}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={() => {
                stopAllAudio();
                onClose();
              }}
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

        {needsDevClientRebuild && (
          <View
            style={[
              styles.rebuildNotice,
              { backgroundColor: theme.warmSoft, borderColor: `${theme.warm}55` },
            ]}
          >
            <Text style={[typo.caption, { color: theme.text, lineHeight: 18 }]}>
              Native live microphone & spoken replies require rebuilding your dev client once (expo-speech + expo-speech-recognition were just added). Until then, you can use your keyboard mic below.
            </Text>
          </View>
        )}

        <ScrollView
          contentContainerStyle={styles.centerScroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={handleTapOrb}
            style={styles.orbWrap}
          >
            <Animated.View
              style={[
                styles.outerHalo,
                {
                  backgroundColor:
                    phase === "listening" ? theme.warmSoft : theme.accentSoft,
                  borderColor:
                    phase === "listening"
                      ? `${theme.warm}55`
                      : `${theme.accent}40`,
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
            <Text
              style={[
                typo.caption,
                { color: theme.muted, textAlign: "center", maxWidth: 320 },
              ]}
            >
              {statusNote}
            </Text>
          )}
        </ScrollView>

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
            placeholder={
              phase === "listening"
                ? "Listening..."
                : "Speak via orb, or type / keyboard mic..."
            }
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
  rebuildNotice: {
    marginHorizontal: 20,
    marginBottom: 4,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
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
