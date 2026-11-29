export type Persona = {
  display_name: string;
  detected_language: string;
  profession: string;
  current_work: string;
  expertise: string[];
  goals: string[];
  audience: string;
  stories: string[];
  opinions: string[];
  interests: string[];
  communication_style: string;
  speaking_improvements: string[];
};

type ListKey = "expertise" | "goals" | "stories" | "opinions" | "interests" | "speaking_improvements";
export type PersonaDraft = Omit<Persona, ListKey> & Record<ListKey, string>;
export type PersonaFieldKey = Exclude<keyof PersonaDraft, "detected_language">;

const LIST_KEYS: ListKey[] = ["expertise", "goals", "stories", "opinions", "interests", "speaking_improvements"];

export const PERSONA_FIELDS: Array<{ key: PersonaFieldKey; vi: string; en: string; list?: boolean; rows?: number; wide?: boolean }> = [
  { key: "display_name", vi: "Tên gọi", en: "Name" },
  { key: "profession", vi: "Nghề nghiệp", en: "Profession" },
  { key: "current_work", vi: "Công việc hiện tại", en: "Current work", rows: 2, wide: true },
  { key: "audience", vi: "Người bạn muốn nói chuyện cùng", en: "Your audience", rows: 2, wide: true },
  { key: "goals", vi: "Mục tiêu (mỗi dòng một ý)", en: "Goals (one per line)", list: true, rows: 3 },
  { key: "expertise", vi: "Chuyên môn (mỗi dòng một ý)", en: "Expertise (one per line)", list: true, rows: 3 },
  { key: "stories", vi: "Câu chuyện đáng kể (mỗi dòng một chuyện)", en: "Stories (one per line)", list: true, rows: 4, wide: true },
  { key: "opinions", vi: "Quan điểm bạn bảo vệ (mỗi dòng một ý)", en: "Opinions you hold (one per line)", list: true, rows: 3, wide: true },
  { key: "interests", vi: "Sở thích (mỗi dòng một ý)", en: "Interests (one per line)", list: true, rows: 2 },
  { key: "communication_style", vi: "Phong cách giao tiếp", en: "Communication style", rows: 2 },
  { key: "speaking_improvements", vi: "Điều muốn cải thiện khi nói (mỗi dòng một ý)", en: "What to improve when speaking (one per line)", list: true, rows: 2, wide: true },
];

export function toPersonaDraft(persona: Persona): PersonaDraft {
  const joinLines = (items: string[]) => items.map((item) => item.replace(/\s*\n\s*/g, " ")).join("\n");
  const draft = { ...persona } as unknown as PersonaDraft;
  for (const key of LIST_KEYS) draft[key] = joinLines(persona[key] ?? []);
  return draft;
}

export function fromPersonaDraft(draft: PersonaDraft): Persona {
  const splitLines = (value: string) => value.split("\n").map((line) => line.trim()).filter(Boolean);
  const persona = { ...draft } as unknown as Persona;
  for (const key of LIST_KEYS) persona[key] = splitLines(draft[key] ?? "");
  return persona;
}

/** Questions for people who don't have an AI that already knows them. */
export const GUIDED_QUESTIONS: Array<{ key: string; vi: string; en: string; viHint: string; enHint: string; required?: boolean; rows: number }> = [
  { key: "name", vi: "Bạn muốn được gọi là gì?", en: "What should we call you?", viHint: "Ví dụ: Minh Anh", enHint: "e.g. Alex", required: true, rows: 1 },
  { key: "work", vi: "Bạn làm nghề gì và đang làm gì?", en: "What do you do, and what are you working on?", viHint: "Ví dụ: Kỹ sư phần mềm 5 năm, đang xây ứng dụng học tiếng Anh cho trẻ em.", enHint: "e.g. Software engineer for 5 years, building a reading app for kids.", required: true, rows: 2 },
  { key: "audience", vi: "Bạn muốn nói chuyện với ai? Họ cần gì từ bạn?", en: "Who do you want to speak to, and what do they need from you?", viHint: "Ví dụ: Phụ huynh có con 6–10 tuổi, cần cách giúp con đọc sách.", enHint: "e.g. Parents of 6–10 year olds who want their kids to read more.", required: true, rows: 2 },
  { key: "goal", vi: "Vì sao bạn muốn tự tin hơn trước camera?", en: "Why do you want to be more confident on camera?", viHint: "Ví dụ: Làm video giới thiệu sản phẩm, thuyết trình gọi vốn, xây kênh cá nhân.", enHint: "e.g. Product videos, investor pitches, growing a personal channel.", required: true, rows: 2 },
  { key: "story", vi: "Một trải nghiệm đáng nhớ của bạn", en: "A memorable experience of yours", viHint: "Một thất bại, bước ngoặt hay bài học — càng cụ thể càng tốt. (Không bắt buộc)", enHint: "A failure, turning point or lesson — the more specific the better. (Optional)", rows: 3 },
  { key: "opinion", vi: "Một quan điểm bạn tin chắc", en: "An opinion you hold strongly", viHint: "Điều bạn thấy nhiều người trong ngành hiểu sai. (Không bắt buộc)", enHint: "Something you think people in your field get wrong. (Optional)", rows: 2 },
  { key: "extra", vi: "Còn gì khác?", en: "Anything else?", viHint: "Sở thích, dự án, điểm bạn muốn cải thiện khi nói… (Không bắt buộc)", enHint: "Hobbies, projects, what you want to improve when speaking… (Optional)", rows: 2 },
];

export function composeGuidedAnswers(answers: Record<string, string>, locale: "vi" | "en"): string {
  return GUIDED_QUESTIONS
    .map((question) => {
      const answer = answers[question.key]?.trim();
      return answer ? `${locale === "vi" ? question.vi : question.en}\n${answer}` : null;
    })
    .filter(Boolean)
    .join("\n\n");
}

export const MIN_PERSONA_CHARS = 200;
export const MAX_PERSONA_CHARS = 30_000;
