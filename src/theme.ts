import { fonts } from "./typography";

export type ThemeMode = "system" | "light" | "dark";

export const serifFont = fonts.display;
export const sansFont = fonts.sans;
export const sansMediumFont = fonts.sansMedium;
export const monoFont = fonts.mono;

export const lightTheme = {
  bg: "#F6F4EF",
  surface: "#FFFFFF",
  surfaceAlt: "#ECE8DF",
  botBubble: "#FFFFFF",
  userBubble: "#1B5E58",
  userText: "#FFFFFF",
  text: "#181715",
  muted: "#726D65",
  accent: "#1B5E58",
  accentSoft: "#E5EFEA",
  warm: "#B85C38",
  border: "#E5E0D5",
  success: "#237A57",
  successSoft: "#E3F2EB",
  crisisBg: "#FDF3F2",
  crisisBorder: "#E5B8B4",
  danger: "#B9382C",
};

export const darkTheme: typeof lightTheme = {
  bg: "#111210",
  surface: "#1A1B18",
  surfaceAlt: "#232520",
  botBubble: "#1A1B18",
  userBubble: "#1F645D",
  userText: "#F5F3EE",
  text: "#F2EFE9",
  muted: "#918D84",
  accent: "#5BB5AC",
  accentSoft: "#1A2E2B",
  warm: "#D97A54",
  border: "#2A2B26",
  success: "#4CAE82",
  successSoft: "#162921",
  crisisBg: "#241717",
  crisisBorder: "#6E3532",
  danger: "#E06C60",
};

export type AppTheme = typeof lightTheme;
