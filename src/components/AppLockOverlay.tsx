import React, { useEffect, useRef, useState } from "react";
import {
  Animated,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { AppTheme } from "../theme";
import { fonts, useTypography } from "../typography";

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "⌫"];

export function AppLockOverlay({
  mode,
  theme,
  onVerifyPin,
  onSavePin,
  onCancel,
  onOpenQuickVent,
}: {
  mode: "unlock" | "setup";
  theme: AppTheme;
  onVerifyPin?: (pin: string) => Promise<boolean>;
  onSavePin?: (pin: string) => Promise<void>;
  onCancel?: () => void;
  onOpenQuickVent?: () => void;
}) {
  const typo = useTypography();
  const [step, setStep] = useState<"enter" | "confirm">("enter");
  const [firstPin, setFirstPin] = useState("");
  const [pin, setPin] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const shakeAnim = useRef(new Animated.Value(0)).current;

  const triggerShake = (message: string) => {
    setErrorMsg(message);
    setPin("");
    Animated.sequence([
      Animated.timing(shakeAnim, { toValue: 10, duration: 55, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: -10, duration: 55, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 8, duration: 55, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: -8, duration: 55, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 0, duration: 55, useNativeDriver: true }),
    ]).start();
  };

  useEffect(() => {
    if (pin.length !== 4) return;

    const timer = setTimeout(async () => {
      if (mode === "unlock") {
        const ok = onVerifyPin ? await onVerifyPin(pin) : true;
        if (!ok) {
          triggerShake("Incorrect PIN. Try again.");
        }
      } else if (step === "enter") {
        setFirstPin(pin);
        setPin("");
        setErrorMsg(null);
        setStep("confirm");
      } else {
        if (pin !== firstPin) {
          setStep("enter");
          setFirstPin("");
          triggerShake("PINs didn't match. Start again.");
        } else if (onSavePin) {
          await onSavePin(pin);
        }
      }
    }, 120);

    return () => clearTimeout(timer);
  }, [pin, mode, step, firstPin, onVerifyPin, onSavePin]);

  const handlePressKey = (k: string) => {
    if (!k) return;
    if (k === "⌫") {
      setPin((prev) => prev.slice(0, -1));
      return;
    }
    if (pin.length < 4) {
      setErrorMsg(null);
      setPin((prev) => prev + k);
    }
  };

  const title =
    mode === "unlock"
      ? "Unlock Aira"
      : step === "enter"
        ? "Create a 4-Digit PIN"
        : "Confirm Your PIN";

  const subtitle =
    mode === "unlock"
      ? "Enter your private PIN to continue."
      : step === "enter"
        ? "Keeps your journal, chats, and memories private on this device."
        : "Re-enter your 4-digit PIN to confirm.";

  return (
    <View style={[styles.backdrop, { backgroundColor: theme.bg }]}>
      <View style={styles.container}>
        <View style={styles.header}>
          <View
            style={[
              styles.lockOrb,
              { backgroundColor: theme.accentSoft, borderColor: `${theme.accent}40` },
            ]}
          >
            <View style={[styles.lockCore, { backgroundColor: theme.accent }]} />
          </View>
          <Text style={[typo.subPageTitle, { color: theme.text, textAlign: "center" }]}>
            {title}
          </Text>
          <Text style={[typo.bodySmall, { color: theme.muted, textAlign: "center", maxWidth: 280 }]}>
            {subtitle}
          </Text>
        </View>

        <Animated.View
          style={[
            styles.dotsRow,
            { transform: [{ translateX: shakeAnim }] },
          ]}
        >
          {[0, 1, 2, 3].map((idx) => {
            const filled = idx < pin.length;
            return (
              <View
                key={idx}
                style={[
                  styles.pinDot,
                  {
                    backgroundColor: filled ? theme.accent : "transparent",
                    borderColor: errorMsg
                      ? theme.danger
                      : filled
                        ? theme.accent
                        : theme.border,
                  },
                ]}
              />
            );
          })}
        </Animated.View>

        <Text
          style={[
            typo.caption,
            {
              color: errorMsg ? theme.danger : "transparent",
              minHeight: 18,
              textAlign: "center",
              fontFamily: fonts.sansMedium,
            },
          ]}
        >
          {errorMsg || " "}
        </Text>

        <View style={styles.keypad}>
          {KEYS.map((k, i) => (
            <View key={i} style={styles.keyCell}>
              {k ? (
                <TouchableOpacity
                  activeOpacity={0.7}
                  onPress={() => handlePressKey(k)}
                  style={[
                    styles.keyBtn,
                    {
                      backgroundColor: k === "⌫" ? "transparent" : theme.surface,
                      borderColor: k === "⌫" ? "transparent" : theme.border,
                    },
                  ]}
                >
                  <Text
                    style={{
                      fontFamily: k === "⌫" ? fonts.sansMedium : fonts.mono,
                      color: theme.text,
                      fontSize: k === "⌫" ? 20 : 22,
                      fontWeight: "600",
                    }}
                  >
                    {k}
                  </Text>
                </TouchableOpacity>
              ) : null}
            </View>
          ))}
        </View>

        {mode === "unlock" && onOpenQuickVent && (
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={onOpenQuickVent}
            style={{
              marginTop: 4,
              paddingVertical: 11,
              paddingHorizontal: 18,
              borderRadius: 99,
              borderWidth: 1,
              borderColor: theme.border,
              backgroundColor: theme.surface,
            }}
          >
            <Text style={[typo.rowTitle, { color: theme.accent, fontSize: typo.scale(13.5) }]}>
              Quick vent without unlocking
            </Text>
          </TouchableOpacity>
        )}

        {mode === "setup" && onCancel && (
          <TouchableOpacity
            activeOpacity={0.75}
            onPress={onCancel}
            style={{ paddingVertical: 10, paddingHorizontal: 18 }}
          >
            <Text style={[typo.rowTitle, { color: theme.muted, fontSize: typo.scale(14) }]}>
              Cancel
            </Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 100,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 24,
  },
  container: {
    width: "100%",
    maxWidth: 340,
    alignItems: "center",
    gap: 18,
  },
  header: {
    alignItems: "center",
    gap: 8,
  },
  lockOrb: {
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  lockCore: {
    width: 18,
    height: 18,
    borderRadius: 9,
  },
  dotsRow: {
    flexDirection: "row",
    gap: 18,
    paddingVertical: 8,
  },
  pinDot: {
    width: 15,
    height: 15,
    borderRadius: 8,
    borderWidth: 2,
  },
  keypad: {
    flexDirection: "row",
    flexWrap: "wrap",
    width: "100%",
    maxWidth: 280,
    justifyContent: "center",
  },
  keyCell: {
    width: "33.33%",
    alignItems: "center",
    paddingVertical: 8,
  },
  keyBtn: {
    width: 66,
    height: 66,
    borderRadius: 33,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
});
