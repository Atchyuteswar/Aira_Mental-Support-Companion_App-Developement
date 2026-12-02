import React, { useEffect, useRef, useState } from "react";
import {
  Alert,
  Animated,
  FlatList,
  Keyboard,
  KeyboardAvoidingView,
  Linking,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";

const CHAT_OPENERS = [
  { label: "I need to vent", text: "I just need to vent for a bit without fixing anything yet." },
  { label: "Untangle a thought", text: "Can you help me untangle a thought that's been looping in my head?" },
  { label: "Just listen", text: "I'm having a rough moment — could you just listen for a minute?" },
  { label: "One small step", text: "I feel stuck right now. Help me find one tiny, doable next step." },
];
import { AiEngineMode } from "../api";
import { VoiceIcon } from "../components/Icons";
import { BreathingOrb, ScalePressable } from "../components/Motion";
import { TypingDots } from "../components/TypingDots";
import { StoredMessage } from "../llm";
import {
  buildSosSmsUrl,
  buildSosTelUrl,
  TrustedContact,
} from "../safetyPlanStorage";
import { AppTheme } from "../theme";
import { fonts, useTypography } from "../typography";
import { ModelStatus } from "./HomeScreen";

function MessageBubble({
  item,
  theme,
  maxBubbleWidth,
  isCompact,
  isTablet,
  trustedContacts = [],
  onOpenResource,
}: {
  item: StoredMessage;
  theme: AppTheme;
  maxBubbleWidth: `${number}%`;
  isCompact: boolean;
  isTablet: boolean;
  trustedContacts?: TrustedContact[];
  onOpenResource: (contact: string) => void;
}) {
  const slideAnim = useRef(new Animated.Value(10)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(0.96)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 210,
        useNativeDriver: true,
      }),
      Animated.spring(slideAnim, {
        toValue: 0,
        tension: 95,
        friction: 13,
        useNativeDriver: true,
      }),
      Animated.spring(scaleAnim, {
        toValue: 1,
        tension: 110,
        friction: 13,
        useNativeDriver: true,
      }),
    ]).start();
  }, [fadeAnim, scaleAnim, slideAnim]);

  const isUser = item.role === "user";
  const timeLabel = new Date(item.timestamp).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <Animated.View
      style={{
        opacity: fadeAnim,
        transform: [{ translateY: slideAnim }, { scale: scaleAnim }],
        alignSelf: isUser ? "flex-end" : "flex-start",
        maxWidth: maxBubbleWidth,
      }}
    >
      <View
        style={[
          styles.bubble,
          {
            paddingHorizontal: isCompact ? 13 : isTablet ? 18 : 16,
            paddingVertical: isCompact ? 10 : 12,
          },
          isUser
            ? [styles.userBubble, { backgroundColor: theme.userBubble }]
            : item.isCrisis
            ? [
                styles.crisisBubble,
                {
                  backgroundColor: theme.crisisBg,
                  borderColor: theme.crisisBorder,
                },
              ]
            : [
                styles.botBubble,
                {
                  backgroundColor: theme.botBubble,
                  borderColor: theme.border,
                },
              ],
        ]}
      >
        <Text
          style={{
            fontFamily: fonts.sans,
            color: isUser ? theme.userText : theme.text,
            fontSize: isCompact ? 14 : isTablet ? 16 : 15,
            lineHeight: isCompact ? 21 : isTablet ? 24 : 22.5,
            letterSpacing: -0.05,
            flexShrink: 1,
          }}
        >
          {item.content}
        </Text>

        {item.isCrisis && trustedContacts.length > 0 && (
          <View style={{ marginTop: 14, gap: 8 }}>
            <Text style={{ color: theme.danger, fontWeight: "700", fontSize: 12.5 }}>
              Reach your trusted contacts now
            </Text>
            {trustedContacts.map((c) => (
              <View
                key={c.id}
                style={[
                  styles.resourceBtn,
                  {
                    backgroundColor: theme.surface,
                    borderColor: theme.crisisBorder,
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 8,
                  },
                ]}
              >
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={{ color: theme.text, fontWeight: "700", fontSize: 13.5 }} numberOfLines={1}>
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
                    paddingHorizontal: 12,
                    paddingVertical: 8,
                    borderRadius: 9,
                    backgroundColor: theme.danger,
                  }}
                >
                  <Text style={{ color: "#FFFFFF", fontWeight: "700", fontSize: 12 }}>Call</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => Linking.openURL(buildSosSmsUrl(c.phone))}
                  style={{
                    paddingHorizontal: 12,
                    paddingVertical: 8,
                    borderRadius: 9,
                    borderWidth: 1,
                    borderColor: theme.crisisBorder,
                  }}
                >
                  <Text style={{ color: theme.text, fontWeight: "700", fontSize: 12 }}>Text</Text>
                </TouchableOpacity>
              </View>
            ))}
          </View>
        )}

        {item.resources && (
          <View style={{ marginTop: 14, gap: 8 }}>
            {item.resources.map((r) => (
              <TouchableOpacity
                key={r.name}
                activeOpacity={0.75}
                style={[
                  styles.resourceBtn,
                  { backgroundColor: theme.surface, borderColor: theme.crisisBorder },
                ]}
                onPress={() => onOpenResource(r.contact)}
              >
                <Text style={{ color: theme.text, fontWeight: "700", fontSize: 13.5 }}>
                  {r.name}
                </Text>
                <Text style={{ color: theme.accent, fontSize: 13, fontWeight: "600" }}>
                  {r.contact}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </View>

      <Text
        style={{
          fontSize: 11,
          color: theme.muted,
          marginTop: 4,
          marginHorizontal: 6,
          alignSelf: isUser ? "flex-end" : "flex-start",
          fontVariant: ["tabular-nums"],
        }}
      >
        {timeLabel}
      </Text>
    </Animated.View>
  );
}

export function ChatScreen({
  theme,
  horizontalPad,
  maxWidth,
  maxBubbleWidth,
  isLandscape,
  engineMode,
  modelStatus,
  downloadProgress,
  messages,
  input,
  onChangeInput,
  thinking,
  streamingText,
  onSend,
  onClearChat,
  onOpenHistory,
  onOpenVoiceMode,
  trustedContacts = [],
  onOpenResource,
}: {
  theme: AppTheme;
  horizontalPad: number;
  maxWidth: number | `${number}%`;
  maxBubbleWidth: `${number}%`;
  isLandscape: boolean;
  engineMode: AiEngineMode;
  modelStatus: ModelStatus;
  downloadProgress: number;
  messages: StoredMessage[];
  input: string;
  onChangeInput: (text: string) => void;
  thinking: boolean;
  streamingText: string;
  onSend: () => void;
  onClearChat: () => void;
  onOpenHistory: () => void;
  onOpenVoiceMode?: () => void;
  trustedContacts?: TrustedContact[];
  onOpenResource: (contact: string) => void;
}) {
  const typo = useTypography();
  const listRef = useRef<FlatList<StoredMessage>>(null);
  const inputRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const { width, height } = useWindowDimensions();
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const baseContainerHeightRef = useRef<number>(0);
  const currentContainerHeightRef = useRef<number>(0);

  const isCompact = width < 360;
  const isTablet = width >= 600;
  const isShort = height < 620 || isLandscape;
  const dynamicInputMaxHeight = Math.min(120, Math.max(64, Math.floor(height * 0.16)));

  const kbTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const showEvent = Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvent = Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";
    const showSub = Keyboard.addListener(showEvent, (e) => {
      setKeyboardOpen(true);
      const kbH = e?.endCoordinates?.height ?? 0;
      if (kbTimerRef.current) clearTimeout(kbTimerRef.current);
      if (Platform.OS === "android") {
        kbTimerRef.current = setTimeout(() => {
          const shrinkDelta = Math.max(
            0,
            baseContainerHeightRef.current - currentContainerHeightRef.current,
          );
          const needed = Math.max(0, kbH - shrinkDelta - 56);
          setKeyboardHeight(needed);
          listRef.current?.scrollToEnd({ animated: true });
        }, 60);
      } else {
        kbTimerRef.current = setTimeout(
          () => listRef.current?.scrollToEnd({ animated: true }),
          80,
        );
      }
    });
    const hideSub = Keyboard.addListener(hideEvent, () => {
      if (kbTimerRef.current) clearTimeout(kbTimerRef.current);
      setKeyboardOpen(false);
      setKeyboardHeight(0);
    });
    return () => {
      if (kbTimerRef.current) clearTimeout(kbTimerRef.current);
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  useEffect(() => {
    listRef.current?.scrollToEnd({ animated: true });
  }, [messages.length, thinking]);

  return (
    <View
      style={{ flex: 1, backgroundColor: theme.bg }}
      onLayout={(e) => {
        const h = e.nativeEvent.layout.height;
        currentContainerHeightRef.current = h;
        if (!keyboardOpen && h > baseContainerHeightRef.current) {
          baseContainerHeightRef.current = h;
        }
      }}
    >
      {/* Minimal Header */}
      <View
        style={[
          styles.headerOuter,
          { backgroundColor: theme.bg, borderBottomColor: theme.border },
        ]}
      >
        <View
          style={[
            styles.headerInner,
            {
              paddingHorizontal: horizontalPad,
              paddingVertical: isShort ? 8 : 12,
              maxWidth,
            },
          ]}
        >
          <View style={styles.headerLeft}>
            <BreathingOrb
              outerColor={theme.accentSoft}
              innerColor={theme.accent}
              size={isCompact || isShort ? 34 : 38}
              coreSize={isCompact || isShort ? 11 : 13}
              active={thinking}
            />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text
                style={[
                  typo.cardTitle,
                  {
                    color: theme.text,
                    fontSize: typo.scale(isCompact ? 18 : isTablet ? 21 : 19.5),
                  },
                ]}
                numberOfLines={1}
                maxFontSizeMultiplier={1.2}
              >
                Aira
              </Text>
              <View style={styles.statusRow}>
                <View
                  style={[
                    styles.onlineDot,
                    {
                      backgroundColor:
                        modelStatus === "verifying" ||
                        modelStatus === "loading" ||
                        modelStatus === "downloading"
                          ? theme.warm
                          : theme.success,
                    },
                  ]}
                />
                <Text
                  style={[styles.statusLabel, { color: theme.muted, flexShrink: 1 }]}
                  numberOfLines={1}
                >
                  {modelStatus === "verifying"
                    ? "Verifying local model..."
                    : modelStatus === "loading"
                      ? "Loading local model..."
                      : modelStatus === "downloading"
                        ? `Downloading model ${downloadProgress}%`
                        : engineMode === "server"
                          ? "Cloud AI"
                          : "On-Device"}
                </Text>
              </View>
            </View>
          </View>

          <View style={{ flexDirection: "row", alignItems: "center", gap: isCompact ? 5 : 7, flexShrink: 0 }}>
            <TouchableOpacity
              activeOpacity={0.7}
              style={[
                styles.newThreadBtn,
                {
                  borderColor: theme.border,
                  backgroundColor: theme.surface,
                  paddingHorizontal: isCompact ? 10 : 13,
                },
              ]}
              onPress={onOpenHistory}
            >
              <Text style={{ fontSize: isCompact ? 12 : 13, fontWeight: "600", color: theme.text }}>
                History
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              activeOpacity={0.7}
              style={[
                styles.newThreadBtn,
                {
                  borderColor: theme.border,
                  backgroundColor: theme.surface,
                  paddingHorizontal: isCompact ? 10 : 13,
                },
              ]}
              onPress={onClearChat}
              disabled={thinking}
            >
              <Text style={{ fontSize: isCompact ? 12 : 13, fontWeight: "600", color: theme.text }}>
                New
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>

      <KeyboardAvoidingView
        style={[
          styles.chatShell,
          Platform.OS === "android" && keyboardHeight > 0
            ? { paddingBottom: keyboardHeight }
            : undefined,
        ]}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={Platform.OS === "ios" ? 64 : 0}
      >
        <View style={[styles.responsiveColumn, { maxWidth }]}>
          <FlatList
            ref={listRef}
            data={messages}
            keyExtractor={(item) => item.id}
            style={{ flex: 1 }}
            contentContainerStyle={{
              paddingHorizontal: horizontalPad,
              paddingTop: isShort ? 12 : 18,
              paddingBottom: isShort ? 12 : 20,
              gap: isCompact ? 11 : 14,
              flexGrow: 1,
            }}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            onContentSizeChange={() =>
              listRef.current?.scrollToEnd({ animated: !thinking })
            }
            ListFooterComponent={
              thinking ? (
                <View
                  style={[
                    styles.bubble,
                    styles.botBubble,
                    {
                      backgroundColor: theme.botBubble,
                      borderColor: theme.border,
                      marginTop: isCompact ? 10 : 14,
                      alignSelf: "flex-start",
                      maxWidth: maxBubbleWidth,
                      paddingHorizontal: isCompact ? 13 : isTablet ? 18 : 16,
                      paddingVertical: isCompact ? 10 : 12,
                    },
                  ]}
                >
                  {streamingText === "" ? (
                    <TypingDots color={theme.accent} />
                  ) : (
                    <Text
                      style={{
                        color: theme.text,
                        fontSize: isCompact ? 14.5 : isTablet ? 16 : 15.5,
                        lineHeight: isCompact ? 21 : isTablet ? 24 : 22.5,
                        letterSpacing: -0.1,
                      }}
                    >
                      {streamingText}
                    </Text>
                  )}
                </View>
              ) : undefined
            }
            renderItem={({ item }) => (
              <MessageBubble
                item={item}
                theme={theme}
                maxBubbleWidth={maxBubbleWidth}
                isCompact={isCompact}
                isTablet={isTablet}
                trustedContacts={trustedContacts}
                onOpenResource={onOpenResource}
              />
            )}
          />

          {/* Non-blocking verification banner in Chat */}
          {(modelStatus === "verifying" ||
            modelStatus === "loading" ||
            modelStatus === "downloading") && (
            <View
              style={[
                styles.statusStrip,
                {
                  marginHorizontal: horizontalPad,
                  backgroundColor: theme.surface,
                  borderColor: theme.border,
                },
              ]}
            >
              <View style={[styles.onlineDot, { backgroundColor: theme.warm }]} />
              <Text style={{ color: theme.muted, fontSize: 12.5, flex: 1 }}>
                {modelStatus === "verifying"
                  ? "Verifying on-device model in background..."
                  : modelStatus === "loading"
                    ? "Loading on-device model into memory..."
                    : `Downloading on-device model (${downloadProgress}%)...`}
              </Text>
            </View>
          )}

          {/* Quick Check-in Opener Chips on fresh conversations */}
          {messages.length <= 1 && !input.trim() && !thinking && (
            <View style={{ flexShrink: 0, width: "100%" }}>
              <ScrollView
                horizontal
                style={{ flexGrow: 0 }}
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{
                  paddingHorizontal: horizontalPad,
                  paddingVertical: 6,
                  gap: 8,
                  alignItems: "center",
                }}
                keyboardShouldPersistTaps="handled"
              >
                {CHAT_OPENERS.map((opener) => (
                  <TouchableOpacity
                    key={opener.label}
                    activeOpacity={0.78}
                    onPress={() => {
                      onChangeInput(opener.text);
                      inputRef.current?.focus();
                    }}
                    style={{
                      paddingHorizontal: 13,
                      paddingVertical: 7,
                      borderRadius: 99,
                      borderWidth: 1,
                      borderColor: theme.border,
                      backgroundColor: theme.surface,
                      alignSelf: "center",
                    }}
                  >
                    <Text
                      style={[typo.caption, { color: theme.text, fontWeight: "600" }]}
                      numberOfLines={1}
                    >
                      {opener.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          )}

          {/* Composer */}
          <View
            style={[
              styles.composerWrap,
              {
                paddingHorizontal: horizontalPad,
                paddingBottom: keyboardOpen
                  ? 8
                  : Platform.OS === "android"
                    ? 12
                    : 8,
              },
            ]}
          >
            <View
              style={[
                styles.inputBar,
                {
                  backgroundColor: theme.surface,
                  borderColor: theme.border,
                  paddingLeft: isCompact ? 13 : 16,
                },
              ]}
            >
              <TextInput
                ref={inputRef}
                style={[
                  styles.input,
                  {
                    color: theme.text,
                    fontSize: isCompact ? 14.5 : 15.5,
                    maxHeight: dynamicInputMaxHeight,
                  },
                ]}
                placeholder="Write or tap mic on keyboard..."
                placeholderTextColor={theme.muted}
                value={input}
                onChangeText={onChangeInput}
                multiline
              />
              {!input.trim() && !thinking && (
                <TouchableOpacity
                  activeOpacity={0.75}
                  onPress={() => {
                    if (onOpenVoiceMode) {
                      onOpenVoiceMode();
                    } else {
                      inputRef.current?.focus();
                      Alert.alert(
                        "Voice Dictation",
                        "Tap the microphone icon on your keyboard to speak directly into Aira.",
                      );
                    }
                  }}
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 20,
                    backgroundColor: theme.accentSoft,
                    justifyContent: "center",
                    alignItems: "center",
                  }}
                  hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
                >
                  <VoiceIcon color={theme.accent} size={18} />
                </TouchableOpacity>
              )}
              <ScalePressable
                scaleTo={0.9}
                style={[
                  styles.sendCircle,
                  {
                    width: isCompact ? 36 : 40,
                    height: isCompact ? 36 : 40,
                    borderRadius: isCompact ? 18 : 20,
                    backgroundColor:
                      thinking || !input.trim() ? theme.surfaceAlt : theme.accent,
                  },
                ]}
                onPress={onSend}
                disabled={thinking || !input.trim()}
              >
                <Text
                  style={{
                    color: thinking || !input.trim() ? theme.muted : "#FFFFFF",
                    fontSize: isCompact ? 15.5 : 17,
                    fontWeight: "700",
                  }}
                >
                  ↑
                </Text>
              </ScalePressable>
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  headerOuter: {
    width: "100%",
    alignItems: "center",
    borderBottomWidth: 1,
  },
  headerInner: {
    width: "100%",
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 10,
  },
  headerLeft: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
  },
  headerTitle: { fontSize: 19, fontWeight: "700", letterSpacing: -0.3 },
  statusRow: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: 1 },
  onlineDot: { width: 6, height: 6, borderRadius: 3 },
  statusLabel: { fontSize: 11.5, fontWeight: "500" },
  newThreadBtn: {
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    minHeight: 44,
    justifyContent: "center",
  },
  chatShell: { flex: 1, alignItems: "center" },
  responsiveColumn: { flex: 1, width: "100%" },
  bubble: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 20,
  },
  userBubble: {
    borderBottomRightRadius: 6,
  },
  botBubble: {
    borderBottomLeftRadius: 6,
    borderWidth: 1,
  },
  crisisBubble: {
    borderWidth: 1,
    borderRadius: 20,
  },
  resourceBtn: {
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    gap: 3,
  },
  statusStrip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 4,
  },
  composerWrap: {
    paddingTop: 6,
  },
  inputBar: {
    flexDirection: "row",
    alignItems: "flex-end",
    padding: 6,
    paddingLeft: 16,
    borderRadius: 24,
    borderWidth: 1,
    gap: 8,
  },
  input: {
    flex: 1,
    fontSize: 15.5,
    paddingVertical: 9,
  },
  sendCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: "center",
    alignItems: "center",
  },
});
