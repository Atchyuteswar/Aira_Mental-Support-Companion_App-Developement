import * as FileSystem from "expo-file-system/legacy";

export type SupportStyle = "warm" | "direct" | "coach";

export type UserProfile = {
  preferredName: string;
  pronouns: string;
  focusAreas: string[];
  supportStyle: SupportStyle;
  triggersToAvoid: string;
  copingPreferences: string;
  aboutMe: string;
  onboardingCompleted: boolean;
  onboardingSkipped?: boolean;
  updatedAt: string;
};

function profilePathFor(userId: string): string {
  const safe = userId.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 64) || "default";
  return `${FileSystem.documentDirectory}user_profile_${safe}.json`;
}

export function createDefaultProfile(displayName = ""): UserProfile {
  return {
    preferredName: displayName,
    pronouns: "",
    focusAreas: [],
    supportStyle: "warm",
    triggersToAvoid: "",
    copingPreferences: "",
    aboutMe: "",
    onboardingCompleted: false,
    onboardingSkipped: false,
    updatedAt: new Date().toISOString(),
  };
}

export function hasProfileDetails(profile: UserProfile | null): boolean {
  if (!profile) return false;
  return Boolean(
    profile.preferredName.trim() ||
      profile.pronouns.trim() ||
      profile.focusAreas.length > 0 ||
      profile.aboutMe.trim() ||
      profile.copingPreferences.trim() ||
      profile.triggersToAvoid.trim(),
  );
}

export function needsProfileSetupPrompt(profile: UserProfile | null): boolean {
  if (!profile) return true;
  if (!profile.onboardingCompleted) return true;
  if (profile.onboardingSkipped) return true;
  return !hasProfileDetails(profile);
}

export async function loadUserProfile(userId: string): Promise<UserProfile | null> {
  try {
    const path = profilePathFor(userId);
    const info = await FileSystem.getInfoAsync(path);
    if (!info.exists) return null;
    const raw = await FileSystem.readAsStringAsync(path);
    const p = JSON.parse(raw);
    if (!p || typeof p !== "object") return null;
    return {
      preferredName: typeof p.preferredName === "string" ? p.preferredName : "",
      pronouns: typeof p.pronouns === "string" ? p.pronouns : "",
      focusAreas: Array.isArray(p.focusAreas)
        ? p.focusAreas.map(String).filter(Boolean)
        : [],
      supportStyle:
        p.supportStyle === "direct" || p.supportStyle === "coach"
          ? p.supportStyle
          : "warm",
      triggersToAvoid:
        typeof p.triggersToAvoid === "string" ? p.triggersToAvoid : "",
      copingPreferences:
        typeof p.copingPreferences === "string" ? p.copingPreferences : "",
      aboutMe: typeof p.aboutMe === "string" ? p.aboutMe : "",
      onboardingCompleted: Boolean(p.onboardingCompleted),
      onboardingSkipped: Boolean(p.onboardingSkipped),
      updatedAt:
        typeof p.updatedAt === "string" ? p.updatedAt : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export async function saveUserProfile(
  userId: string,
  profile: UserProfile,
): Promise<void> {
  await FileSystem.writeAsStringAsync(
    profilePathFor(userId),
    JSON.stringify(profile),
  );
}

export function buildProfilePromptContext(profile: UserProfile | null): string {
  if (!profile) return "";
  const lines: string[] = [];
  if (profile.preferredName.trim()) {
    const pronounNote = profile.pronouns.trim()
      ? ` (${profile.pronouns.trim()})`
      : "";
    lines.push(`- Address them as: ${profile.preferredName.trim()}${pronounNote}`);
  } else if (profile.pronouns.trim()) {
    lines.push(`- User pronouns: ${profile.pronouns.trim()}`);
  }
  if (profile.aboutMe.trim()) {
    lines.push(`- Background: ${profile.aboutMe.trim()}`);
  }
  if (profile.focusAreas.length > 0) {
    lines.push(`- Focus areas: ${profile.focusAreas.join(", ")}`);
  }
  if (profile.copingPreferences.trim()) {
    lines.push(`- What helps them calm down: ${profile.copingPreferences.trim()}`);
  }
  if (profile.triggersToAvoid.trim()) {
    lines.push(
      `- Topics or approaches to avoid / handle gently: ${profile.triggersToAvoid.trim()}`,
    );
  }
  if (lines.length === 0) return "";
  return `\n\nUser profile & setup context (adapt how you talk to them accordingly):\n${lines.join("\n")}`;
}
