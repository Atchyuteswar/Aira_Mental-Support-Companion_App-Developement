import React, { useState } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { AppTheme, serifFont } from "../theme";
import { fonts, useTypography } from "../typography";

/**
 * Zero-friction "Quick Vent" composer accessible even from the Lock Screen
 * without unlocking full app navigation.
 */
export function QuickVentModal({
  visible,
  theme,
  fromLockScreen = false,
  onClose,
  onSaveVent,
}: {
  visible: boolean;
  theme: AppTheme;
  fromLockScreen?: boolean;
  onClose: () => void;
  onSaveVent: (text: string) => Promise<void>;
}) {
  const typo = useTypography();
  const [text, setText] = useState("");
  const [savedBanner, setSavedBanner] = useState(false);

  const handleSave = async () => {
    const clean = text.trim();
    if (!clean) return;
    await onSaveVent(clean);
    setText("");
    setSavedBanner(true);
    setTimeout(() => {
      setSavedBanner(false);
      onClose();
    }, 900);
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={[styles.root, { backgroundColor: theme.bg }]}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <View style={styles.header}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={[typo.subPageTitle, { color: theme.text }]}>Quick vent</Text>
            <Text style={[typo.caption, { color: theme.muted }]}>
              {fromLockScreen
                ? "Saved privately to your journal — app stays locked."
                : "Get it out fast. Saved privately to your journal."}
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
            <Text style={{ color: theme.muted, fontSize: 13, fontWeight: "600" }}>
              Close
            </Text>
          </TouchableOpacity>
        </View>

        <View style={styles.body}>
          {savedBanner ? (
            <View
              style={[
                styles.savedBox,
                { backgroundColor: theme.successSoft, borderColor: theme.success },
              ]}
            >
              <Text style={{ color: theme.success, fontSize: 16, fontWeight: "700" }}>
                Saved safely to your private journal.
              </Text>
            </View>
          ) : (
            <TextInput
              autoFocus
              multiline
              textAlignVertical="top"
              placeholder="Write whatever is hitting you right now — no structure needed..."
              placeholderTextColor={theme.muted}
              value={text}
              onChangeText={setText}
              style={[
                styles.composer,
                {
                  backgroundColor: theme.surface,
                  borderColor: theme.border,
                  color: theme.text,
                },
              ]}
            />
          )}
        </View>

        <View style={styles.footer}>
          <TouchableOpacity
            activeOpacity={0.8}
            disabled={!text.trim()}
            onPress={handleSave}
            style={[
              styles.saveBtn,
              {
                backgroundColor: text.trim() ? theme.accent : theme.surfaceAlt,
              },
            ]}
          >
            <Text
              style={{
                color: text.trim() ? "#FFFFFF" : theme.muted,
                fontSize: 15,
                fontFamily: fonts.sansMedium,
                fontWeight: "700",
              }}
            >
              Save privately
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
    paddingHorizontal: 20,
    paddingTop: Platform.OS === "android" ? 42 : 56,
    paddingBottom: 24,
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
  body: {
    flex: 1,
  },
  composer: {
    flex: 1,
    borderRadius: 16,
    borderWidth: 1,
    padding: 18,
    fontFamily: serifFont,
    fontSize: 17,
    lineHeight: 26,
  },
  savedBox: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 24,
    alignItems: "center",
  },
  footer: {
    paddingTop: 14,
  },
  saveBtn: {
    minHeight: 50,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
});
