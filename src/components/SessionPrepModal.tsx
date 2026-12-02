import React, { useMemo, useState } from "react";
import {
  Modal,
  Platform,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { JournalEntry } from "../journalStorage";
import { StoredMessage } from "../llm";
import { MoodEntry } from "../moodStorage";
import { UserProfile } from "../profileStorage";
import { buildSessionPrepReport } from "../sessionPrep";
import { AppTheme } from "../theme";
import { fonts, useTypography } from "../typography";

export function SessionPrepModal({
  visible,
  theme,
  profile,
  moodEntries,
  journalEntries,
  messages,
  onClose,
}: {
  visible: boolean;
  theme: AppTheme;
  profile: UserProfile | null;
  moodEntries: MoodEntry[];
  journalEntries: JournalEntry[];
  messages: StoredMessage[];
  onClose: () => void;
}) {
  const typo = useTypography();
  const [windowDays, setWindowDays] = useState<14 | 30>(14);
  const [anonymized, setAnonymized] = useState(true);

  const report = useMemo(
    () =>
      buildSessionPrepReport({
        windowDays,
        anonymized,
        profile,
        moodEntries,
        journalEntries,
        messages,
      }),
    [windowDays, anonymized, profile, moodEntries, journalEntries, messages],
  );

  const handleShare = async () => {
    await Share.share({
      title: `Therapist Session Prep (${windowDays} days)`,
      message: report.plainText,
    });
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={[styles.root, { backgroundColor: theme.bg }]}>
        <View style={styles.header}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={[typo.subPageTitle, { color: theme.text }]}>
              Session prep
            </Text>
            <Text style={[typo.caption, { color: theme.muted }]}>
              A condensed summary to bring to your therapist or counselor.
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

        {/* Controls */}
        <View style={styles.controlsRow}>
          <View style={{ flexDirection: "row", gap: 6 }}>
            {([14, 30] as const).map((d) => {
              const active = windowDays === d;
              return (
                <TouchableOpacity
                  key={d}
                  onPress={() => setWindowDays(d)}
                  style={[
                    styles.pill,
                    {
                      backgroundColor: active ? theme.accentSoft : theme.surface,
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
                    Last {d} days
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <TouchableOpacity
            onPress={() => setAnonymized((v) => !v)}
            style={[
              styles.pill,
              {
                backgroundColor: anonymized ? theme.successSoft : theme.surface,
                borderColor: anonymized ? theme.success : theme.border,
              },
            ]}
          >
            <Text
              style={{
                color: anonymized ? theme.success : theme.muted,
                fontSize: 12.5,
                fontWeight: "600",
              }}
            >
              {anonymized ? "Anonymized: On" : "Anonymized: Off"}
            </Text>
          </TouchableOpacity>
        </View>

        <ScrollView
          contentContainerStyle={{ gap: 14, paddingBottom: 24 }}
          showsVerticalScrollIndicator={false}
        >
          <View
            style={[
              styles.card,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
          >
            <Text style={[typo.rowTitle, { color: theme.text }]}>
              Handoff preview
            </Text>
            <Text
              selectable
              style={{
                fontFamily: fonts.sans,
                fontSize: 13.5,
                lineHeight: 21,
                color: theme.text,
              }}
            >
              {report.plainText}
            </Text>
          </View>
        </ScrollView>

        <View style={styles.footer}>
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={handleShare}
            style={[styles.shareBtn, { backgroundColor: theme.accent }]}
          >
            <Text style={{ color: "#FFFFFF", fontSize: 15, fontWeight: "700" }}>
              Share or copy for therapist
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: Platform.OS === "android" ? 42 : 56,
    paddingBottom: 22,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 14,
  },
  closeBtn: {
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: 99,
    borderWidth: 1,
    justifyContent: "center",
  },
  controlsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    gap: 8,
    marginBottom: 14,
  },
  pill: {
    paddingHorizontal: 12,
    minHeight: 38,
    borderRadius: 99,
    borderWidth: 1,
    justifyContent: "center",
  },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    gap: 10,
  },
  footer: {
    paddingTop: 12,
  },
  shareBtn: {
    minHeight: 50,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
});
