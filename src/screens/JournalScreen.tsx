import React, { useCallback, useState } from "react";
import {
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { JournalEntry } from "../journalStorage";
import { AppTheme, serifFont } from "../theme";

const WRITING_PROMPTS = [
  "What took up most of your attention today?",
  "What's something you keep putting off, and why?",
  "Describe one moment from today in detail.",
  "What would you tell yourself from a week ago?",
  "What are you looking forward to, even a little?",
];

function countWords(text: string): number {
  const trimmed = text.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

export function JournalScreen({
  theme,
  horizontalPad,
  maxWidth,
  entries,
  draft,
  onChangeDraft,
  onSave,
  onDelete,
  onTalkAbout,
}: {
  theme: AppTheme;
  horizontalPad: number;
  maxWidth: number | `${number}%`;
  entries: JournalEntry[];
  draft: string;
  onChangeDraft: (text: string) => void;
  onSave: (body: string, editingId: string | null) => void;
  onDelete: (id: string) => void;
  onTalkAbout: (body: string) => void;
}) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const prompt = WRITING_PROMPTS[new Date().getDate() % WRITING_PROMPTS.length];
  const words = countWords(draft);

  const handleSave = () => {
    if (!draft.trim()) return;
    onSave(draft.trim(), editingId);
    setEditingId(null);
  };

  const startEditing = useCallback(
    (entry: JournalEntry) => {
      setEditingId(entry.id);
      onChangeDraft(entry.body);
    },
    [onChangeDraft],
  );

  const cancelEditing = () => {
    setEditingId(null);
    onChangeDraft("");
  };

  const confirmDelete = useCallback(
    (entry: JournalEntry) => {
      Alert.alert("Delete entry", "This can't be undone.", [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => {
            if (editingId === entry.id) cancelEditing();
            onDelete(entry.id);
          },
        },
      ]);
    },
    [editingId, onDelete],
  );

  const renderEntry = useCallback(
    ({ item }: { item: JournalEntry }) => {
      const date = new Date(item.createdAt);
      const day = date.toLocaleDateString([], { day: "numeric" });
      const month = date.toLocaleDateString([], { month: "short" }).toUpperCase();
      const time = date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
      const edited = item.updatedAt !== item.createdAt;

      return (
        <View
          style={[
            styles.entryRow,
            {
              backgroundColor: theme.surface,
              borderColor: editingId === item.id ? theme.accent : theme.border,
            },
          ]}
        >
          <View style={styles.dateCol}>
            <Text style={[styles.dateDay, { color: theme.text, fontFamily: serifFont }]}>
              {day}
            </Text>
            <Text style={[styles.dateMonth, { color: theme.muted }]}>{month}</Text>
          </View>

          <View style={{ flex: 1, gap: 8 }}>
            <TouchableOpacity activeOpacity={0.7} onPress={() => startEditing(item)}>
              <Text
                style={{ color: theme.text, fontSize: 14.5, lineHeight: 21 }}
                numberOfLines={4}
              >
                {item.body}
              </Text>
            </TouchableOpacity>
            <View style={styles.entryMeta}>
              <Text
                style={{ color: theme.muted, fontSize: 12, fontVariant: ["tabular-nums"] }}
              >
                {time} · {countWords(item.body)} words{edited ? " · edited" : ""}
              </Text>
              <View style={{ flexDirection: "row", gap: 16 }}>
                <TouchableOpacity
                  onPress={() => onTalkAbout(item.body)}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Text style={{ color: theme.accent, fontSize: 12.5, fontWeight: "600" }}>
                    Discuss
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => confirmDelete(item)}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Text style={{ color: theme.muted, fontSize: 12.5, fontWeight: "600" }}>
                    Delete
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </View>
      );
    },
    [theme, editingId, startEditing, onTalkAbout, confirmDelete],
  );

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: theme.bg }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <FlatList
        style={{ width: "100%", maxWidth, alignSelf: "center" }}
        data={entries}
        keyExtractor={(item) => item.id}
        renderItem={renderEntry}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingHorizontal: horizontalPad,
          paddingTop: 22,
          paddingBottom: 32,
          gap: 10,
        }}
        ListHeaderComponent={
          <View style={{ gap: 14, marginBottom: 8 }}>
            <View style={{ gap: 4 }}>
              <Text style={[styles.pageTitle, { color: theme.text, fontFamily: serifFont }]}>
                Journal
              </Text>
              <Text style={{ color: theme.muted, fontSize: 14, lineHeight: 20 }}>
                Private entries, kept on this phone and backed up encrypted.
              </Text>
            </View>

            <View
              style={[
                styles.composer,
                { backgroundColor: theme.surface, borderColor: theme.border },
              ]}
            >
              {!draft && !editingId && (
                <Text style={[styles.promptText, { color: theme.muted, fontFamily: serifFont }]}>
                  {prompt}
                </Text>
              )}
              <TextInput
                style={[styles.composerInput, { color: theme.text }]}
                placeholder="Start writing..."
                placeholderTextColor={theme.muted}
                value={draft}
                onChangeText={onChangeDraft}
                multiline
                textAlignVertical="top"
              />
              <View style={[styles.composerFooter, { borderTopColor: theme.border }]}>
                <Text
                  style={{ color: theme.muted, fontSize: 12, fontVariant: ["tabular-nums"] }}
                >
                  {editingId ? "Editing · " : ""}
                  {words} {words === 1 ? "word" : "words"}
                </Text>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
                  {editingId && (
                    <TouchableOpacity onPress={cancelEditing}>
                      <Text style={{ color: theme.muted, fontWeight: "600", fontSize: 13.5 }}>
                        Cancel
                      </Text>
                    </TouchableOpacity>
                  )}
                  <TouchableOpacity
                    activeOpacity={0.8}
                    disabled={!draft.trim()}
                    onPress={handleSave}
                    style={[
                      styles.saveBtn,
                      { backgroundColor: draft.trim() ? theme.accent : theme.surfaceAlt },
                    ]}
                  >
                    <Text
                      style={{
                        color: draft.trim() ? "#FFFFFF" : theme.muted,
                        fontWeight: "700",
                        fontSize: 13.5,
                      }}
                    >
                      {editingId ? "Update" : "Save"}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>

            {entries.length > 0 && (
              <Text
                style={[
                  styles.sectionLabel,
                  { color: theme.muted, fontVariant: ["tabular-nums"] },
                ]}
              >
                {entries.length} {entries.length === 1 ? "ENTRY" : "ENTRIES"}
              </Text>
            )}
          </View>
        }
        ListEmptyComponent={
          <Text style={{ color: theme.muted, fontSize: 14, lineHeight: 20, paddingHorizontal: 2 }}>
            Nothing here yet. Entries you save show up below, newest first.
          </Text>
        }
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  pageTitle: { fontSize: 30, fontWeight: "700", letterSpacing: -0.5 },
  composer: {
    borderRadius: 16,
    borderWidth: 1,
    overflow: "hidden",
  },
  promptText: {
    fontSize: 15,
    lineHeight: 22,
    fontStyle: "italic",
    paddingHorizontal: 16,
    paddingTop: 14,
  },
  composerInput: {
    minHeight: 120,
    maxHeight: 260,
    fontSize: 15.5,
    lineHeight: 23,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
  },
  composerFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderTopWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
    paddingLeft: 16,
  },
  saveBtn: {
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 10,
    minHeight: 38,
    justifyContent: "center",
  },
  sectionLabel: { fontSize: 11, fontWeight: "700", letterSpacing: 1, paddingHorizontal: 2 },
  entryRow: {
    flexDirection: "row",
    gap: 14,
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
  },
  dateCol: { width: 36, alignItems: "center", paddingTop: 1 },
  dateDay: { fontSize: 22, fontWeight: "700", lineHeight: 26 },
  dateMonth: { fontSize: 10.5, fontWeight: "700", letterSpacing: 0.8 },
  entryMeta: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8,
  },
});
