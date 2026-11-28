import React, { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { loginAccount, registerAccount } from "../api";
import { AuthSession } from "../authStorage";
import { AppTheme, serifFont } from "../theme";

export function AuthScreen({
  theme,
  horizontalPad,
  isWide,
  backendUrl,
  onSaveBackendUrl,
  onAuthenticated,
  onContinueAsGuest,
}: {
  theme: AppTheme;
  horizontalPad: number;
  isWide: boolean;
  backendUrl: string;
  onSaveBackendUrl: (url: string) => Promise<void>;
  onAuthenticated: (session: AuthSession) => void;
  onContinueAsGuest: () => void;
}) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [serverDraft, setServerDraft] = useState(backendUrl);
  const [showServer, setShowServer] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async () => {
    setError(null);
    if (!email.trim() || !password) {
      setError("Enter your email and password.");
      return;
    }
    setSubmitting(true);
    try {
      if (serverDraft.trim() && serverDraft.trim() !== backendUrl) {
        await onSaveBackendUrl(serverDraft.trim());
      }
      const session =
        mode === "register"
          ? await registerAccount(email, password, displayName)
          : await loginAccount(email, password);
      onAuthenticated(session);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not reach server.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: theme.bg }}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          { paddingHorizontal: horizontalPad },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        <View
          style={[
            styles.card,
            {
              backgroundColor: theme.surface,
              borderColor: theme.border,
              maxWidth: isWide ? 440 : "100%",
            },
          ]}
        >
          <View style={[styles.logoOrb, { backgroundColor: theme.accentSoft }]}>
            <View style={[styles.logoCore, { backgroundColor: theme.accent }]} />
          </View>

          <Text style={[styles.title, { color: theme.text, fontFamily: serifFont }]}>
            Companion
          </Text>
          <Text style={[styles.subtitle, { color: theme.muted }]}>
            {mode === "login"
              ? "Sign in to sync your threads, journal, and memories."
              : "Create an account to save your data encrypted on the server."}
          </Text>

          <View
            style={[
              styles.segmented,
              { backgroundColor: theme.surfaceAlt, borderColor: theme.border },
            ]}
          >
            {(["login", "register"] as const).map((m) => {
              const active = mode === m;
              return (
                <TouchableOpacity
                  key={m}
                  activeOpacity={0.75}
                  onPress={() => {
                    setMode(m);
                    setError(null);
                  }}
                  style={[
                    styles.segBtn,
                    active && {
                      backgroundColor: theme.surface,
                      borderColor: theme.border,
                      borderWidth: 1,
                    },
                  ]}
                >
                  <Text
                    style={{
                      fontSize: 13.5,
                      fontWeight: active ? "700" : "500",
                      color: active ? theme.text : theme.muted,
                    }}
                  >
                    {m === "login" ? "Sign In" : "Create Account"}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {mode === "register" && (
            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: theme.bg,
                  color: theme.text,
                  borderColor: theme.border,
                },
              ]}
              placeholder="Name (optional)"
              placeholderTextColor={theme.muted}
              value={displayName}
              onChangeText={setDisplayName}
            />
          )}

          <TextInput
            style={[
              styles.input,
              {
                backgroundColor: theme.bg,
                color: theme.text,
                borderColor: theme.border,
              },
            ]}
            placeholder="Email"
            placeholderTextColor={theme.muted}
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
            autoCorrect={false}
          />

          <TextInput
            style={[
              styles.input,
              {
                backgroundColor: theme.bg,
                color: theme.text,
                borderColor: theme.border,
              },
            ]}
            placeholder="Password (min 6 characters)"
            placeholderTextColor={theme.muted}
            value={password}
            onChangeText={setPassword}
            secureTextEntry
          />

          {Boolean(error) && (
            <Text style={{ color: theme.danger, fontSize: 13, lineHeight: 18 }}>
              {error}
            </Text>
          )}

          <TouchableOpacity
            activeOpacity={0.85}
            disabled={submitting}
            onPress={handleSubmit}
            style={[
              styles.primaryBtn,
              { backgroundColor: theme.accent, opacity: submitting ? 0.6 : 1 },
            ]}
          >
            <Text style={styles.primaryBtnText}>
              {submitting
                ? "Please wait..."
                : mode === "login"
                  ? "Sign In"
                  : "Create Account"}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.75}
            onPress={() => setShowServer((v) => !v)}
            style={{ alignItems: "center", paddingTop: 4 }}
          >
            <Text style={{ color: theme.muted, fontSize: 12.5, fontWeight: "600" }}>
              {showServer ? "Hide server address" : "Change server address"}
            </Text>
          </TouchableOpacity>

          {showServer && (
            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: theme.bg,
                  color: theme.text,
                  borderColor: theme.border,
                },
              ]}
              placeholder="http://192.168.0.6:8000"
              placeholderTextColor={theme.muted}
              value={serverDraft}
              onChangeText={setServerDraft}
              autoCapitalize="none"
              autoCorrect={false}
            />
          )}

          <TouchableOpacity
            activeOpacity={0.75}
            onPress={onContinueAsGuest}
            style={{ alignItems: "center", paddingVertical: 6 }}
          >
            <Text style={{ color: theme.accent, fontSize: 13.5, fontWeight: "600" }}>
              Continue without account
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flexGrow: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 28,
  },
  card: {
    width: "100%",
    padding: 24,
    borderRadius: 22,
    borderWidth: 1,
    gap: 12,
  },
  logoOrb: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: "center",
    alignItems: "center",
  },
  logoCore: {
    width: 15,
    height: 15,
    borderRadius: 8,
  },
  title: { fontSize: 28, fontWeight: "700", letterSpacing: -0.4 },
  subtitle: { fontSize: 14, lineHeight: 20 },
  segmented: {
    flexDirection: "row",
    padding: 4,
    borderRadius: 12,
    borderWidth: 1,
    gap: 4,
    marginTop: 4,
  },
  segBtn: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 9,
    borderRadius: 9,
  },
  input: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    fontSize: 14.5,
  },
  primaryBtn: {
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: "center",
    marginTop: 4,
  },
  primaryBtnText: { color: "#FFFFFF", fontWeight: "700", fontSize: 15 },
});
