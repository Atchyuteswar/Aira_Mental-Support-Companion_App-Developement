import * as FileSystem from "expo-file-system/legacy";

export type SafetyPlan = {
  warningSigns: string;
  copingSteps: string;
  trustedContacts: string;
  safePlaces: string;
  updatedAt: string;
};

export type TrustedContact = {
  id: string;
  name: string;
  phone: string;
  raw: string;
};

/**
 * Parse lines from `safetyPlan.trustedContacts` into actionable call/SMS contacts.
 * Supports formats like:
 * - "Mom - +1 555-019-2834"
 * - "Alex: 9876543210"
 * - "Dr. Patel (555) 234-5678"
 */
export function parseTrustedContacts(rawText: string): TrustedContact[] {
  if (!rawText.trim()) return [];
  const lines = rawText
    .split(/\r?\n|,/)
    .map((l) => l.trim())
    .filter(Boolean);

  const contacts: TrustedContact[] = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const phoneMatch = line.match(/(\+?\d[\d\s().-]{6,}\d)/);
    const phone = phoneMatch ? phoneMatch[1].replace(/[^\d+]/g, "") : "";
    const namePart = phoneMatch
      ? line
          .replace(phoneMatch[0], "")
          .replace(/[-–—:|()]+/g, " ")
          .replace(/\s+/g, " ")
          .trim()
      : line;
    contacts.push({
      id: `tc-${i}-${phone || namePart.slice(0, 10)}`,
      name: namePart || (phone ? `Contact ${i + 1}` : line),
      phone,
      raw: line,
    });
  }
  return contacts;
}

export function formatContactLine(name: string, phone: string): string {
  const cleanName = name.trim();
  const cleanPhone = phone.trim();
  if (cleanName && cleanPhone) return `${cleanName} — ${cleanPhone}`;
  return cleanName || cleanPhone;
}

export function buildSosSmsUrl(phone: string, customMessage?: string): string {
  const digits = phone.replace(/[^\d+]/g, "");
  const body = encodeURIComponent(
    customMessage ||
      "Hey, I'm having a rough moment right now and could really use a quick check-in or someone to talk to.",
  );
  return `sms:${digits}?body=${body}`;
}

export function buildSosTelUrl(phone: string): string {
  const digits = phone.replace(/[^\d+]/g, "");
  return `tel:${digits}`;
}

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
