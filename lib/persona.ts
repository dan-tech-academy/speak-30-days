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

export const PERSONA_FIELDS: Array<{ key: PersonaFieldKey; label: string; list?: boolean; rows?: number; wide?: boolean }> = [
  { key: "display_name", label: "Name" },
  { key: "profession", label: "Profession" },
  { key: "current_work", label: "Current work", rows: 2, wide: true },
  { key: "audience", label: "Your audience", rows: 2, wide: true },
  { key: "goals", label: "Goals (one per line)", list: true, rows: 3 },
  { key: "expertise", label: "Expertise (one per line)", list: true, rows: 3 },
  { key: "stories", label: "Stories (one per line)", list: true, rows: 4, wide: true },
  { key: "opinions", label: "Opinions you hold (one per line)", list: true, rows: 3, wide: true },
  { key: "interests", label: "Interests (one per line)", list: true, rows: 2 },
  { key: "communication_style", label: "Communication style", rows: 2 },
  { key: "speaking_improvements", label: "What to improve when speaking (one per line)", list: true, rows: 2, wide: true },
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
export const GUIDED_QUESTIONS: Array<{ key: string; question: string; hint: string; required?: boolean; rows: number }> = [
  { key: "name", question: "What should we call you?", hint: "e.g. Alex", required: true, rows: 1 },
  { key: "work", question: "What do you do, and what are you working on?", hint: "e.g. Software engineer for 5 years, building a reading app for kids.", required: true, rows: 2 },
  { key: "audience", question: "Who do you want to speak to, and what do they need from you?", hint: "e.g. Parents of 6–10 year olds who want their kids to read more.", required: true, rows: 2 },
  { key: "goal", question: "Why do you want to be more confident on camera?", hint: "e.g. Product videos, investor pitches, growing a personal channel.", required: true, rows: 2 },
  { key: "story", question: "A memorable experience of yours", hint: "A failure, turning point or lesson — the more specific the better. (Optional)", rows: 3 },
  { key: "opinion", question: "An opinion you hold strongly", hint: "Something you think people in your field get wrong. (Optional)", rows: 2 },
  { key: "extra", question: "Anything else?", hint: "Hobbies, projects, what you want to improve when speaking… (Optional)", rows: 2 },
];

export function composeGuidedAnswers(answers: Record<string, string>): string {
  return GUIDED_QUESTIONS
    .map((question) => {
      const answer = answers[question.key]?.trim();
      return answer ? `${question.question}\n${answer}` : null;
    })
    .filter(Boolean)
    .join("\n\n");
}

export const MIN_PERSONA_CHARS = 200;
export const MAX_PERSONA_CHARS = 30_000;
