import React, { ReactNode, useEffect, useRef } from "react";
import { Animated, Easing, StyleSheet } from "react-native";

export function ScreenView({
  active,
  mounted,
  children,
}: {
  active: boolean;
  mounted: boolean;
  children: ReactNode;
}) {
  const opacity = useRef(new Animated.Value(active ? 1 : 0)).current;
  const translateY = useRef(new Animated.Value(active ? 0 : 6)).current;

  useEffect(() => {
    if (!active) return;
    opacity.setValue(0.35);
    translateY.setValue(6);
    Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: 160,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(translateY, {
        toValue: 0,
        duration: 160,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  }, [active]);

  if (!mounted) return null;

  return (
    <Animated.View
      style={[
        styles.container,
        !active && styles.hidden,
        active && { opacity, transform: [{ translateY }] },
      ]}
      pointerEvents={active ? "auto" : "none"}
    >
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  hidden: { display: "none" },
});
