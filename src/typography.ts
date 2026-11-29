import { useMemo } from "react";
import { PixelRatio, Platform, TextStyle, useWindowDimensions } from "react-native";

/**
 * Dual-font editorial pairing (zero native rebuild required):
 * - Display / Editorial Serif: Georgia (iOS) / Noto Serif ("serif" on Android)
 * - UI / Body Geometric Sans: SF Pro (iOS) / Roboto family ("sans-serif" & "sans-serif-medium" on Android)
 * - Technical / Tabular Mono: Menlo (iOS) / monospace (Android)
 */
export const fonts = {
  display: Platform.select({
    ios: "Georgia",
    android: "serif",
    default: "Georgia, serif",
  }),
  sans: Platform.select({
    ios: "System",
    android: "sans-serif",
    default: "-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
  }),
  sansMedium: Platform.select({
    ios: "System",
    android: "sans-serif-medium",
    default: "-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
  }),
  mono: Platform.select({
    ios: "Menlo",
    android: "monospace",
    default: "monospace",
  }),
} as const;

export function scaleFont(baseSize: number, width: number): number {
  const ratio = width / 390;
  const widthFactor = Math.min(1.14, Math.max(0.85, ratio));
  // Gently dampen extreme OS font scales so UI cards never clip horizontally
  const fontScale = PixelRatio.getFontScale();
  const osCompensation = fontScale > 1.15 ? 1.15 / fontScale : 1;
  return Math.round(baseSize * widthFactor * osCompensation * 2) / 2;
}

export type AppTypography = {
  scale: (size: number) => number;
  pageTitle: TextStyle;
  subPageTitle: TextStyle;
  heroTitle: TextStyle;
  cardTitle: TextStyle;
  rowTitle: TextStyle;
  body: TextStyle;
  bodySmall: TextStyle;
  caption: TextStyle;
  sectionLabel: TextStyle;
  button: TextStyle;
  pill: TextStyle;
  quote: TextStyle;
  mono: TextStyle;
};

export function useTypography(): AppTypography {
  const { width } = useWindowDimensions();

  return useMemo(() => {
    const s = (size: number) => scaleFont(size, width);

    return {
      scale: s,
      pageTitle: {
        fontFamily: fonts.display,
        fontSize: s(30),
        lineHeight: Math.round(s(30) * 1.2),
        fontWeight: "700",
        letterSpacing: -0.5,
      },
      subPageTitle: {
        fontFamily: fonts.display,
        fontSize: s(25),
        lineHeight: Math.round(s(25) * 1.22),
        fontWeight: "700",
        letterSpacing: -0.4,
      },
      heroTitle: {
        fontFamily: fonts.display,
        fontSize: s(22),
        lineHeight: Math.round(s(22) * 1.28),
        fontWeight: "600",
        letterSpacing: -0.3,
      },
      cardTitle: {
        fontFamily: fonts.display,
        fontSize: s(17),
        lineHeight: Math.round(s(17) * 1.3),
        fontWeight: "700",
        letterSpacing: -0.2,
      },
      rowTitle: {
        fontFamily: fonts.sansMedium,
        fontSize: s(15),
        lineHeight: Math.round(s(15) * 1.32),
        fontWeight: "600",
        letterSpacing: -0.15,
      },
      body: {
        fontFamily: fonts.sans,
        fontSize: s(14.5),
        lineHeight: Math.round(s(14.5) * 1.48),
        letterSpacing: -0.05,
      },
      bodySmall: {
        fontFamily: fonts.sans,
        fontSize: s(13),
        lineHeight: Math.round(s(13) * 1.42),
      },
      caption: {
        fontFamily: fonts.sans,
        fontSize: s(12),
        lineHeight: Math.round(s(12) * 1.38),
      },
      sectionLabel: {
        fontFamily: fonts.sansMedium,
        fontSize: s(11),
        lineHeight: Math.round(s(11) * 1.3),
        fontWeight: "700",
        letterSpacing: 1.1,
        textTransform: "uppercase",
      },
      button: {
        fontFamily: fonts.sansMedium,
        fontSize: s(14),
        fontWeight: "700",
        letterSpacing: 0.1,
      },
      pill: {
        fontFamily: fonts.sansMedium,
        fontSize: s(12.5),
        fontWeight: "700",
        letterSpacing: 0.1,
      },
      quote: {
        fontFamily: fonts.display,
        fontSize: s(16),
        lineHeight: Math.round(s(16) * 1.45),
        fontStyle: "italic",
      },
      mono: {
        fontFamily: fonts.mono,
        fontSize: s(12),
        fontVariant: ["tabular-nums"],
      },
    };
  }, [width]);
}
