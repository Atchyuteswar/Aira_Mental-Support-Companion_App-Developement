import React from "react";
import { View } from "react-native";

type IconProps = {
  color: string;
  size?: number;
};

export function HomeIcon({ color, size = 22 }: IconProps) {
  const s = size;
  const roofSide = s * 0.52;
  const stroke = 2;
  return (
    <View style={{ width: s, height: s, alignItems: "center", justifyContent: "center" }}>
      {/* Symmetric pitched roof */}
      <View
        style={{
          position: "absolute",
          top: s * 0.18,
          width: roofSide,
          height: roofSide,
          borderTopWidth: stroke,
          borderLeftWidth: stroke,
          borderTopLeftRadius: 2,
          borderColor: color,
          transform: [{ rotate: "45deg" }],
        }}
      />
      {/* House walls aligned cleanly to roof eaves */}
      <View
        style={{
          position: "absolute",
          bottom: s * 0.12,
          width: s * 0.62,
          height: s * 0.44,
          borderLeftWidth: stroke,
          borderRightWidth: stroke,
          borderBottomWidth: stroke,
          borderBottomLeftRadius: 3,
          borderBottomRightRadius: 3,
          borderColor: color,
          alignItems: "center",
          justifyContent: "flex-end",
        }}
      >
        {/* Centered doorway */}
        <View
          style={{
            width: s * 0.2,
            height: s * 0.21,
            borderTopWidth: 1.75,
            borderLeftWidth: 1.75,
            borderRightWidth: 1.75,
            borderTopLeftRadius: 2,
            borderTopRightRadius: 2,
            borderColor: color,
            marginBottom: -1,
          }}
        />
      </View>
    </View>
  );
}

export function ChatIcon({ color, size = 22 }: IconProps) {
  const s = size;
  return (
    <View style={{ width: s, height: s, alignItems: "center", justifyContent: "center" }}>
      <View
        style={{
          width: s * 0.8,
          height: s * 0.68,
          borderWidth: 2,
          borderColor: color,
          borderRadius: 6,
          borderBottomLeftRadius: 2,
          justifyContent: "center",
          alignItems: "center",
          flexDirection: "row",
          gap: 3,
        }}
      >
        <View style={{ width: 3, height: 3, borderRadius: 2, backgroundColor: color }} />
        <View style={{ width: 3, height: 3, borderRadius: 2, backgroundColor: color }} />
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

export function WellnessIcon({ color, size = 22 }: IconProps) {
  const s = size;
  return (
    <View style={{ width: s, height: s, alignItems: "center", justifyContent: "center" }}>
      <View
        style={{
          width: s * 0.8,
          height: s * 0.8,
          borderRadius: s * 0.4,
          borderWidth: 2,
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
            borderWidth: 2,
            borderColor: color,
          }}
        />
      </View>
    </View>
  );
}

export function SettingsIcon({ color, size = 22 }: IconProps) {
  const s = size;
  return (
    <View
      style={{
        width: s,
        height: s,
        justifyContent: "center",
        gap: 5,
        paddingHorizontal: 2,
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center" }}>
        <View style={{ flex: 1, height: 2, backgroundColor: color }} />
        <View
          style={{
            width: 6,
            height: 6,
            borderRadius: 3,
            borderWidth: 1.8,
            borderColor: color,
            marginHorizontal: 1,
          }}
        />
        <View style={{ width: 3.5, height: 2, backgroundColor: color }} />
      </View>
      <View style={{ flexDirection: "row", alignItems: "center" }}>
        <View style={{ width: 3.5, height: 2, backgroundColor: color }} />
        <View
          style={{
            width: 6,
            height: 6,
            borderRadius: 3,
            borderWidth: 1.8,
            borderColor: color,
            marginHorizontal: 1,
          }}
        />
        <View style={{ flex: 1, height: 2, backgroundColor: color }} />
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

export function JournalIcon({ color, size = 22 }: IconProps) {
  const s = size;
  return (
    <View style={{ width: s, height: s, alignItems: "center", justifyContent: "center" }}>
      <View
        style={{
          width: s * 0.68,
          height: s * 0.82,
          borderWidth: 2,
          borderColor: color,
          borderRadius: 3.5,
          justifyContent: "center",
          paddingLeft: s * 0.17,
          gap: 3.5,
        }}
      >
        <View style={{ width: s * 0.3, height: 1.8, backgroundColor: color }} />
        <View style={{ width: s * 0.22, height: 1.8, backgroundColor: color }} />
      </View>
      <View
        style={{
          position: "absolute",
          left: s * 0.16 + 3.5,
          top: s * 0.09,
          width: 1.8,
          height: s * 0.82,
          backgroundColor: color,
        }}
      />
    </View>
  );
}
