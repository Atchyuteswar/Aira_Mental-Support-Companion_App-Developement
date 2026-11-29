import React, { useCallback, useEffect, useState } from "react";
import {
  Alert,
  BackHandler,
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
import { fonts, useTypography } from "../typography";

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
  const typo = useTypography();
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const prompt = WRITING_PROMPTS[new Date().getDate() % WRITING_PROMPTS.length];
  const words = countWords(draft);

  const closeEditor = useCallback(() => {
    setEditorOpen(false);
    setEditingId(null);
  }, []);

  useEffect(() => {
    if (!editorOpen) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      closeEditor();
      return true;
    });
    return () => sub.remove();
  }, [editorOpen, closeEditor]);

  const openNewEntry = useCallback(() => {
    setEditingId(null);
    onChangeDraft("");
    setEditorOpen(true);
  }, [onChangeDraft]);

  const openExistingEntry = useCallback(
    (entry: JournalEntry) => {
      setEditingId(entry.id);
      onChangeDraft(entry.body);
      setEditorOpen(true);
    },
    [onChangeDraft],
  );

  const handleSave = () => {
    if (!draft.trim()) return;
    onSave(draft.trim(), editingId);
    closeEditor();
  };

  const confirmDelete = useCallback(
    (entry: JournalEntry) => {
      Alert.alert("Delete entry", "This can't be undone.", [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => {
            if (editingId === entry.id) {
              onChangeDraft("");
              closeEditor();
            }
            onDelete(entry.id);
          },
        },
      ]);
    },
    [editingId, onDelete, onChangeDraft, closeEditor],
  );

  const renderEntry = useCallback(
    ({ item }: { item: JournalEntry }) => {
      const date = new Date(item.createdAt);
      const day = date.toLocaleDateString([], { day: "numeric" });
      const month = date.toLocaleDateString([], { month: "short" }).toUpperCase();
      const time = date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
      const edited = item.updatedAt !== item.createdAt;

      return (
        <TouchableOpacity
          activeOpacity={0.78}
          onPress={() => openExistingEntry(item)}
          style={[
            styles.entryRow,
            {
              backgroundColor: theme.surface,
              borderColor: theme.border,
            },
          ]}
        >
          <View style={styles.dateCol}>
            <Text style={[styles.dateDay, { color: theme.text, fontFamily: serifFont }]}>
              {day}
            </Text>
            <Text style={[styles.dateMonth, { color: theme.muted }]}>{month}</Text>
          </View>

          <View style={{ flex: 1, minWidth: 0, gap: 8 }}>
            <Text
              style={[typo.body, { color: theme.text }]}
              numberOfLines={3}
            >
              {item.body}
            </Text>
            <View style={styles.entryMeta}>
              <Text
                style={[typo.mono, { color: theme.muted, fontSize: typo.scale(11.5), flexShrink: 1 }]}
                numberOfLines={1}
              >
                {time} · {countWords(item.body)} words{edited ? " · edited" : ""}
              </Text>
              <View style={{ flexDirection: "row", gap: 14, flexShrink: 0 }}>
                <TouchableOpacity
                  onPress={() => onTalkAbout(item.body)}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Text style={[typo.pill, { color: theme.accent }]}>
                    Discuss
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => confirmDelete(item)}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Text style={[typo.pill, { color: theme.muted }]}>
                    Delete
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </TouchableOpacity>
      );
    },
    [theme, openExistingEntry, onTalkAbout, confirmDelete],
  );

  // --- Dedicated Editor Sub-Page ---
  if (editorOpen) {
    const editingEntry = editingId
      ? entries.find((e) => e.id === editingId) ?? null
      : null;

    return (
      <KeyboardAvoidingView
        style={{ flex: 1, backgroundColor: theme.bg }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View
          style={{
            flex: 1,
            width: "100%",
            maxWidth,
            alignSelf: "center",
            paddingHorizontal: horizontalPad,
            paddingTop: 18,
            paddingBottom: 22,
            gap: 14,
          }}
        >
          {/* Editor Header */}
          <View style={styles.editorHeader}>
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={closeEditor}
              style={styles.backRow}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 16 }}
            >
              <Text style={{ color: theme.accent, fontSize: 16, fontWeight: "700" }}>
                ‹
              </Text>
              <Text style={{ color: theme.accent, fontSize: 14.5, fontWeight: "600" }}>
                Journal
              </Text>
            </TouchableOpacity>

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

          {/* Distraction-free Writing Card */}
          <View
            style={[
              styles.editorCard,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
          >
            {!editingId && (
              <Text style={[styles.promptText, { color: theme.muted, fontFamily: serifFont }]}>
                {prompt}
              </Text>
            )}
            <TextInput
              style={[styles.editorInput, { color: theme.text }]}
              placeholder="Start writing..."
              placeholderTextColor={theme.muted}
              value={draft}
              onChangeText={onChangeDraft}
              multiline
              autoFocus={!editingId}
              textAlignVertical="top"
            />
            <View style={[styles.composerFooter, { borderTopColor: theme.border }]}>
              <Text
                style={{ color: theme.muted, fontSize: 12, fontVariant: ["tabular-nums"] }}
              >
                {editingId ? "Editing · " : ""}
                {words} {words === 1 ? "word" : "words"}
              </Text>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 16 }}>
                {draft.trim().length > 0 && (
                  <TouchableOpacity onPress={() => onTalkAbout(draft.trim())}>
                    <Text style={{ color: theme.accent, fontWeight: "600", fontSize: 13 }}>
                      Discuss with Aira
                    </Text>
                  </TouchableOpacity>
                )}
                {editingEntry && (
                  <TouchableOpacity onPress={() => confirmDelete(editingEntry)}>
                    <Text style={{ color: theme.danger, fontWeight: "600", fontSize: 13 }}>
                      Delete
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>
    );
  }

  // --- Root Journal Hub (Entries List) ---
  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <FlatList
        style={{ width: "100%", maxWidth, alignSelf: "center" }}
        data={entries}
        keyExtractor={(item) => item.id}
        renderItem={renderEntry}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingHorizontal: horizontalPad,
          paddingTop: 22,
          paddingBottom: 32,
          gap: 10,
        }}
        ListHeaderComponent={
          <View style={{ gap: 16, marginBottom: 8 }}>
            <View style={styles.hubHeader}>
              <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
                <Text
                  style={[typo.pageTitle, { color: theme.text }]}
                  maxFontSizeMultiplier={1.25}
                >
                  Journal
                </Text>
                <Text style={[typo.bodySmall, { color: theme.muted }]}>
                  Private entries, kept on this phone and backed up encrypted.
                </Text>
              </View>
              <TouchableOpacity
                activeOpacity={0.82}
                onPress={openNewEntry}
                style={[styles.newEntryBtn, { backgroundColor: theme.accent }]}
              >
                <Text style={[typo.button, { color: "#FFFFFF" }]} maxFontSizeMultiplier={1.2}>
                  + New
                </Text>
              </TouchableOpacity>
            </View>

            {/* Daily Prompt Card -> opens dedicated Editor */}
            <TouchableOpacity
              activeOpacity={0.78}
              onPress={openNewEntry}
              style={[
                styles.promptCard,
                { backgroundColor: theme.surface, borderColor: theme.border },
              ]}
            >
              <View style={{ flex: 1, gap: 5 }}>
                <Text style={[typo.sectionLabel, { color: theme.accent }]}>
                  TODAY&apos;S PROMPT
                </Text>
                <Text style={[typo.quote, { color: theme.text }]}>
                  “{prompt}”
                </Text>
                <Text style={[typo.caption, { color: theme.muted, fontFamily: fonts.sansMedium, marginTop: 2 }]}>
                  Tap to write a new entry →
                </Text>
              </View>
            </TouchableOpacity>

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
          <View
            style={[
              styles.emptyState,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
          >
            <Text style={{ color: theme.text, fontWeight: "600", fontSize: 15 }}>
              No journal entries yet
            </Text>
            <Text style={{ color: theme.muted, fontSize: 13, textAlign: "center" }}>
              Tap + New or today&apos;s prompt above to write your first private reflection.
            </Text>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  pageTitle: { fontSize: 30, fontWeight: "700", letterSpacing: -0.5 },
  hubHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 12,
  },
  newEntryBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
    marginTop: 4,
  },
  promptCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
  },
  editorHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  backRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 4,
  },
  editorCard: {
    flex: 1,
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    gap: 10,
  },
  promptText: {
    fontSize: 15.5,
    fontStyle: "italic",
    lineHeight: 22,
  },
  editorInput: {
    flex: 1,
    fontSize: 15.5,
    lineHeight: 23,
    padding: 0,
  },
  composerFooter: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
    paddingTop: 12,
    borderTopWidth: 1,
  },
  saveBtn: {
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: 10,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1,
  },
  entryRow: {
    flexDirection: "row",
    gap: 14,
    padding: 15,
    borderRadius: 14,
    borderWidth: 1,
  },
  dateCol: {
    width: 34,
    alignItems: "center",
    paddingTop: 1,
  },
  dateDay: {
    fontSize: 20,
    fontWeight: "600",
    lineHeight: 22,
    fontVariant: ["tabular-nums"],
  },
  dateMonth: {
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.7,
    marginTop: 2,
  },
  entryMeta: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  emptyState: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 24,
    alignItems: "center",
    gap: 6,
  },
});
