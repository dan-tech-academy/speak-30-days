const S30_REFERENCE = /S30[A-Z0-9]{10}/;

export function extractSepayReference(content: string): string | null {
  if (!content) return null;
  const upper = content.toUpperCase();
  const parts = upper.split(/[\s.;-]+/);
  const standalone = parts.find((part) => /^S30[A-Z0-9]{10}$/.test(part));
  if (standalone) return standalone;
  return upper.match(S30_REFERENCE)?.[0] ?? null;
}
