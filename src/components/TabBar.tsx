import React from "react";
import { Platform, StyleSheet, Text, TouchableOpacity, View } from "react-native";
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

const TABS: { id: TabId; label: string }[] = [
  { id: "home", label: "Today" },
  { id: "chat", label: "Chat" },
  { id: "journal", label: "Journal" },
  { id: "history", label: "History" },
  { id: "wellness", label: "Calm" },
  { id: "settings", label: "Settings" },
];

function renderTabIcon(id: TabId, color: string) {
  switch (id) {
    case "home":
      return <HomeIcon color={color} size={19} />;
    case "chat":
      return <ChatIcon color={color} size={19} />;
    case "journal":
      return <JournalIcon color={color} size={19} />;
    case "history":
      return <HistoryIcon color={color} size={19} />;
    case "wellness":
      return <WellnessIcon color={color} size={19} />;
    case "settings":
      return <SettingsIcon color={color} size={19} />;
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
  if (variant === "rail") {
    return (
      <View
        style={[
          styles.railOuter,
          {
            width: expandedRail ? 200 : 78,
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
                {renderTabIcon(tab.id, color)}
                {expandedRail && (
                  <Text
                    style={{
                      fontSize: 14,
                      fontWeight: active ? "700" : "500",
                      color,
                    }}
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
          paddingTop: compactVertical ? 4 : 8,
          paddingBottom: compactVertical ? 4 : Platform.OS === "android" ? 10 : 6,
        },
      ]}
    >
      <View style={[styles.inner, { maxWidth }]}>
        {TABS.map((tab) => {
          const active = activeTab === tab.id;
          const color = active ? theme.accent : theme.muted;
          return (
            <TouchableOpacity
              key={tab.id}
              activeOpacity={0.7}
              onPress={() => onSelectTab(tab.id)}
              style={[styles.tabBtn, compactVertical && { minHeight: 40 }]}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
            >
              {renderTabIcon(tab.id, color)}
              <Text
                style={{
                  fontSize: 10.5,
                  fontWeight: active ? "700" : "500",
                  color,
                }}
                numberOfLines={1}
              >
                {tab.label}
              </Text>
              <View
                style={[
                  styles.activeBar,
                  { backgroundColor: active ? theme.accent : "transparent" },
                ]}
              />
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
    paddingHorizontal: 8,
  },
  inner: {
    width: "100%",
    flexDirection: "row",
    justifyContent: "space-around",
  },
  tabBtn: {
    flex: 1,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  activeBar: {
    width: 16,
    height: 2,
    borderRadius: 1,
    marginTop: 1,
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
