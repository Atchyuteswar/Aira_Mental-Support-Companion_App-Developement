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
  const translateY = useRef(new Animated.Value(active ? 0 : 10)).current;
  const scale = useRef(new Animated.Value(active ? 1 : 0.988)).current;

  useEffect(() => {
    if (!active) return;
    opacity.setValue(0.25);
    translateY.setValue(10);
    scale.setValue(0.988);
    Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: 210,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(translateY, {
        toValue: 0,
        duration: 220,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(scale, {
        toValue: 1,
        duration: 220,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  }, [active, opacity, scale, translateY]);

  if (!mounted) return null;

  return (
    <Animated.View
      style={[
        styles.container,
        !active && styles.hidden,
        active && { opacity, transform: [{ translateY }, { scale }] },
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
