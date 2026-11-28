import React from "react";
import { View } from "react-native";

type IconProps = {
  color: string;
  size?: number;
};

export function HomeIcon({ color, size = 20 }: IconProps) {
  const s = size;
  return (
    <View style={{ width: s, height: s, alignItems: "center", justifyContent: "center" }}>
      {/* Roof */}
      <View
        style={{
          width: s * 0.56,
          height: s * 0.56,
          borderTopWidth: 1.75,
          borderLeftWidth: 1.75,
          borderColor: color,
          transform: [{ rotate: "45deg" }, { translateY: s * 0.14 }],
        }}
      />
      {/* Base */}
      <View
        style={{
          width: s * 0.64,
          height: s * 0.36,
          borderLeftWidth: 1.75,
          borderRightWidth: 1.75,
          borderBottomWidth: 1.75,
          borderBottomLeftRadius: 2,
          borderBottomRightRadius: 2,
          borderColor: color,
          marginTop: -s * 0.16,
        }}
      />
    </View>
  );
}

export function ChatIcon({ color, size = 20 }: IconProps) {
  const s = size;
  return (
    <View style={{ width: s, height: s, alignItems: "center", justifyContent: "center" }}>
      <View
        style={{
          width: s * 0.78,
          height: s * 0.66,
          borderWidth: 1.75,
          borderColor: color,
          borderRadius: 6,
          borderBottomLeftRadius: 2,
          justifyContent: "center",
          alignItems: "center",
          flexDirection: "row",
          gap: 2.5,
        }}
      >
        <View style={{ width: 2.5, height: 2.5, borderRadius: 2, backgroundColor: color }} />
        <View style={{ width: 2.5, height: 2.5, borderRadius: 2, backgroundColor: color }} />
      </View>
    </View>
  );
}

export function HistoryIcon({ color, size = 20 }: IconProps) {
  const s = size;
  return (
    <View style={{ width: s, height: s, alignItems: "center", justifyContent: "center" }}>
      <View
        style={{
          width: s * 0.76,
          height: s * 0.76,
          borderRadius: s * 0.38,
          borderWidth: 1.75,
          borderColor: color,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <View
          style={{
            width: 1.75,
            height: s * 0.22,
            backgroundColor: color,
            transform: [{ translateY: -s * 0.06 }],
          }}
        />
        <View
          style={{
            width: s * 0.18,
            height: 1.75,
            backgroundColor: color,
            transform: [{ translateX: s * 0.08 }, { translateY: -s * 0.06 }],
          }}
        />
      </View>
    </View>
  );
}

export function WellnessIcon({ color, size = 20 }: IconProps) {
  const s = size;
  return (
    <View style={{ width: s, height: s, alignItems: "center", justifyContent: "center" }}>
      <View
        style={{
          width: s * 0.78,
          height: s * 0.78,
          borderRadius: s * 0.39,
          borderWidth: 1.75,
          borderColor: color,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <View
          style={{
            width: s * 0.34,
            height: s * 0.34,
            borderRadius: s * 0.17,
            borderWidth: 1.75,
            borderColor: color,
          }}
        />
      </View>
    </View>
  );
}

export function SettingsIcon({ color, size = 20 }: IconProps) {
  const s = size;
  return (
    <View
      style={{
        width: s,
        height: s,
        justifyContent: "center",
        gap: 4.5,
        paddingHorizontal: 2,
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center" }}>
        <View style={{ flex: 1, height: 1.75, backgroundColor: color }} />
        <View
          style={{
            width: 5,
            height: 5,
            borderRadius: 2.5,
            borderWidth: 1.5,
            borderColor: color,
            marginHorizontal: 1,
          }}
        />
        <View style={{ width: 3, height: 1.75, backgroundColor: color }} />
      </View>
      <View style={{ flexDirection: "row", alignItems: "center" }}>
        <View style={{ width: 3, height: 1.75, backgroundColor: color }} />
        <View
          style={{
            width: 5,
            height: 5,
            borderRadius: 2.5,
            borderWidth: 1.5,
            borderColor: color,
            marginHorizontal: 1,
          }}
        />
        <View style={{ flex: 1, height: 1.75, backgroundColor: color }} />
      </View>
    </View>
  );
}

export function SearchIcon({ color, size = 16 }: IconProps) {
  const s = size;
  return (
    <View style={{ width: s, height: s, justifyContent: "center", alignItems: "center" }}>
      <View
        style={{
          width: s * 0.65,
          height: s * 0.65,
          borderRadius: s * 0.325,
          borderWidth: 1.6,
          borderColor: color,
          transform: [{ translateX: -1 }, { translateY: -1 }],
        }}
      />
      <View
        style={{
          width: 1.6,
          height: s * 0.32,
          backgroundColor: color,
          transform: [
            { rotate: "-45deg" },
            { translateX: s * 0.26 },
            { translateY: -s * 0.04 },
          ],
        }}
      />
    </View>
  );
}

export function JournalIcon({ color, size = 20 }: IconProps) {
  const s = size;
  return (
    <View style={{ width: s, height: s, alignItems: "center", justifyContent: "center" }}>
      <View
        style={{
          width: s * 0.66,
          height: s * 0.8,
          borderWidth: 1.75,
          borderColor: color,
          borderRadius: 3,
          justifyContent: "center",
          paddingLeft: s * 0.16,
          gap: 3,
        }}
      >
        <View style={{ width: s * 0.28, height: 1.5, backgroundColor: color }} />
        <View style={{ width: s * 0.2, height: 1.5, backgroundColor: color }} />
      </View>
      <View
        style={{
          position: "absolute",
          left: s * 0.17 + 3,
          top: s * 0.1,
          width: 1.5,
          height: s * 0.8,
          backgroundColor: color,
        }}
      />
    </View>
  );
}
