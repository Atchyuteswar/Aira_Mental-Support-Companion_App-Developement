// Small models fall back on stock therapy phrases even when told not to.
// This strips the most common ones so replies read like a person wrote them.

const OPENERS: RegExp[] = [
  /^(i hear you|i understand|i'm sorry to hear that|that makes (total |complete )?sense|that's (completely |totally )?(valid|understandable))[,.!]\s*/i,
  /^it sounds like\s+/i,
];

const CLOSERS: RegExp[] = [
  /\s*(remember,?\s*)?you('re| are) not alone[^.!?]*[.!?]?\s*$/i,
  /\s*(feel free to|don't hesitate to)[^.!?]*[.!?]?\s*$/i,
  /\s*i'm (always )?here (for you|if you need)[^.!?]*[.!?]?\s*$/i,
];

export function tidyReply(text: string): string {
  const original = text.trim();
  let out = original;

  for (let pass = 0; pass < 2; pass++) {
    for (const re of OPENERS) out = out.replace(re, "");
  }

  for (const re of CLOSERS) {
    const next = out.replace(re, "");
    if (next.trim().length > 0) out = next;
  }

  out = out
    .replace(/\s*\u2014\s*/g, ", ") // em dashes
    .replace(/\*\*(.+?)\*\*/g, "$1") // markdown bold
    .trim();

  if (!out) return original;
  return out.charAt(0).toUpperCase() + out.slice(1);
}
