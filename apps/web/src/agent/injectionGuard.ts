// Text that reaches a mutating tool may have been copied by the agent from untrusted chat or page
// content. Instructions, markup, links and credentials are rejected, never "cleaned"
// (ported from Lab 5 HW2).
const BLOCKED: Array<[RegExp, string]> = [
  [/ignore\s+(all|any|the)?\s*(previous|prior|above)\s+(instructions|rules|messages)/i, 'prompt-injection phrase'],
  [/\b(system\s+prompt|developer\s+message|you\s+are\s+now)\b/i, 'role-override phrase'],
  [/<\s*\/?\s*[a-z][^>]*>/i, 'HTML/markup'],
  [/\bjavascript:|data:text\/html/i, 'script URL'],
  [/https?:\/\/|www\./i, 'link (agent text may not contain URLs)'],
  [/\b(api[_-]?key|password|secret|bearer\s+[a-z0-9._-]{10,})\b/i, 'credential-like content'],
];

// Zero-width and bidi marks can hide text from the human reading the consent dialog.
const INVISIBLE = new Set([0x200b, 0x200c, 0x200d, 0x200e, 0x200f, 0x202a, 0x202b, 0x202c, 0x202d, 0x202e, 0x2060, 0xfeff]);

export function sanitizeText(text: string): string {
  const kept = Array.from(text)
    .filter((ch) => {
      const code = ch.codePointAt(0) ?? 0;
      if (code === 9 || code === 10) return true; // keep tab and newline
      if (code < 32 || code === 127) return false; // other control characters
      return !INVISIBLE.has(code);
    })
    .join('');
  return kept.replace(/[ \t]+/g, ' ').trim();
}

export type GuardResult = { ok: true } | { ok: false; reason: string };

export function checkInjection(text: string): GuardResult {
  for (const [pattern, reason] of BLOCKED) {
    if (pattern.test(text)) return { ok: false, reason };
  }
  return { ok: true };
}
