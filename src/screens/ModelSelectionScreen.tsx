import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  BackHandler,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import {
  ActiveModelInfo,
  ModelManifest,
} from "../api";
import { BreathingOrb, FadeInView, ScalePressable } from "../components/Motion";
import { AppTheme, serifFont } from "../theme";

function formatModelSize(sizeMb: number): string {
  if (!sizeMb || sizeMb <= 0) return "~1.9 GB";
  if (sizeMb >= 1024) {
    return `${(sizeMb / 1024).toFixed(1)} GB`;
  }
  return `${sizeMb} MB`;
}

const FALLBACK_MODEL: ActiveModelInfo = {
  version: "v1",
  filename: "companion-v1.gguf",
  size_mb: 1930,
  release_notes: "Qwen 2.5 3B Q4_K_M tuned for offline private support.",
  is_active: true,
  updated_at: "",
};

export function ModelSelectionScreen({
  theme,
  horizontalPad,
  isWide,
  manifest,
  loadingManifest,
  installedVersion,
  localModelReady,
  isSwitching = false,
  onRefreshManifest,
  onStartDownloadAndContinue,
  onUseCloudOnly,
  onCancel,
}: {
  theme: AppTheme;
  horizontalPad: number;
  isWide: boolean;
  manifest: ModelManifest | null;
  loadingManifest: boolean;
  installedVersion: string;
  localModelReady: boolean;
  isSwitching?: boolean;
  onRefreshManifest: () => void;
  onStartDownloadAndContinue: (version: string) => void;
  onUseCloudOnly: () => void;
  onCancel?: () => void;
}) {
  const models: ActiveModelInfo[] =
    manifest?.models && manifest.models.length > 0
      ? manifest.models
      : manifest?.active_model
        ? [manifest.active_model]
        : [FALLBACK_MODEL];

  const defaultSelected =
    manifest?.active_version || models[0]?.version || "v1";
  const [selectedVersion, setSelectedVersion] = useState(defaultSelected);

  useEffect(() => {
    if (Platform.OS !== "android" || !isSwitching || !onCancel) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      onCancel();
      return true;
    });
    return () => sub.remove();
  }, [isSwitching, onCancel]);

  const chosenModel =
    models.find((m) => m.version === selectedVersion) || models[0];
  const alreadyInstalled =
    localModelReady && chosenModel.version === installedVersion;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: theme.bg }}
      contentContainerStyle={[
        styles.scroll,
        { paddingHorizontal: horizontalPad },
      ]}
      showsVerticalScrollIndicator={false}
    >
      <FadeInView
        distance={14}
        duration={320}
        style={[
          styles.card,
          {
            backgroundColor: theme.surface,
            borderColor: theme.border,
            maxWidth: isWide ? 540 : "100%",
          },
        ]}
      >
        <View style={styles.topRow}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <BreathingOrb
              outerColor={theme.accentSoft}
              innerColor={theme.accent}
              size={38}
              coreSize={13}
            />
            <Text
              style={{
                color: theme.accent,
                fontSize: 11.5,
                fontWeight: "700",
                letterSpacing: 1.1,
              }}
            >
              {isSwitching ? "ON-DEVICE MODELS" : "STEP 0 · CHOOSE AI MODEL"}
            </Text>
          </View>
          {onCancel ? (
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={onCancel}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Text style={{ color: theme.muted, fontSize: 13, fontWeight: "600" }}>
                Close
              </Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={onRefreshManifest}
              disabled={loadingManifest}
            >
              <Text style={{ color: theme.muted, fontSize: 12.5, fontWeight: "600" }}>
                {loadingManifest ? "Checking..." : "Refresh"}
              </Text>
            </TouchableOpacity>
          )}
        </View>

        <Text style={[styles.title, { color: theme.text, fontFamily: serifFont }]}>
          {isSwitching ? "Select On-Device Model" : "Choose your Aira model"}
        </Text>
        <Text style={[styles.subtitle, { color: theme.muted }]}>
          Pick a local model to download for private, offline conversations. It runs safely in the background while you finish your setup.
        </Text>

        {loadingManifest && !manifest && (
          <View style={styles.loadingRow}>
            <ActivityIndicator color={theme.accent} size="small" />
            <Text style={{ color: theme.muted, fontSize: 12.5 }}>
              Fetching available models from server...
            </Text>
          </View>
        )}

        <View style={{ gap: 10 }}>
          {models.map((m) => {
            const active = selectedVersion === m.version;
            const isRecommended =
              m.is_active || m.version === manifest?.active_version;
            const isInstalled = localModelReady && m.version === installedVersion;

            return (
              <ScalePressable
                key={m.version}
                scaleTo={0.985}
                onPress={() => setSelectedVersion(m.version)}
                style={[
                  styles.modelCard,
                  {
                    backgroundColor: active ? theme.accentSoft : theme.bg,
                    borderColor: active ? theme.accent : theme.border,
                  },
                ]}
              >
                <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
                  <View style={styles.modelHeader}>
                    <Text
                      style={{
                        color: active ? theme.accent : theme.text,
                        fontSize: 15.5,
                        fontWeight: "700",
                      }}
                    >
                      Aira {m.version.toUpperCase()}
                    </Text>
                    <View
                      style={[
                        styles.badge,
                        { backgroundColor: theme.surface, borderColor: theme.border },
                      ]}
                    >
                      <Text
                        style={{
                          color: theme.text,
                          fontSize: 11,
                          fontWeight: "600",
                          fontVariant: ["tabular-nums"],
                        }}
                      >
                        {formatModelSize(m.size_mb)}
                      </Text>
                    </View>
                    {isRecommended && (
                      <View
                        style={[
                          styles.badge,
                          {
                            backgroundColor: theme.accent,
                            borderColor: theme.accent,
                          },
                        ]}
                      >
                        <Text
                          style={{
                            color: "#FFFFFF",
                            fontSize: 10.5,
                            fontWeight: "700",
                          }}
                        >
                          RECOMMENDED
                        </Text>
                      </View>
                    )}
                    {isInstalled && (
                      <View
                        style={[
                          styles.badge,
                          {
                            backgroundColor: theme.successSoft,
                            borderColor: theme.success,
                          },
                        ]}
                      >
                        <Text
                          style={{
                            color: theme.success,
                            fontSize: 10.5,
                            fontWeight: "700",
                          }}
                        >
                          INSTALLED
                        </Text>
                      </View>
                    )}
                  </View>

                  <Text
                    style={{
                      color: theme.muted,
                      fontSize: 12.5,
                      lineHeight: 18,
                    }}
                  >
                    {m.release_notes || "On-device private GGUF weights."}
                  </Text>
                </View>

                <View
                  style={[
                    styles.radioOuter,
                    { borderColor: active ? theme.accent : theme.border },
                  ]}
                >
                  {active && (
                    <View
                      style={[
                        styles.radioInner,
                        { backgroundColor: theme.accent },
                      ]}
                    />
                  )}
                </View>
              </ScalePressable>
            );
          })}
        </View>

        <View
          style={[
            styles.infoBox,
            { backgroundColor: theme.bg, borderColor: theme.border },
          ]}
        >
          <Text style={{ color: theme.muted, fontSize: 12, lineHeight: 17.5 }}>
            Downloads continue in the background while you answer setup questions or use Cloud AI, and resume automatically if you leave the app.
          </Text>
        </View>

        <View style={{ gap: 10, marginTop: 4 }}>
          <ScalePressable
            scaleTo={0.97}
            onPress={() => onStartDownloadAndContinue(chosenModel.version)}
            style={[styles.primaryBtn, { backgroundColor: theme.accent }]}
          >
            <Text style={styles.primaryBtnText}>
              {alreadyInstalled
                ? isSwitching
                  ? `Keep ${chosenModel.version.toUpperCase()}`
                  : "Continue to Setup"
                : `Download ${chosenModel.version.toUpperCase()} (${formatModelSize(chosenModel.size_mb)}) & Continue`}
            </Text>
          </ScalePressable>

          {!isSwitching && (
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={onUseCloudOnly}
              style={[
                styles.secondaryBtn,
                { borderColor: theme.border, backgroundColor: theme.bg },
              ]}
            >
              <Text style={{ color: theme.text, fontWeight: "600", fontSize: 13.5 }}>
                Use Cloud AI for now (Skip download)
              </Text>
            </TouchableOpacity>
          )}
        </View>
      </FadeInView>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flexGrow: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 24,
  },
  card: {
    width: "100%",
    padding: 22,
    borderRadius: 24,
    borderWidth: 1,
    gap: 15,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  title: {
    fontSize: 25,
    fontWeight: "700",
    letterSpacing: -0.4,
  },
  subtitle: {
    fontSize: 13.5,
    lineHeight: 20,
  },
  loadingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 4,
  },
  modelCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
  },
  modelHeader: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 6,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    borderWidth: 1,
  },
  radioOuter: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  infoBox: {
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  primaryBtn: {
    paddingVertical: 14,
    paddingHorizontal: 18,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryBtnText: {
    color: "#FFFFFF",
    fontWeight: "700",
    fontSize: 14.5,
    textAlign: "center",
  },
  secondaryBtn: {
    paddingVertical: 13,
    paddingHorizontal: 18,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
});
