import React, { useState } from "react";
import {
  Alert,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import {
  AnticipatedEvent,
  daysUntilEvent,
  EVENT_CATEGORIES,
  EventCategory,
  formatEventRelative,
  parseIcsText,
} from "../calendarEvents";
import { AppTheme } from "../theme";
import { fonts, useTypography } from "../typography";

function isoDaysFromNow(offsetDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function CalendarAnticipationModal({
  visible,
  theme,
  events,
  onClose,
  onSaveEvents,
}: {
  visible: boolean;
  theme: AppTheme;
  events: AnticipatedEvent[];
  onClose: () => void;
  onSaveEvents: (next: AnticipatedEvent[]) => Promise<void>;
}) {
  const typo = useTypography();
  const [title, setTitle] = useState("");
  const [dateIso, setDateIso] = useState(isoDaysFromNow(1));
  const [category, setCategory] = useState<EventCategory>("exam");
  const [note, setNote] = useState("");
  const [showIcs, setShowIcs] = useState(false);
  const [icsText, setIcsText] = useState("");

  const handleAdd = async () => {
    const cleanTitle = title.trim();
    if (!cleanTitle) return;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateIso.trim())) {
      Alert.alert("Date format", "Use YYYY-MM-DD (e.g. 2026-12-05).");
      return;
    }
    const item: AnticipatedEvent = {
      id: `ev-${Date.now()}`,
      title: cleanTitle,
      dateIso: dateIso.trim(),
      category,
      note: note.trim() || undefined,
      createdAt: new Date().toISOString(),
    };
    await onSaveEvents([...events, item]);
    setTitle("");
    setNote("");
  };

  const handleImportIcs = async () => {
    const parsed = parseIcsText(icsText);
    if (parsed.length === 0) {
      Alert.alert(
        "No events found",
        "Paste text from an .ics calendar export containing VEVENT entries.",
      );
      return;
    }
    await onSaveEvents([...events, ...parsed]);
    setIcsText("");
    setShowIcs(false);
    Alert.alert("Imported", `Added ${parsed.length} upcoming event${parsed.length === 1 ? "" : "s"}.`);
  };

  const handleRemove = async (id: string) => {
    await onSaveEvents(events.filter((e) => e.id !== id));
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={[styles.root, { backgroundColor: theme.bg }]}>
        <View style={styles.header}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={[typo.subPageTitle, { color: theme.text }]}>
              Upcoming events
            </Text>
            <Text style={[typo.caption, { color: theme.muted }]}>
              Opt-in calendar anticipation — Aira checks in before stressful days.
            </Text>
          </View>
          <TouchableOpacity
            activeOpacity={0.75}
            onPress={onClose}
            style={[
              styles.closeBtn,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
          >
            <Text style={{ color: theme.text, fontSize: 13, fontWeight: "600" }}>
              Done
            </Text>
          </TouchableOpacity>
        </View>

        <ScrollView
          contentContainerStyle={{ gap: 18, paddingBottom: 32 }}
          showsVerticalScrollIndicator={false}
        >
          {/* Add upcoming stressful event */}
          <View
            style={[
              styles.card,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
          >
            <Text style={[typo.rowTitle, { color: theme.text }]}>
              Flag an upcoming moment
            </Text>
            <TextInput
              style={[
                styles.input,
                { backgroundColor: theme.bg, borderColor: theme.border, color: theme.text },
              ]}
              placeholder="e.g. Final exam, Job interview, Dentist..."
              placeholderTextColor={theme.muted}
              value={title}
              onChangeText={setTitle}
            />

            <View style={styles.chipRow}>
              {[
                { label: "Today", val: isoDaysFromNow(0) },
                { label: "Tomorrow", val: isoDaysFromNow(1) },
                { label: "In 2 days", val: isoDaysFromNow(2) },
                { label: "Next week", val: isoDaysFromNow(7) },
              ].map((q) => {
                const active = dateIso === q.val;
                return (
                  <TouchableOpacity
                    key={q.label}
                    onPress={() => setDateIso(q.val)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: active ? theme.accentSoft : theme.bg,
                        borderColor: active ? theme.accent : theme.border,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        color: active ? theme.accent : theme.muted,
                        fontSize: 12,
                        fontWeight: active ? "700" : "500",
                      }}
                    >
                      {q.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: theme.bg,
                  borderColor: theme.border,
                  color: theme.text,
                  fontFamily: fonts.mono,
                },
              ]}
              placeholder="YYYY-MM-DD"
              placeholderTextColor={theme.muted}
              value={dateIso}
              onChangeText={setDateIso}
            />

            <View style={styles.chipRow}>
              {EVENT_CATEGORIES.map((c) => {
                const active = category === c.id;
                return (
                  <TouchableOpacity
                    key={c.id}
                    onPress={() => setCategory(c.id)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: active ? theme.accentSoft : theme.bg,
                        borderColor: active ? theme.accent : theme.border,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        color: active ? theme.accent : theme.muted,
                        fontSize: 12,
                        fontWeight: active ? "700" : "500",
                      }}
                    >
                      {c.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <TextInput
              style={[
                styles.input,
                { backgroundColor: theme.bg, borderColor: theme.border, color: theme.text },
              ]}
              placeholder="Optional note (what feels heavy about it?)"
              placeholderTextColor={theme.muted}
              value={note}
              onChangeText={setNote}
            />

            <View style={{ flexDirection: "row", gap: 10 }}>
              <TouchableOpacity
                activeOpacity={0.8}
                disabled={!title.trim()}
                onPress={handleAdd}
                style={[
                  styles.primaryBtn,
                  {
                    flex: 1,
                    backgroundColor: title.trim() ? theme.accent : theme.surfaceAlt,
                  },
                ]}
              >
                <Text
                  style={{
                    color: title.trim() ? "#FFFFFF" : theme.muted,
                    fontWeight: "700",
                    fontSize: 14,
                  }}
                >
                  Add event
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                activeOpacity={0.75}
                onPress={() => setShowIcs((v) => !v)}
                style={[
                  styles.secondaryBtn,
                  { borderColor: theme.border, backgroundColor: theme.bg },
                ]}
              >
                <Text style={{ color: theme.text, fontSize: 13, fontWeight: "600" }}>
                  Import .ics
                </Text>
              </TouchableOpacity>
            </View>

            {showIcs && (
              <View style={{ gap: 8, marginTop: 4 }}>
                <TextInput
                  multiline
                  placeholder="Paste .ics calendar file contents here..."
                  placeholderTextColor={theme.muted}
                  value={icsText}
                  onChangeText={setIcsText}
                  style={[
                    styles.input,
                    {
                      minHeight: 84,
                      backgroundColor: theme.bg,
                      borderColor: theme.border,
                      color: theme.text,
                    },
                  ]}
                />
                <TouchableOpacity
                  onPress={handleImportIcs}
                  style={[styles.primaryBtn, { backgroundColor: theme.accent }]}
                >
                  <Text style={{ color: "#FFFFFF", fontWeight: "700", fontSize: 13.5 }}>
                    Parse & Import Events
                  </Text>
                </TouchableOpacity>
              </View>
            )}
          </View>

          {/* Scheduled list */}
          <View style={{ gap: 10 }}>
            <Text style={[typo.rowTitle, { color: theme.text }]}>
              Flagged events ({events.length})
            </Text>
            {events.length === 0 ? (
              <View
                style={[
                  styles.card,
                  { backgroundColor: theme.surface, borderColor: theme.border },
                ]}
              >
                <Text style={[typo.bodySmall, { color: theme.muted }]}>
                  Nothing flagged yet. Add an exam, interview, or tough conversation and Aira will check in beforehand.
                </Text>
              </View>
            ) : (
              events.map((ev) => {
                const days = daysUntilEvent(ev.dateIso);
                return (
                  <View
                    key={ev.id}
                    style={[
                      styles.eventRow,
                      { backgroundColor: theme.surface, borderColor: theme.border },
                    ]}
                  >
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={[typo.rowTitle, { color: theme.text }]}>{ev.title}</Text>
                      <Text style={[typo.caption, { color: theme.muted }]}>
                        {formatEventRelative(days)} · {ev.dateIso}
                        {ev.note ? ` · ${ev.note}` : ""}
                      </Text>
                    </View>
                    <TouchableOpacity
                      onPress={() => handleRemove(ev.id)}
                      style={{ paddingHorizontal: 10, paddingVertical: 8 }}
                    >
                      <Text style={{ color: theme.danger, fontSize: 12.5, fontWeight: "600" }}>
                        Remove
                      </Text>
                    </TouchableOpacity>
                  </View>
                );
              })
            )}
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: Platform.OS === "android" ? 42 : 56,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 16,
  },
  closeBtn: {
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: 99,
    borderWidth: 1,
    justifyContent: "center",
  },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  input: {
    minHeight: 44,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 13,
    paddingVertical: 10,
    fontSize: 14,
  },
  chipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 7,
  },
  chip: {
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 99,
    borderWidth: 1,
  },
  primaryBtn: {
    minHeight: 44,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
  },
  secondaryBtn: {
    minHeight: 44,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 14,
  },
  eventRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
  },
});
