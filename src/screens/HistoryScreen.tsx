import React, { useCallback, useMemo, useState } from "react";
import {
  Alert,
  FlatList,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { ChatSession } from "../chatHistoryStorage";
import { SearchIcon } from "../components/Icons";
import { StoredMessage } from "../llm";
import { AppTheme, serifFont } from "../theme";

export function HistoryScreen({
  theme,
  horizontalPad,
  maxWidth,
  currentMessages,
  sessions,
  restoring,
  onOpenCurrentChat,
  onStartNewChat,
  onResumeSession,
  onDeleteSession,
  onRestoreFromServer,
}: {
  theme: AppTheme;
  horizontalPad: number;
  maxWidth: number | `${number}%`;
  currentMessages: StoredMessage[];
  sessions: ChatSession[];
  restoring: boolean;
  onOpenCurrentChat: () => void;
  onStartNewChat: () => void;
  onResumeSession: (session: ChatSession) => void;
  onDeleteSession: (sessionId: string) => void;
  onRestoreFromServer: () => void;
}) {
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();

  const filteredSessions = useMemo(
    () =>
      q
        ? sessions.filter(
            (s) =>
              s.title.toLowerCase().includes(q) ||
              s.preview.toLowerCase().includes(q) ||
              s.messages.some((m) => m.content.toLowerCase().includes(q)),
          )
        : sessions,
    [sessions, q],
  );

  const currentUserCount = currentMessages.filter((m) => m.role === "user").length;
  const lastCurrent = currentMessages[currentMessages.length - 1];

  const confirmDelete = useCallback(
    (session: ChatSession) => {
      Alert.alert(
        "Delete Conversation",
        `Remove "${session.title}" from history?`,
        [
          { text: "Cancel", style: "cancel" },
          {
            text: "Delete",
            style: "destructive",
            onPress: () => onDeleteSession(session.id),
          },
        ],
      );
    },
    [onDeleteSession],
  );

  const renderSession = useCallback(
    ({ item: session }: { item: ChatSession }) => {
      const dateLabel = new Date(session.updatedAt).toLocaleString([], {
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
      return (
        <TouchableOpacity
          activeOpacity={0.78}
          onPress={() => onResumeSession(session)}
          style={[
            styles.sessionRow,
            { backgroundColor: theme.surface, borderColor: theme.border },
          ]}
        >
          <View style={styles.cardTop}>
            <Text
              style={{
                color: theme.muted,
                fontSize: 12,
                fontVariant: ["tabular-nums"],
                flexShrink: 1,
              }}
              numberOfLines={1}
            >
              {dateLabel} · {session.messages.length} msgs
            </Text>
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => confirmDelete(session)}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Text style={{ color: theme.muted, fontSize: 13, fontWeight: "600" }}>
                Remove
              </Text>
            </TouchableOpacity>
          </View>
          <Text
            style={[styles.sessionTitle, { color: theme.text }]}
            numberOfLines={1}
          >
            {session.title}
          </Text>
          <Text
            style={{ color: theme.muted, fontSize: 13.5, lineHeight: 19 }}
            numberOfLines={2}
          >
            {session.preview}
          </Text>
        </TouchableOpacity>
      );
    },
    [theme, onResumeSession, confirmDelete],
  );

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg, alignItems: "center" }}>
      <FlatList
        style={{ width: "100%", maxWidth }}
        data={filteredSessions}
        keyExtractor={(item) => item.id}
        renderItem={renderSession}
        contentContainerStyle={{
          paddingHorizontal: horizontalPad,
          paddingTop: 22,
          paddingBottom: 32,
          gap: 10,
        }}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          <View style={{ gap: 16, marginBottom: 4 }}>
            <View style={styles.headerRow}>
              <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
                <TouchableOpacity
                  activeOpacity={0.7}
                  onPress={onOpenCurrentChat}
                  style={{ alignSelf: "flex-start", paddingVertical: 4 }}
                >
                  <Text style={{ color: theme.accent, fontWeight: "700", fontSize: 13.5 }}>
                    ← Back to Chat
                  </Text>
                </TouchableOpacity>
                <Text
                  style={[
                    styles.pageTitle,
                    { color: theme.text, fontFamily: serifFont },
                  ]}
                >
                  History
                </Text>
                <Text style={[styles.pageSub, { color: theme.muted }]}>
                  Past threads and encrypted server backups.
                </Text>
              </View>
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={onStartNewChat}
                style={[styles.newBtn, { backgroundColor: theme.accent }]}
              >
                <Text style={{ color: "#FFFFFF", fontWeight: "700", fontSize: 13 }}>
                  New Thread
                </Text>
              </TouchableOpacity>
            </View>

            {/* Search Input */}
            <View
              style={[
                styles.searchBox,
                { backgroundColor: theme.surface, borderColor: theme.border },
              ]}
            >
              <SearchIcon color={theme.muted} size={16} />
              <TextInput
                style={[styles.searchInput, { color: theme.text }]}
                placeholder="Search threads or messages..."
                placeholderTextColor={theme.muted}
                value={query}
                onChangeText={setQuery}
              />
              {query.length > 0 && (
                <TouchableOpacity
                  onPress={() => setQuery("")}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Text style={{ color: theme.muted, fontSize: 12.5, fontWeight: "600" }}>
                    Clear
                  </Text>
                </TouchableOpacity>
              )}
            </View>

            {/* Active Conversation */}
            {currentUserCount > 0 && (
              <TouchableOpacity
                activeOpacity={0.82}
                onPress={onOpenCurrentChat}
                style={[
                  styles.activeCard,
                  {
                    backgroundColor: theme.accentSoft,
                    borderColor: theme.accent,
                  },
                ]}
              >
                <View style={styles.cardTop}>
                  <Text style={[styles.badge, { color: theme.accent }]}>
                    ACTIVE THREAD
                  </Text>
                  <Text
                    style={{
                      color: theme.accent,
                      fontSize: 12,
                      fontWeight: "600",
                      fontVariant: ["tabular-nums"],
                    }}
                  >
                    {currentMessages.length} msgs →
                  </Text>
                </View>
                <Text
                  style={[styles.sessionTitle, { color: theme.text }]}
                  numberOfLines={1}
                >
                  {currentMessages.find((m) => m.role === "user")?.content ??
                    "Current Conversation"}
                </Text>
                {lastCurrent && (
                  <Text
                    style={{ color: theme.muted, fontSize: 13, lineHeight: 18 }}
                    numberOfLines={2}
                  >
                    {lastCurrent.content}
                  </Text>
                )}
              </TouchableOpacity>
            )}

            <View style={styles.sectionHeader}>
              <Text
                style={[
                  styles.sectionTitle,
                  { color: theme.text, fontVariant: ["tabular-nums"] },
                ]}
              >
                Archived ({filteredSessions.length})
              </Text>
              <TouchableOpacity
                activeOpacity={0.75}
                onPress={onRestoreFromServer}
                disabled={restoring}
              >
                <Text style={{ color: theme.accent, fontWeight: "600", fontSize: 13 }}>
                  {restoring ? "Restoring..." : "Restore from Server"}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        }
        ListEmptyComponent={
          <View
            style={[
              styles.emptyBox,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
          >
            <Text style={{ color: theme.muted, fontSize: 14, lineHeight: 20 }}>
              {q
                ? `No conversations matching "${query}".`
                : "No archived threads yet. Starting a new thread automatically saves your current conversation here."}
            </Text>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  pageTitle: { fontSize: 30, fontWeight: "700", letterSpacing: -0.5 },
  pageSub: { fontSize: 14, lineHeight: 20 },
  newBtn: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    minHeight: 40,
    justifyContent: "center",
  },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1,
  },
  searchInput: {
    flex: 1,
    fontSize: 14.5,
    paddingVertical: 2,
  },
  sectionHeader: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 2,
  },
  sectionTitle: { fontSize: 15, fontWeight: "700", letterSpacing: -0.1 },
  activeCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    gap: 6,
  },
  sessionRow: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    gap: 6,
  },
  emptyBox: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 18,
  },
  cardTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  badge: { fontSize: 10.5, fontWeight: "800", letterSpacing: 0.9 },
  sessionTitle: { fontSize: 15.5, fontWeight: "700", letterSpacing: -0.2 },
});
