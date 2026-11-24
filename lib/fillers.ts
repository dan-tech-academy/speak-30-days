export const UNIVERSAL_FILLERS = new Set([
  "um", "umm", "uh", "uhh", "uhm", "hm", "hmm", "mm", "ah", "ahh",
  "aa", "er", "erm", "eh",
]);

export const VIETNAMESE_FILLERS = new Set([
  "ờ", "ừ", "ừm", "ừmm", "ơ", "ê", "ể", "à", "ạ", "a",
]);

export const FILLERS = new Set([...UNIVERSAL_FILLERS, ...VIETNAMESE_FILLERS]);

export function fillersFor(language: string): Set<string> {
  const baseLanguage = language.toLowerCase().split(/[-_]/, 1)[0];
  return baseLanguage === "vi"
    ? new Set([...UNIVERSAL_FILLERS, ...VIETNAMESE_FILLERS])
    : UNIVERSAL_FILLERS;
}

export function normalizeFiller(text: string): string {
  return text.normalize("NFC").toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, "")
    .replace(/(.)\1{2,}/gu, "$1$1");
}
