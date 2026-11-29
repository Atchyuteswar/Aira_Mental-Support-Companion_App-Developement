import React, { useEffect, useRef } from "react";
import { Animated, Easing, StatusBar, StyleSheet, Text, View } from "react-native";
import { AppTheme, serifFont } from "../theme";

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

  // Emblem layers
  const orbScale = useRef(new Animated.Value(0.65)).current;
  const orbOpacity = useRef(new Animated.Value(0)).current;
  const haloScale = useRef(new Animated.Value(0.8)).current;
  const rippleScale = useRef(new Animated.Value(0.75)).current;
  const rippleOpacity = useRef(new Animated.Value(0.55)).current;

  // Typography & divider
  const titleOpacity = useRef(new Animated.Value(0)).current;
  const titleY = useRef(new Animated.Value(14)).current;
  const dividerScaleX = useRef(new Animated.Value(0.05)).current;
  const subOpacity = useRef(new Animated.Value(0)).current;
  const footerOpacity = useRef(new Animated.Value(0)).current;
  const shimmerX = useRef(new Animated.Value(-70)).current;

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
        duration: 380,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(containerScale, {
        toValue: 1.03,
        duration: 380,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start(() => {
      if (mountedRef.current) {
        onFinishRef.current();
      }
    });
  };

  useEffect(() => {
    mountedRef.current = true;

    // 1. Staggered reveal
    const introAnim = Animated.sequence([
      Animated.parallel([
        Animated.timing(orbOpacity, {
          toValue: 1,
          duration: 380,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.spring(orbScale, {
          toValue: 1,
          damping: 14,
          stiffness: 170,
          mass: 0.85,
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
        Animated.timing(dividerScaleX, {
          toValue: 1,
          duration: 460,
          delay: 90,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(subOpacity, {
          toValue: 1,
          duration: 420,
          delay: 140,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(footerOpacity, {
          toValue: 1,
          duration: 420,
          delay: 220,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]),
    ]);
    introAnim.start();

    // 2. Gentle calm breath on the inner halo
    const breatheLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(haloScale, {
          toValue: 1.15,
          duration: 1400,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(haloScale, {
          toValue: 0.94,
          duration: 1400,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ]),
    );
    breatheLoop.start();

    // 3. Soft expanding water-ripple ring
    const rippleLoop = Animated.loop(
      Animated.parallel([
        Animated.timing(rippleScale, {
          toValue: 1.48,
          duration: 2100,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(rippleOpacity, {
          toValue: 0,
          duration: 2100,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
      ]),
    );
    rippleLoop.start();

    // 4. Minimalist calm pill shimmer at the bottom
    const shimmerLoop = Animated.loop(
      Animated.timing(shimmerX, {
        toValue: 110,
        duration: 1350,
        easing: Easing.inOut(Easing.quad),
        useNativeDriver: true,
      }),
    );
    shimmerLoop.start();

    const minTimer = setTimeout(() => {
      minTimeElapsedRef.current = true;
      if (readyRef.current) {
        dismissNow();
      }
    }, 1450);

    // Safety cap: never hang the splash screen if boot takes too long
    const hardCapTimer = setTimeout(() => {
      dismissNow();
    }, 4000);

    return () => {
      mountedRef.current = false;
      clearTimeout(minTimer);
      clearTimeout(hardCapTimer);
      introAnim.stop();
      breatheLoop.stop();
      rippleLoop.stop();
      shimmerLoop.stop();
    };
  }, []);

  useEffect(() => {
    if (ready && minTimeElapsedRef.current) {
      dismissNow();
    }
  }, [ready]);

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

      {/* Soft ambient background depth */}
      <View
        style={[
          styles.ambientGlowOuter,
          { backgroundColor: theme.accentSoft, opacity: isDark ? 0.32 : 0.65 },
        ]}
      />

      {/* Top quiet pill */}
      <Animated.View style={[styles.topBadgeWrap, { opacity: subOpacity }]}>
        <View
          style={[
            styles.topPill,
            {
              backgroundColor: theme.surface,
              borderColor: theme.border,
            },
          ]}
        >
          <View style={[styles.topDot, { backgroundColor: theme.success }]} />
          <Text style={[styles.topPillText, { color: theme.muted }]}>
            PRIVATE & ENCRYPTED
          </Text>
        </View>
      </Animated.View>

      {/* Center Emblem + Editorial Title */}
      <View style={styles.centerBlock}>
        <Animated.View
          style={[
            styles.emblemStage,
            { opacity: orbOpacity, transform: [{ scale: orbScale }] },
          ]}
        >
          {/* Expanding breath ripple */}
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
          {/* Breathing mineral-teal halo */}
          <Animated.View
            style={[
              styles.haloRing,
              {
                backgroundColor: theme.accentSoft,
                borderColor: `${theme.accent}40`,
                transform: [{ scale: haloScale }],
              },
            ]}
          />
          {/* Core orb */}
          <View style={[styles.coreOrb, { backgroundColor: theme.accent }]}>
            <View
              style={[
                styles.coreHighlight,
                { backgroundColor: isDark ? "#D7F3EF" : "#FFFFFF" },
              ]}
            />
          </View>
        </Animated.View>

        <View style={styles.textBlock}>
          <Animated.Text
            style={[
              styles.brand,
              {
                color: theme.text,
                fontFamily: serifFont,
                opacity: titleOpacity,
                transform: [{ translateY: titleY }],
              },
            ]}
          >
            Aira
          </Animated.Text>

          <Animated.View
            style={[
              styles.divider,
              {
                backgroundColor: theme.accent,
                transform: [{ scaleX: dividerScaleX }],
              },
            ]}
          />

          <Animated.Text
            style={[
              styles.subtitle,
              { color: theme.muted, opacity: subOpacity },
            ]}
          >
            MENTAL SUPPORT COMPANION
          </Animated.Text>
        </View>
      </View>

      {/* Footer calm indicator */}
      <Animated.View style={[styles.footer, { opacity: footerOpacity }]}>
        <Text style={[styles.tagline, { color: theme.muted }]}>
          A calm space to breathe, reflect, and feel heard.
        </Text>
        <View style={[styles.track, { backgroundColor: theme.border }]}>
          <Animated.View
            style={[
              styles.shimmerBar,
              {
                backgroundColor: theme.accent,
                transform: [{ translateX: shimmerX }],
              },
            ]}
          />
        </View>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 999,
    elevation: 20,
    justifyContent: "space-between",
    alignItems: "center",
    paddingTop: 64,
    paddingBottom: 48,
    paddingHorizontal: 28,
  },
  ambientGlowOuter: {
    position: "absolute",
    top: "22%",
    width: 320,
    height: 320,
    borderRadius: 160,
  },
  topBadgeWrap: {
    alignItems: "center",
  },
  topPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  topDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  topPillText: {
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1.4,
  },
  centerBlock: {
    alignItems: "center",
    justifyContent: "center",
    gap: 24,
  },
  emblemStage: {
    width: 136,
    height: 136,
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
    width: 98,
    height: 98,
    borderRadius: 49,
    borderWidth: 1,
  },
  coreOrb: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  coreHighlight: {
    width: 12,
    height: 12,
    borderRadius: 6,
    opacity: 0.9,
  },
  textBlock: {
    alignItems: "center",
    gap: 10,
  },
  brand: {
    fontSize: 44,
    fontWeight: "700",
    letterSpacing: -1,
  },
  divider: {
    width: 36,
    height: 2,
    borderRadius: 2,
  },
  subtitle: {
    fontSize: 11.5,
    fontWeight: "700",
    letterSpacing: 2.6,
  },
  footer: {
    width: "100%",
    maxWidth: 280,
    alignItems: "center",
    gap: 14,
  },
  tagline: {
    fontSize: 13,
    textAlign: "center",
    lineHeight: 19,
  },
  track: {
    width: 110,
    height: 3,
    borderRadius: 99,
    overflow: "hidden",
  },
  shimmerBar: {
    width: 56,
    height: "100%",
    borderRadius: 99,
  },
});
