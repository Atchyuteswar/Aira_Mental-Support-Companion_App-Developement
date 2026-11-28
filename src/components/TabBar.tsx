import React, { useEffect, useRef, useState } from "react";
import {
  Animated,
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
  HomeIcon,
  JournalIcon,
  SettingsIcon,
  WellnessIcon,
} from "./Icons";

export type TabId = "home" | "chat" | "journal" | "wellness" | "settings";

const TABS: { id: TabId; label: string }[] = [
  { id: "home", label: "Today" },
  { id: "chat", label: "Chat" },
  { id: "journal", label: "Journal" },
  { id: "wellness", label: "Calm" },
  { id: "settings", label: "Settings" },
];

function renderTabIcon(id: TabId, color: string, size: number) {
  switch (id) {
    case "home":
      return <HomeIcon color={color} size={size} />;
    case "chat":
      return <ChatIcon color={color} size={size} />;
    case "journal":
      return <JournalIcon color={color} size={size} />;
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
  const isNarrow = width < 360;
  const iconSize = compactVertical ? 20 : isNarrow ? 21 : 23;
  const pillWidth = isNarrow ? 50 : 58;
  const pillHeight = compactVertical ? 30 : 34;
  const pillTop = compactVertical ? 7 : 2;
  const outerPadTop = compactVertical ? 6 : 10;

  const [innerWidth, setInnerWidth] = useState(0);
  const activeIndex = Math.max(
    0,
    TABS.findIndex((t) => t.id === activeTab),
  );
  const slotWidth = innerWidth > 0 ? innerWidth / TABS.length : 0;
  const slideX = useRef(new Animated.Value(0)).current;
  const activeBounce = useRef(new Animated.Value(1)).current;
  const initializedRef = useRef(false);

  useEffect(() => {
    if (slotWidth <= 0) return;
    const target = activeIndex * slotWidth;
    if (!initializedRef.current) {
      initializedRef.current = true;
      slideX.setValue(target);
      return;
    }
    activeBounce.setValue(0.86);
    Animated.parallel([
      Animated.spring(slideX, {
        toValue: target,
        damping: 20,
        stiffness: 260,
        mass: 0.85,
        useNativeDriver: true,
      }),
      Animated.spring(activeBounce, {
        toValue: 1,
        damping: 12,
        stiffness: 280,
        mass: 0.7,
        useNativeDriver: true,
      }),
    ]).start();
  }, [activeIndex, slotWidth, slideX, activeBounce]);

  if (variant === "rail") {
    return (
      <View
        style={[
          styles.railOuter,
          {
            width: expandedRail ? 204 : 80,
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
              Aira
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
                  active && {
                    backgroundColor: theme.accentSoft,
                    borderColor: `${theme.accent}33`,
                    borderWidth: 1,
                  },
                ]}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
              >
                {active && (
                  <View
                    style={[
                      styles.railActiveBar,
                      { backgroundColor: theme.accent },
                    ]}
                  />
                )}
                {renderTabIcon(tab.id, color, 22)}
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
          paddingTop: outerPadTop,
          paddingBottom: compactVertical
            ? 6
            : Platform.OS === "android"
              ? 20
              : 12,
          paddingHorizontal: isNarrow ? 6 : 10,
        },
      ]}
    >
      <View
        style={[styles.inner, { maxWidth }]}
        onLayout={(e) => {
          const next = e.nativeEvent.layout.width;
          if (Math.abs(next - innerWidth) > 0.5) setInnerWidth(next);
        }}
      >
        {slotWidth > 0 && (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.slidingSlot,
              {
                width: slotWidth,
                transform: [{ translateX: slideX }],
              },
            ]}
          >
            <View
              style={[
                styles.topBarIndicator,
                {
                  top: -outerPadTop,
                  backgroundColor: theme.accent,
                },
              ]}
            />
            <View
              style={[
                styles.slidingPill,
                {
                  top: pillTop,
                  width: pillWidth,
                  height: pillHeight,
                  borderRadius: pillHeight / 2,
                  backgroundColor: theme.accentSoft,
                  borderColor: `${theme.accent}33`,
                },
              ]}
            />
          </Animated.View>
        )}

        {TABS.map((tab) => {
          const active = activeTab === tab.id;
          const color = active ? theme.accent : theme.muted;

          return (
            <TouchableOpacity
              key={tab.id}
              activeOpacity={0.7}
              onPress={() => onSelectTab(tab.id)}
              hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
              style={[
                styles.tabBtn,
                { paddingTop: pillTop },
                compactVertical && { minHeight: 44, gap: 2 },
              ]}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              accessibilityLabel={tab.label}
            >
              <Animated.View
                style={[
                  styles.iconPill,
                  {
                    width: pillWidth,
                    height: pillHeight,
                    borderRadius: pillHeight / 2,
                    backgroundColor:
                      slotWidth === 0 && active ? theme.accentSoft : "transparent",
                    transform: [{ scale: active ? activeBounce : 1 }],
                  },
                ]}
              >
                {renderTabIcon(tab.id, color, iconSize)}
              </Animated.View>
              {!compactVertical && (
                <Text
                  style={{
                    fontSize: isNarrow ? 10.5 : 11.5,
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
    position: "relative",
  },
  slidingSlot: {
    position: "absolute",
    left: 0,
    top: 0,
    bottom: 0,
    alignItems: "center",
  },
  topBarIndicator: {
    position: "absolute",
    width: 28,
    height: 3,
    borderBottomLeftRadius: 3,
    borderBottomRightRadius: 3,
  },
  slidingPill: {
    position: "absolute",
    borderWidth: 1,
  },
  tabBtn: {
    flex: 1,
    minWidth: 0,
    minHeight: 56,
    alignItems: "center",
    justifyContent: "flex-start",
    gap: 4,
  },
  iconPill: {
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
    position: "relative",
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 14,
    minHeight: 48,
    borderRadius: 12,
  },
  railActiveBar: {
    position: "absolute",
    left: 0,
    width: 3,
    height: 22,
    borderTopRightRadius: 3,
    borderBottomRightRadius: 3,
  },
});
