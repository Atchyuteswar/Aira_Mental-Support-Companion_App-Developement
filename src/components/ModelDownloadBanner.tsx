import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { DownloadProgressInfo } from "../llm";
import { ModelStatus } from "../screens/HomeScreen";
import { AppTheme } from "../theme";

export function ModelDownloadBanner({
  theme,
  modelStatus,
  progress,
  progressInfo,
  targetVersion,
  pausedPercent,
  onResumeOrRetry,
  onPause,
  compact = false,
}: {
  theme: AppTheme;
  modelStatus: ModelStatus;
  progress: number;
  progressInfo?: DownloadProgressInfo | null;
  targetVersion: string;
  pausedPercent?: number | null;
  onResumeOrRetry?: () => void;
  onPause?: () => void;
  compact?: boolean;
}) {
  const isDownloading = modelStatus === "downloading";
  const isLoading = modelStatus === "loading";
  const isPaused = !isDownloading && !isLoading && typeof pausedPercent === "number" && pausedPercent > 0;
  const isError = modelStatus === "error";

  if (!isDownloading && !isLoading && !isPaused && !isError && modelStatus !== "ready") {
    return null;
  }

  // In compact global mode, only show when active (downloading, loading, or paused/error)
  if (compact && modelStatus === "ready" && !isPaused) {
    return null;
  }

  const pct = isDownloading ? progress : pausedPercent ?? 0;
  const mbText =
    progressInfo && progressInfo.totalMB > 0
      ? ` · ${progressInfo.writtenMB}/${progressInfo.totalMB} MB`
      : "";

  return (
    <View
      style={[
        styles.wrap,
        {
          backgroundColor: theme.surface,
          borderColor:
            modelStatus === "ready"
              ? `${theme.success}55`
              : isError
                ? `${theme.danger}55`
                : `${theme.accent}45`,
          paddingVertical: compact ? 8 : 11,
          paddingHorizontal: compact ? 12 : 14,
        },
      ]}
    >
      <View style={styles.topRow}>
        <View style={styles.leftRow}>
          <View
            style={[
              styles.dot,
              {
                backgroundColor:
                  modelStatus === "ready"
                    ? theme.success
                    : isError
                      ? theme.danger
                      : theme.accent,
              },
            ]}
          />
          <Text
            style={{
              color: theme.text,
              fontSize: compact ? 12 : 13,
              fontWeight: "600",
              flexShrink: 1,
            }}
            numberOfLines={1}
          >
            {isDownloading
              ? `Downloading AI model (${targetVersion}) · ${pct}%${mbText}`
              : isLoading
                ? `Loading model (${targetVersion}) into memory…`
                : modelStatus === "ready"
                  ? `On-device model (${targetVersion}) ready`
                  : isPaused
                    ? `Download paused (${targetVersion}) at ${pct}%`
                    : `Model download interrupted (${targetVersion})`}
          </Text>
        </View>

        {isDownloading && onPause && (
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={onPause}
            hitSlop={{ top: 6, bottom: 6, left: 8, right: 8 }}
          >
            <Text style={{ color: theme.muted, fontSize: 12, fontWeight: "700" }}>
              Pause
            </Text>
          </TouchableOpacity>
        )}

        {(isPaused || isError) && onResumeOrRetry && (
          <TouchableOpacity
            activeOpacity={0.75}
            onPress={onResumeOrRetry}
            hitSlop={{ top: 6, bottom: 6, left: 8, right: 8 }}
          >
            <Text style={{ color: theme.accent, fontSize: 12, fontWeight: "700" }}>
              {isPaused ? "Resume" : "Retry"}
            </Text>
          </TouchableOpacity>
        )}
      </View>

      {(isDownloading || isPaused || isLoading) && (
        <View style={[styles.track, { backgroundColor: theme.surfaceAlt }]}>
          <View
            style={[
              styles.fill,
              {
                width: `${isLoading ? 100 : Math.max(4, pct)}%`,
                backgroundColor: isLoading ? theme.warm : theme.accent,
              },
            ]}
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    borderRadius: 14,
    borderWidth: 1,
    gap: 7,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  leftRow: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  track: {
    height: 5,
    borderRadius: 99,
    overflow: "hidden",
  },
  fill: {
    height: "100%",
    borderRadius: 99,
  },
});
