export const FILLERS = new Set([
  "um", "umm", "uh", "uhh", "uhm", "hm", "hmm", "mm", "ah", "ahh",
  "aa", "er", "erm", "eh", "ờ", "ừ", "ừm", "ừmm", "ơ", "ê", "ể",
  "à", "ạ", "a",
]);

export function normalizeFiller(text: string): string {
  return text.normalize("NFC").toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, "")
    .replace(/(.)\1{2,}/gu, "$1$1");
}
