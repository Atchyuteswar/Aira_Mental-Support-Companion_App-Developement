const CRISIS_PATTERNS = [
  /\b(kill|end)\s+(myself|my\s+life)\b/i,
  /\bsuicid(e|al)\b/i,
  /\bwant\s+to\s+die\b/i,
  /\bhurt\s+myself\b/i,
  /\bself[- ]?harm\b/i,
  /\bno\s+reason\s+to\s+live\b/i,
  /\bbetter\s+off\s+dead\b/i,
];

export const CRISIS_FALLBACK = {
  is_crisis: true,
  reply:
    "I'm worried about what you just wrote. Please talk to someone who can help right now. These lines are free and confidential:",
  resources: [
    { name: "Tele-MANAS (India, 24/7 Toll-Free)", contact: "14416 / 1-800-891-4416" },
    { name: "Aasra (India)", contact: "+91-9820466726" },
    { name: "International Helplines", contact: "https://findahelpline.com" },
  ],
};

export function isCrisisMessage(text: string): boolean {
  return CRISIS_PATTERNS.some((pattern) => pattern.test(text));
}