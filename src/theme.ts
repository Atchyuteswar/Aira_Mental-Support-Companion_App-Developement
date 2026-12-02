import { fonts } from "./typography";

export type ThemeMode = "system" | "light" | "dark";

export const serifFont = fonts.display;
export const sansFont = fonts.sans;
export const sansMediumFont = fonts.sansMedium;
export const monoFont = fonts.mono;

export const lightTheme = {
  bg: "#F7F4EE",
  surface: "#FFFFFF",
  surfaceAlt: "#EFECE4",
  botBubble: "#FFFFFF",
  userBubble: "#1A5F57",
  userText: "#FFFFFF",
  text: "#171917",
  muted: "#656A64",
  accent: "#1A5F57",
  accentSoft: "#E3EFEA",
  warm: "#B85D3B",
  warmSoft: "#F6E7DF",
  border: "#E4DEC9",
  success: "#237A57",
  successSoft: "#E3F2EB",
  crisisBg: "#FDF2F0",
  crisisBorder: "#E5B4AE",
  danger: "#B9382C",
};

export const darkTheme: typeof lightTheme = {
  bg: "#0E110F",
  surface: "#161A17",
  surfaceAlt: "#1F2420",
  botBubble: "#161A17",
  userBubble: "#1E665E",
  userText: "#F6F3EC",
  text: "#F3F0E8",
  muted: "#949A92",
  accent: "#62C2B7",
  accentSoft: "#162C29",
  warm: "#E08660",
  warmSoft: "#2A1F1A",
  border: "#262C27",
  success: "#4FB387",
  successSoft: "#142920",
  crisisBg: "#241616",
  crisisBorder: "#6E3532",
  danger: "#E27064",
};

export type AppTheme = typeof lightTheme;
