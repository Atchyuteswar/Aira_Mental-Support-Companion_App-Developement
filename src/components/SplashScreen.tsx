import React, { useEffect, useRef } from "react";
import { Animated, Easing, StatusBar, StyleSheet, Text, View } from "react-native";
import { AppTheme, serifFont } from "../theme";
import { fonts } from "../typography";

export function SplashScreen({
  theme,
  isDark,
  ready,
  onFinish,
}: {
  theme: AppTheme;
  isDark: boolean;
  ready: boolean;
  onFinish: () => void;
}) {
  const containerOpacity = useRef(new Animated.Value(1)).current;
  const containerScale = useRef(new Animated.Value(1)).current;

  // Sanctuary emblem animations
  const emblemOpacity = useRef(new Animated.Value(0)).current;
  const emblemScale = useRef(new Animated.Value(0.84)).current;
  const haloScale = useRef(new Animated.Value(0.94)).current;
  const orbitRotate = useRef(new Animated.Value(0)).current;
  const rippleScale = useRef(new Animated.Value(0.82)).current;
  const rippleOpacity = useRef(new Animated.Value(0.45)).current;

  // Typography & hairline progress
  const titleOpacity = useRef(new Animated.Value(0)).current;
  const titleY = useRef(new Animated.Value(10)).current;
  const subOpacity = useRef(new Animated.Value(0)).current;
  const barTranslate = useRef(new Animated.Value(-80)).current;

  const minTimeElapsedRef = useRef(false);
  const readyRef = useRef(ready);
  const dismissedRef = useRef(false);
  const mountedRef = useRef(true);
  const onFinishRef = useRef(onFinish);

  readyRef.current = ready;
  onFinishRef.current = onFinish;

  const dismissNow = () => {
    if (dismissedRef.current || !mountedRef.current) return;
    dismissedRef.current = true;
    Animated.parallel([
      Animated.timing(containerOpacity, {
        toValue: 0,
        duration: 360,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(containerScale, {
        toValue: 1.025,
        duration: 360,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start(() => {
      if (mountedRef.current) onFinishRef.current();
    });
  };

  useEffect(() => {
    mountedRef.current = true;

    const intro = Animated.sequence([
      Animated.parallel([
        Animated.timing(emblemOpacity, {
          toValue: 1,
          duration: 420,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.spring(emblemScale, {
          toValue: 1,
          damping: 16,
          stiffness: 150,
          mass: 0.9,
          useNativeDriver: true,
        }),
      ]),
      Animated.parallel([
        Animated.timing(titleOpacity, {
          toValue: 1,
          duration: 420,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(titleY, {
          toValue: 0,
          duration: 420,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(subOpacity, {
          toValue: 1,
          duration: 460,
          delay: 120,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]),
    ]);
    intro.start();

    const breathe = Animated.loop(
      Animated.sequence([
        Animated.timing(haloScale, {
          toValue: 1.12,
          duration: 1800,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(haloScale, {
          toValue: 0.94,
          duration: 1800,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ]),
    );
    breathe.start();

    const orbit = Animated.loop(
      Animated.timing(orbitRotate, {
        toValue: 1,
        duration: 9000,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    );
    orbit.start();

    const ripple = Animated.loop(
      Animated.parallel([
        Animated.timing(rippleScale, {
          toValue: 1.48,
          duration: 2400,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(rippleOpacity, {
          toValue: 0,
          duration: 2400,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
      ]),
    );
    ripple.start();

    const barLoop = Animated.loop(
      Animated.timing(barTranslate, {
        toValue: 120,
        duration: 1400,
        easing: Easing.inOut(Easing.quad),
        useNativeDriver: true,
      }),
    );
    barLoop.start();

    const minTimer = setTimeout(() => {
      minTimeElapsedRef.current = true;
      if (readyRef.current) dismissNow();
    }, 1450);

    const hardCapTimer = setTimeout(() => {
      dismissNow();
    }, 4000);

    return () => {
      mountedRef.current = false;
      clearTimeout(minTimer);
      clearTimeout(hardCapTimer);
      intro.stop();
      breathe.stop();
      orbit.stop();
      ripple.stop();
      barLoop.stop();
    };
  }, []);

  useEffect(() => {
    if (ready && minTimeElapsedRef.current) {
      dismissNow();
    }
  }, [ready]);

  const spin = orbitRotate.interpolate({
    inputRange: [0, 1],
    outputRange: ["0deg", "360deg"],
  });

  return (
    <Animated.View
      style={[
        styles.overlay,
        {
          backgroundColor: theme.bg,
          opacity: containerOpacity,
          transform: [{ scale: containerScale }],
        },
      ]}
    >
      <StatusBar barStyle={isDark ? "light-content" : "dark-content"} />

      {/* Atmospheric botanical depth wash */}
      <View
        style={[
          styles.ambientWash,
          { backgroundColor: theme.accentSoft, opacity: isDark ? 0.28 : 0.6 },
        ]}
      />
      <View
        style={[
          styles.ambientWarm,
          { backgroundColor: theme.warmSoft, opacity: isDark ? 0.22 : 0.5 },
        ]}
      />

      {/* Center Sanctuary Emblem + Wordmark */}
      <View style={styles.center}>
        <Animated.View
          style={[
            styles.emblemStage,
            { opacity: emblemOpacity, transform: [{ scale: emblemScale }] },
          ]}
        >
          <Animated.View
            style={[
              styles.rippleRing,
              {
                borderColor: theme.accent,
                opacity: rippleOpacity,
                transform: [{ scale: rippleScale }],
              },
            ]}
          />
          <Animated.View
            style={[
              styles.haloRing,
              {
                backgroundColor: theme.accentSoft,
                borderColor: `${theme.accent}38`,
                transform: [{ scale: haloScale }],
              },
            ]}
          />
          {/* Slow meridian orbit */}
          <Animated.View
            style={[
              styles.orbitRing,
              {
                borderColor: `${theme.accent}30`,
                transform: [{ rotate: spin }],
              },
            ]}
          >
            <View style={[styles.orbitDot, { backgroundColor: theme.warm }]} />
          </Animated.View>

          {/* Botanical core orb */}
          <View style={[styles.coreOrb, { backgroundColor: theme.accent }]}>
            <View
              style={[
                styles.coreInnerRing,
                { borderColor: isDark ? "rgba(255,255,255,0.28)" : "rgba(255,255,255,0.45)" },
              ]}
            />
            <View
              style={[
                styles.corePearl,
                { backgroundColor: isDark ? "#D7F3EF" : "#FFFFFF" },
              ]}
            />
          </View>
        </Animated.View>

        <Animated.View
          style={[
            styles.titleBlock,
            { opacity: titleOpacity, transform: [{ translateY: titleY }] },
          ]}
        >
          <Text style={[styles.wordmark, { color: theme.text }]}>Aira</Text>
          <Animated.Text
            style={[styles.tagline, { color: theme.muted, opacity: subOpacity }]}
          >
            Your quiet space to breathe
          </Animated.Text>
        </Animated.View>
      </View>

      {/* Quiet hairline footer loader */}
      <Animated.View style={[styles.footer, { opacity: subOpacity }]}>
        <View style={[styles.track, { backgroundColor: theme.border }]}>
          <Animated.View
            style={[
              styles.runner,
              {
                backgroundColor: theme.accent,
                transform: [{ translateX: barTranslate }],
              },
            ]}
          />
        </View>
        <Text style={[styles.footerText, { color: theme.muted }]}>
          Private · On-device first
        </Text>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFill,
    zIndex: 100,
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 64,
    overflow: "hidden",
  },
  ambientWash: {
    position: "absolute",
    top: -120,
    right: -90,
    width: 340,
    height: 340,
    borderRadius: 170,
  },
  ambientWarm: {
    position: "absolute",
    bottom: -140,
    left: -100,
    width: 300,
    height: 300,
    borderRadius: 150,
  },
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    gap: 28,
  },
  emblemStage: {
    width: 132,
    height: 132,
    alignItems: "center",
    justifyContent: "center",
  },
  rippleRing: {
    position: "absolute",
    width: 96,
    height: 96,
    borderRadius: 48,
    borderWidth: 1.5,
  },
  haloRing: {
    position: "absolute",
    width: 96,
    height: 96,
    borderRadius: 48,
    borderWidth: 1,
  },
  orbitRing: {
    position: "absolute",
    width: 118,
    height: 118,
    borderRadius: 59,
    borderWidth: 1,
    alignItems: "center",
  },
  orbitDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    marginTop: -3.5,
  },
  coreOrb: {
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: "center",
    justifyContent: "center",
  },
  coreInnerRing: {
    position: "absolute",
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
  },
  corePearl: {
    width: 14,
    height: 14,
    borderRadius: 7,
    opacity: 0.92,
  },
  titleBlock: {
    alignItems: "center",
    gap: 8,
  },
  wordmark: {
    fontFamily: serifFont,
    fontSize: 40,
    fontWeight: "700",
    letterSpacing: -0.8,
  },
  tagline: {
    fontFamily: fonts.sans,
    fontSize: 15,
    letterSpacing: 0.1,
  },
  footer: {
    alignItems: "center",
    gap: 12,
  },
  track: {
    width: 96,
    height: 2.5,
    borderRadius: 2,
    overflow: "hidden",
  },
  runner: {
    width: 44,
    height: 2.5,
    borderRadius: 2,
  },
  footerText: {
    fontFamily: fonts.sansMedium,
    fontSize: 12,
    letterSpacing: 0.3,
  },
});
