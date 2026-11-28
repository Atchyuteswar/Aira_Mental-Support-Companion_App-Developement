import { useWindowDimensions } from "react-native";

export type ResponsiveLayout = {
  width: number;
  height: number;
  isCompact: boolean;
  isTablet: boolean;
  isDesktop: boolean;
  isLandscape: boolean;
  compactVertical: boolean;
  useSideRail: boolean;
  horizontalPad: number;
  maxContentWidth: number | `${number}%`;
  maxBubbleWidth: `${number}%`;
};

export function useResponsive(): ResponsiveLayout {
  const { width, height } = useWindowDimensions();
  const isCompact = width < 360;
  const isTablet = width >= 600;
  const isDesktop = width >= 960;
  const isLandscape = width > height;
  const compactVertical = isLandscape && height < 500;
  const useSideRail = width >= 768;

  const horizontalPad = isDesktop ? 32 : isTablet ? 24 : isCompact ? 12 : 16;
  const maxContentWidth: number | `${number}%` = isDesktop
    ? 880
    : isTablet
      ? 720
      : "100%";
  const maxBubbleWidth: `${number}%` = isDesktop
    ? "64%"
    : isTablet
      ? "72%"
      : "86%";

  return {
    width,
    height,
    isCompact,
    isTablet,
    isDesktop,
    isLandscape,
    compactVertical,
    useSideRail,
    horizontalPad,
    maxContentWidth,
    maxBubbleWidth,
  };
}
