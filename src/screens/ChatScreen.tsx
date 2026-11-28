import React, { useEffect, useRef } from "react";
import {
  Animated,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { AiEngineMode } from "../api";
import { BreathingOrb } from "../components/Motion";
import { TypingDots } from "../components/TypingDots";
import { StoredMessage } from "../llm";
import { AppTheme, serifFont } from "../theme";
import { ModelStatus } from "./HomeScreen";

function MessageBubble({
  item,
  theme,
  maxBubbleWidth,
  onOpenResource,
}: {
  item: StoredMessage;
  theme: AppTheme;
  maxBubbleWidth: `${number}%`;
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
            color: isUser ? theme.userText : theme.text,
            fontSize: 15.5,
            lineHeight: 22.5,
            letterSpacing: -0.1,
          }}
        >
          {item.content}
        </Text>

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
  onOpenResource: (contact: string) => void;
}) {
  const listRef = useRef<FlatList<StoredMessage>>(null);

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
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
              paddingVertical: isLandscape ? 8 : 12,
              maxWidth,
            },
          ]}
        >
          <View style={styles.headerLeft}>
            <BreathingOrb
              outerColor={theme.accentSoft}
              innerColor={theme.accent}
              size={38}
              coreSize={13}
              active={thinking}
            />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text
                style={[
                  styles.headerTitle,
                  { color: theme.text, fontFamily: serifFont },
                ]}
                numberOfLines={1}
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
                          ? "Home Server"
                          : "On-Device"}
                </Text>
              </View>
            </View>
          </View>

          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <TouchableOpacity
              activeOpacity={0.7}
              style={[
                styles.newThreadBtn,
                { borderColor: theme.border, backgroundColor: theme.surface },
              ]}
              onPress={onOpenHistory}
            >
              <Text style={{ fontSize: 13, fontWeight: "600", color: theme.text }}>
                History
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              activeOpacity={0.7}
              style={[
                styles.newThreadBtn,
                { borderColor: theme.border, backgroundColor: theme.surface },
              ]}
              onPress={onClearChat}
              disabled={thinking}
            >
              <Text style={{ fontSize: 13, fontWeight: "600", color: theme.text }}>
                New
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>

      <KeyboardAvoidingView
        style={styles.chatShell}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <View style={[styles.responsiveColumn, { maxWidth }]}>
          <FlatList
            ref={listRef}
            data={messages}
            keyExtractor={(item) => item.id}
            contentContainerStyle={{
              paddingHorizontal: horizontalPad,
              paddingTop: 18,
              paddingBottom: 20,
              gap: 14,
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
                      marginTop: 14,
                      alignSelf: "flex-start",
                      maxWidth: maxBubbleWidth,
                    },
                  ]}
                >
                  {streamingText === "" ? (
                    <TypingDots color={theme.accent} />
                  ) : (
                    <Text
                      style={{
                        color: theme.text,
                        fontSize: 15.5,
                        lineHeight: 22.5,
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

          {/* Composer */}
          <View
            style={[
              styles.composerWrap,
              {
                paddingHorizontal: horizontalPad,
                paddingBottom: Platform.OS === "android" ? 12 : 8,
              },
            ]}
          >
            <View
              style={[
                styles.inputBar,
                { backgroundColor: theme.surface, borderColor: theme.border },
              ]}
            >
              <TextInput
                style={[
                  styles.input,
                  {
                    color: theme.text,
                    maxHeight: isLandscape ? 72 : 110,
                  },
                ]}
                placeholder="Write whatever's on your mind..."
                placeholderTextColor={theme.muted}
                value={input}
                onChangeText={onChangeInput}
                multiline
              />
              <TouchableOpacity
                activeOpacity={0.8}
                style={[
                  styles.sendCircle,
                  {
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
                    fontSize: 17,
                    fontWeight: "700",
                  }}
                >
                  ↑
                </Text>
              </TouchableOpacity>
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
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: "center",
    alignItems: "center",
  },
  avatarCore: {
    width: 12,
    height: 12,
    borderRadius: 6,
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
    minHeight: 36,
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
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: "center",
    alignItems: "center",
  },
});
