// Never echo a secret back to the model, the terminal or a log: keep 4 characters and the length.
export function maskSecret(value: string): string {
  const v = value.trim();
  if (v.length <= 8) return `${'*'.repeat(v.length)} (${v.length} chars)`;
  return `${v.slice(0, 4)}${'*'.repeat(6)} (${v.length} chars)`;
}