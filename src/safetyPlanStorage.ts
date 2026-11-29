import * as FileSystem from "expo-file-system/legacy";

export type SafetyPlan = {
  warningSigns: string;
  copingSteps: string;
  trustedContacts: string;
  safePlaces: string;
  updatedAt: string;
};

export function createEmptySafetyPlan(): SafetyPlan {
  return {
    warningSigns: "",
    copingSteps: "",
    trustedContacts: "",
    safePlaces: "",
    updatedAt: new Date().toISOString(),
  };
}

export function hasSafetyPlanContent(plan: SafetyPlan | null): boolean {
  if (!plan) return false;
  return Boolean(
    plan.warningSigns.trim() ||
      plan.copingSteps.trim() ||
      plan.trustedContacts.trim() ||
      plan.safePlaces.trim(),
  );
}

function safetyPlanPathFor(userId: string): string {
  const safe = userId.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 64) || "default";
  return `${FileSystem.documentDirectory}safety_plan_${safe}.json`;
}

export async function loadSafetyPlan(userId: string): Promise<SafetyPlan | null> {
  try {
    const info = await FileSystem.getInfoAsync(safetyPlanPathFor(userId));
    if (!info.exists) return null;
    const raw = await FileSystem.readAsStringAsync(safetyPlanPathFor(userId));
    const parsed = JSON.parse(raw);
    return {
      warningSigns: typeof parsed?.warningSigns === "string" ? parsed.warningSigns : "",
      copingSteps: typeof parsed?.copingSteps === "string" ? parsed.copingSteps : "",
      trustedContacts:
        typeof parsed?.trustedContacts === "string" ? parsed.trustedContacts : "",
      safePlaces: typeof parsed?.safePlaces === "string" ? parsed.safePlaces : "",
      updatedAt:
        typeof parsed?.updatedAt === "string"
          ? parsed.updatedAt
          : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export async function saveSafetyPlan(
  userId: string,
  plan: SafetyPlan,
): Promise<void> {
  await FileSystem.writeAsStringAsync(
    safetyPlanPathFor(userId),
    JSON.stringify(plan),
  );
}
