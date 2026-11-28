import React from "react";
import {
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import { AppTheme, serifFont } from "../theme";
import {
  ChatIcon,
  HistoryIcon,
  HomeIcon,
  JournalIcon,
  SettingsIcon,
  WellnessIcon,
} from "./Icons";

export type TabId = "home" | "chat" | "journal" | "history" | "wellness" | "settings";

const TABS: { id: TabId; label: string; shortLabel: string }[] = [
  { id: "home", label: "Today", shortLabel: "Today" },
  { id: "chat", label: "Chat", shortLabel: "Chat" },
  { id: "journal", label: "Journal", shortLabel: "Notes" },
  { id: "history", label: "History", shortLabel: "Past" },
  { id: "wellness", label: "Calm", shortLabel: "Calm" },
  { id: "settings", label: "Settings", shortLabel: "More" },
];

function renderTabIcon(id: TabId, color: string, size: number) {
  switch (id) {
    case "home":
      return <HomeIcon color={color} size={size} />;
    case "chat":
      return <ChatIcon color={color} size={size} />;
    case "journal":
      return <JournalIcon color={color} size={size} />;
    case "history":
      return <HistoryIcon color={color} size={size} />;
    case "wellness":
      return <WellnessIcon color={color} size={size} />;
    case "settings":
      return <SettingsIcon color={color} size={size} />;
  }
}

export function TabBar({
  activeTab,
  onSelectTab,
  theme,
  maxWidth,
  variant = "bottom",
  expandedRail = false,
  compactVertical = false,
}: {
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  theme: AppTheme;
  maxWidth: number | `${number}%`;
  variant?: "bottom" | "rail";
  expandedRail?: boolean;
  compactVertical?: boolean;
}) {
  const { width } = useWindowDimensions();
  const isNarrow = width < 380;
  const isVeryNarrow = width < 340;
  const iconSize = compactVertical ? 17 : isNarrow ? 17 : 19;

  if (variant === "rail") {
    return (
      <View
        style={[
          styles.railOuter,
          {
            width: expandedRail ? 204 : 78,
            backgroundColor: theme.surface,
            borderRightColor: theme.border,
          },
        ]}
      >
        <View style={[styles.railBrand, !expandedRail && { justifyContent: "center" }]}>
          <View style={[styles.brandOrb, { backgroundColor: theme.accentSoft }]}>
            <View style={[styles.brandCore, { backgroundColor: theme.accent }]} />
          </View>
          {expandedRail && (
            <Text style={[styles.brandText, { color: theme.text, fontFamily: serifFont }]}>
              Companion
            </Text>
          )}
        </View>

        <View style={{ gap: 6 }}>
          {TABS.map((tab) => {
            const active = activeTab === tab.id;
            const color = active ? theme.accent : theme.muted;
            return (
              <TouchableOpacity
                key={tab.id}
                activeOpacity={0.75}
                onPress={() => onSelectTab(tab.id)}
                style={[
                  styles.railBtn,
                  !expandedRail && { justifyContent: "center", paddingHorizontal: 0 },
                  active && { backgroundColor: theme.accentSoft },
                ]}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
              >
                {renderTabIcon(tab.id, color, 19)}
                {expandedRail && (
                  <Text
                    style={{
                      fontSize: 14,
                      fontWeight: active ? "700" : "500",
                      color,
                    }}
                    numberOfLines={1}
                  >
                    {tab.label}
                  </Text>
                )}
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
    );
  }

  return (
    <View
      style={[
        styles.outer,
        {
          backgroundColor: theme.surface,
          borderTopColor: theme.border,
          paddingTop: compactVertical ? 6 : 8,
          paddingBottom: compactVertical
            ? 6
            : Platform.OS === "android"
              ? 20
              : 10,
          paddingHorizontal: isNarrow ? 4 : 8,
        },
      ]}
    >
      <View style={[styles.inner, { maxWidth }]}>
        {TABS.map((tab) => {
          const active = activeTab === tab.id;
          const color = active ? theme.accent : theme.muted;
          const label = isVeryNarrow ? tab.shortLabel : tab.label;

          return (
            <TouchableOpacity
              key={tab.id}
              activeOpacity={0.72}
              onPress={() => onSelectTab(tab.id)}
              style={[
                styles.tabBtn,
                compactVertical && { minHeight: 40, gap: 2 },
              ]}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              accessibilityLabel={tab.label}
            >
              <View
                style={[
                  styles.iconPill,
                  {
                    width: isNarrow ? 38 : 46,
                    height: compactVertical ? 24 : 28,
                    backgroundColor: active ? theme.accentSoft : "transparent",
                  },
                ]}
              >
                {renderTabIcon(tab.id, color, iconSize)}
              </View>
              {!compactVertical && (
                <Text
                  style={{
                    fontSize: isNarrow ? 9.5 : 10.5,
                    fontWeight: active ? "700" : "500",
                    color,
                  }}
                  numberOfLines={1}
                  ellipsizeMode="clip"
                >
                  {label}
                </Text>
              )}
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: {
    width: "100%",
    alignItems: "center",
    borderTopWidth: 1,
  },
  inner: {
    width: "100%",
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  tabBtn: {
    flex: 1,
    minWidth: 0,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
    gap: 3,
  },
  iconPill: {
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  railOuter: {
    borderRightWidth: 1,
    paddingVertical: 20,
    paddingHorizontal: 12,
    gap: 24,
  },
  railBrand: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 6,
  },
  brandOrb: {
    width: 34,
    height: 34,
    borderRadius: 17,
    justifyContent: "center",
    alignItems: "center",
  },
  brandCore: {
    width: 11,
    height: 11,
    borderRadius: 6,
  },
  brandText: {
    fontSize: 18,
    fontWeight: "700",
    letterSpacing: -0.3,
  },
  railBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 14,
    minHeight: 46,
    borderRadius: 12,
  },
});
