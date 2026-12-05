/**
 * Rules of the sign-in screen and of journey setup (Goal, About you, Journey, the device check and
 * Ready). Pure functions, shared by the client screens, the profile update on the server and their
 * tests; nothing here touches the network, storage or the server.
 */
import {
  JOURNEY_DAYS, JOURNEY_GOAL_KEYS, JOURNEY_GOALS, MAX_FOCUS_LENGTH, TAKE_SECONDS,
  type JourneyDays, type JourneyGoal, type TakeSeconds,
} from "./journey-rules";
import { MAX_PERSONA_CHARS, MIN_PERSONA_CHARS } from "./persona";

// ---------------------------------------------------------------- Flows and steps

/** The first journey, set up right after sign-in, and every later journey. */
export type JourneyFlow = "first" | "new";

/** The screens of journey setup. A later journey has no About step: the speaker profile is shared. */
export type FlowStep = "goal" | "about" | "setup" | "check" | "ready";

const FLOW_ROOTS: Record<JourneyFlow, string> = { first: "/onboarding", new: "/journeys/new" };

export function stepPath(flow: JourneyFlow, step: FlowStep): string {
  return `${FLOW_ROOTS[flow]}/${step}`;
}

// ---------------------------------------------------------------- The step bar

type BarStep = "goal" | "about" | "setup";

/** The steps named in the bar of each flow, in order: a later journey skips About, so its bar has two. */
const BAR_STEPS: Record<JourneyFlow, readonly BarStep[]> = { first: ["goal", "about", "setup"], new: ["goal", "setup"] };
const BAR_NAMES: Record<BarStep, string> = { goal: "Goal", about: "About you", setup: "Journey" };

/** The bar of a setup screen: the steps under the app bar, the label beside them and the way back. */
export type SetupBar = {
  steps: readonly string[];
  /** The step in progress; the number of steps marks every step done (the device check and Ready). */
  current: number;
  /** The label beside the steps ("Step 1 of 3", "Done 2 of 2"); the device check shows none. */
  label: string | null;
  /** The accessible name of the steps. */
  name: string;
  /** "‹ Today" takes the brand's place: on the goal and setup steps of a later journey. */
  back: boolean;
};

/**
 * The bar each setup screen draws. The first journey has three steps, a later journey two (Goal and
 * Journey). The device check and Ready come after the steps, so they show every step done.
 */
export function setupBar(flow: "first", step: FlowStep): SetupBar;
export function setupBar(flow: JourneyFlow, step: Exclude<FlowStep, "about">): SetupBar;
export function setupBar(flow: JourneyFlow, step: FlowStep): SetupBar {
  const order: readonly FlowStep[] = BAR_STEPS[flow];
  const steps = BAR_STEPS[flow].map((barStep) => BAR_NAMES[barStep]);
  const total = steps.length;
  const index = order.indexOf(step);
  if (index >= 0) {
    const label = `Step ${index + 1} of ${total}`;
    return { steps, current: index, label, name: label, back: flow === "new" };
  }
  return {
    steps,
    current: total,
    label: step === "ready" ? `Done ${total} of ${total}` : null,
    name: total === 2 ? "Both setup steps done" : `All ${total} setup steps done`,
    back: false,
  };
}

/**
 * The line read to the camera during the device check, with the speaker's name when there is one:
 * the first journey is the first day on camera, a later journey starts its own day 1.
 */
export function checkLine(flow: JourneyFlow, name: string): string {
  const speaker = name.trim();
  const greeting = speaker ? `Hello, I'm ${speaker}.` : "Hello.";
  return `${greeting} ${flow === "first" ? "This is my first day on camera." : "This is day 1 of my new journey."}`;
}

// ---------------------------------------------------------------- About you

export type AboutAnswers = { name: string; work: string; audience: string; story: string; opinion: string };
export type AboutKey = keyof AboutAnswers;

export const EMPTY_ANSWERS: AboutAnswers = { name: "", work: "", audience: "", story: "", opinion: "" };

/** The questions of "Tell the AI about you.", in the words and order of the screen. */
export const ABOUT_QUESTIONS: ReadonlyArray<{ key: AboutKey; question: string; required: boolean }> = [
  { key: "name", question: "What should we call you?", required: true },
  { key: "work", question: "What do you do, and what are you working on?", required: true },
  { key: "audience", question: "Who are you talking to, and what do they need?", required: true },
  { key: "story", question: "A moment you remember", required: false },
  { key: "opinion", question: "A belief you hold", required: false },
];

/** The Goal screen's question; the goals picked there tell the AI what the person is on camera for. */
export const GOAL_QUESTION = "What do you want to be on camera for?";

/**
 * The text the AI turns into the speaker profile: each answered question followed by its answer,
 * blocks separated by a blank line, starting with the goals picked on the Goal screen.
 */
export function composeProfileText(goals: readonly JourneyGoal[], answers: AboutAnswers): string {
  return profileText(goals.map((goal) => JOURNEY_GOALS[goal]).join(", "), answers);
}

/** The text of `composeProfileText` from the goals line as it is written in the text. */
function profileText(goalsLine: string, answers: AboutAnswers): string {
  const blocks: string[] = [];
  if (goalsLine) blocks.push(`${GOAL_QUESTION}\n${goalsLine}`);
  for (const { key, question } of ABOUT_QUESTIONS) {
    const answer = answers[key].trim();
    if (answer) blocks.push(`${question}\n${answer}`);
  }
  return blocks.join("\n\n");
}

/**
 * The answers inside a stored profile text written by `composeProfileText` (or in the same
 * question-and-answer shape). Unknown blocks, such as the goals, are skipped; an answer may span
 * several lines. A text in any other shape gives empty answers.
 */
export function parseProfileText(text: string): AboutAnswers {
  return readProfileText(text).answers;
}

/** The goals line and the answers of a profile text in the shape `composeProfileText` writes. */
function readProfileText(text: string): { goalsLine: string; answers: AboutAnswers } {
  const answers: AboutAnswers = { ...EMPTY_ANSWERS };
  let goalsLine = "";
  const byQuestion = new Map<string, AboutKey | "goals">([
    [GOAL_QUESTION, "goals"],
    ...ABOUT_QUESTIONS.map(({ question, key }) => [question, key] as [string, AboutKey]),
  ]);
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  let current: AboutKey | "goals" | null = null;
  let collected: string[] = [];
  const flush = () => {
    const value = collected.join("\n").trim();
    if (current === "goals") goalsLine = value;
    else if (current) answers[current] = value;
    collected = [];
  };
  lines.forEach((line, index) => {
    const startsBlock = index === 0 || lines[index - 1].trim() === "";
    if (startsBlock && byQuestion.has(line.trim())) {
      flush();
      current = byQuestion.get(line.trim()) ?? null;
      return;
    }
    collected.push(line);
  });
  flush();
  return { goalsLine, answers };
}

/**
 * The stored profile text with some answers changed, for an edit made after setup (the profile dialog
 * on Me): setup's About step reads its answers from this text, so it then shows the edited ones. The
 * goals line and the other answers stay as written. A text that lacks a required answer is returned as
 * it is, because About then reads the stored profile instead; so is a text the changes leave the same.
 */
export function withProfileAnswers(text: string, changes: Partial<AboutAnswers>): string {
  const { goalsLine, answers } = readProfileText(text);
  const next = { ...answers, ...changes };
  if (firstMissingAnswer(answers) !== null || ABOUT_QUESTIONS.every(({ key }) => next[key] === answers[key])) return text;
  return profileText(goalsLine, next);
}

/** The first required answer that is still empty, in screen order. */
export function firstMissingAnswer(answers: AboutAnswers): AboutKey | null {
  return ABOUT_QUESTIONS.find(({ key, required }) => required && !answers[key].trim())?.key ?? null;
}

/** Whether the profile text has the length the profile API accepts. */
export function profileTextFits(text: string): boolean {
  return text.length >= MIN_PERSONA_CHARS && text.length <= MAX_PERSONA_CHARS;
}

// ---------------------------------------------------------------- Journey options

/** The script languages offered on the setup screen, English first (the default). */
export const SCRIPT_LANGUAGES: ReadonlyArray<{ code: string; name: string }> = [
  { code: "en", name: "English" },
  { code: "vi", name: "Vietnamese" },
  { code: "ja", name: "Japanese" },
  { code: "zh", name: "Chinese" },
  { code: "ko", name: "Korean" },
  { code: "es", name: "Spanish" },
  { code: "fr", name: "French" },
  { code: "de", name: "German" },
  { code: "pt", name: "Portuguese" },
  { code: "it", name: "Italian" },
  { code: "id", name: "Indonesian" },
  { code: "ms", name: "Malay" },
  { code: "th", name: "Thai" },
  { code: "hi", name: "Hindi" },
  { code: "ar", name: "Arabic" },
  { code: "ru", name: "Russian" },
  { code: "tr", name: "Turkish" },
  { code: "pl", name: "Polish" },
  { code: "nl", name: "Dutch" },
  { code: "sv", name: "Swedish" },
];

export type JourneyChoices = {
  days: JourneyDays;
  take_seconds: TakeSeconds;
  language: string;
  focus: string;
  reminder_enabled: boolean;
  reminder_hour: number;
};

/** The setup screen before anything is changed: 30 days, 90-second takes, English, the account's reminder. */
export function defaultChoices(reminder: { enabled: boolean; hour: number }): JourneyChoices {
  return {
    days: 30,
    take_seconds: 90,
    language: "en",
    focus: "",
    reminder_enabled: reminder.enabled,
    reminder_hour: isHour(reminder.hour) ? reminder.hour : 20,
  };
}

function isHour(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 23;
}

// ---------------------------------------------------------------- The draft carried between steps

/**
 * What the person has chosen so far, kept in the browser tab while they move between the steps and
 * cleared once the journey is written. The device check writes the journey from it.
 */
export type JourneyDraft = {
  goals: JourneyGoal[];
  about: AboutAnswers | null;
  choices: JourneyChoices | null;
  /** The key of the journey request once writing starts; a reload sends it again rather than a second journey. */
  request_id: string | null;
};

export const EMPTY_DRAFT: JourneyDraft = { goals: [], about: null, choices: null, request_id: null };

const REQUEST_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;
}

/** A draft read back from storage; anything malformed is dropped rather than trusted. */
export function parseDraft(value: unknown): JourneyDraft {
  const record = asRecord(value);
  if (!record) return EMPTY_DRAFT;
  const goals = Array.isArray(record.goals)
    ? JOURNEY_GOAL_KEYS.filter((goal) => (record.goals as unknown[]).includes(goal))
    : [];
  const aboutRecord = asRecord(record.about);
  const about = aboutRecord && ABOUT_QUESTIONS.every(({ key }) => typeof aboutRecord[key] === "string")
    ? Object.fromEntries(ABOUT_QUESTIONS.map(({ key }) => [key, aboutRecord[key] as string])) as AboutAnswers
    : null;
  const choicesRecord = asRecord(record.choices);
  const choices: JourneyChoices | null = choicesRecord
    && (JOURNEY_DAYS as readonly unknown[]).includes(choicesRecord.days)
    && (TAKE_SECONDS as readonly unknown[]).includes(choicesRecord.take_seconds)
    && SCRIPT_LANGUAGES.some(({ code }) => code === choicesRecord.language)
    && typeof choicesRecord.focus === "string"
    && typeof choicesRecord.reminder_enabled === "boolean"
    && isHour(choicesRecord.reminder_hour)
    ? {
      days: choicesRecord.days as JourneyDays,
      take_seconds: choicesRecord.take_seconds as TakeSeconds,
      language: choicesRecord.language as string,
      focus: (choicesRecord.focus as string).slice(0, MAX_FOCUS_LENGTH),
      reminder_enabled: choicesRecord.reminder_enabled as boolean,
      reminder_hour: choicesRecord.reminder_hour as number,
    }
    : null;
  const request_id = typeof record.request_id === "string" && REQUEST_ID.test(record.request_id) ? record.request_id : null;
  return { goals, about, choices, request_id };
}

/**
 * The step that still lacks an answer before the journey can be written: a goal, on the first journey
 * the About answers unless a speaker profile is already stored, and the setup choices.
 */
export function missingStep(flow: JourneyFlow, draft: JourneyDraft, hasProfile: boolean): "goal" | "about" | "setup" | null {
  if (!draft.goals.length) return "goal";
  if (flow === "first" && !hasProfile && (!draft.about || firstMissingAnswer(draft.about))) return "about";
  if (!draft.choices) return "setup";
  return null;
}

/** The body of POST /api/journeys for this draft; `timezone` is the browser's, when it has a valid one. */
export function journeyRequestBody(draft: JourneyDraft, choices: JourneyChoices, timezone: string | null) {
  return {
    goals: draft.goals,
    days: choices.days,
    take_seconds: choices.take_seconds,
    language: choices.language,
    focus: choices.focus.trim(),
    reminder_enabled: choices.reminder_enabled,
    reminder_hour: choices.reminder_hour,
    ...(timezone ? { timezone } : {}),
    ...(draft.request_id ? { request_id: draft.request_id } : {}),
  };
}

/**
 * Where the device check sends the person when writing the journey fails, or null to stay: the check
 * then says the journey was not written and offers "Try again", with every answer kept. Profile
 * answers the API refuses go back to About, the journey limit of Free opens the upgrade screen, and a
 * lost session goes back to setup, whose page asks to sign in again.
 */
export function failureRedirect(flow: JourneyFlow, request: "profile" | "journey", status: number, error: string | null): string | null {
  if (status === 402 || error === "journey_limit") return "/pro";
  if (error === "persona_required" || (request === "profile" && status === 400)) return stepPath("first", "about");
  if (status === 401) return stepPath(flow, "setup");
  return null;
}

// ---------------------------------------------------------------- Sign-in

// The `next` query's check lives in lib/safe-next-path.ts; it is offered here beside pathAfterSignIn,
// which takes its result.
export { safeNextPath } from "./safe-next-path";

const PAYMENT_PATH = /^\/(pro|billing|pricing)(?=[/?#]|$)/;

/**
 * Where sign-in leads: back to `next` for someone with a running journey (or to a payment page for
 * anyone), otherwise to Today, or to journey setup for an account without a running journey.
 */
export function pathAfterSignIn(next: string | null, hasRunningJourney: boolean): string {
  if (next && (hasRunningJourney || PAYMENT_PATH.test(next))) return next;
  return hasRunningJourney ? "/today" : stepPath("first", "goal");
}

/** Boxes of the sign-in code. */
export const CODE_LENGTH = 6;

/**
 * A new sign-in code can be asked for this many seconds after the last one (POST /api/auth/request). The
 * route also limits the codes of an hour and a day (lib/sign-in-limits.ts), so a wait can be longer.
 */
export const RESEND_SECONDS = 30;

/** POST /api/auth/verify takes five tries of a code; after the fifth wrong one the code no longer works. */
export const CODE_TRIES = 5;

/** The code step after a refused code: "wrong" keeps it to be fixed, "expired" asks for a new one. */
export type CodeRefusal = "wrong" | "expired";

/**
 * How the code step answers a code POST /api/auth/verify refused, from the route's error and the wrong
 * tries of this code so far, this one included. `code_expired` covers a code past its 10 minutes, one
 * that a newer code replaced and one whose tries are spent; the fifth wrong try spends them too. Null
 * for a refusal that says nothing about the code (a server failure), which may be sent again.
 */
export function refusedCode(error: string | null, wrongTries: number): CodeRefusal | null {
  if (error === "code_expired") return "expired";
  if (error === "invalid_code") return wrongTries >= CODE_TRIES ? "expired" : "wrong";
  return null;
}

/**
 * The email step after POST /api/auth/request sent no code: "invalid" for an address the route does
 * not accept (one the browser lets through, such as "dan@example"), "unsent" for any other reason:
 * the mail, the server or the connection (owner, 2026-11-30). "rate_limited" has its own line, so it
 * gives null here.
 */
export type EmailRefusal = "invalid" | "unsent";

export function refusedEmail(error: string | null): EmailRefusal | null {
  if (error === "invalid_email") return "invalid";
  if (error === "rate_limited") return null;
  return "unsent";
}

/**
 * Seconds before a new code may be asked for, from the `retry_after` of the request route's
 * `rate_limited` answer; without a usable value, the whole interval.
 */
export function retryAfterSeconds(body: unknown): number {
  const value = asRecord(body)?.retry_after;
  return typeof value === "number" && Number.isInteger(value) && value > 0 ? value : RESEND_SECONDS;
}

/** Whether the code sent last can still be entered, from the `code_valid` of the same answer. */
export function lastCodeWorks(body: unknown): boolean {
  return asRecord(body)?.code_valid === true;
}

/**
 * A wait in words, "24 seconds", "52 minutes" or "3 hours", rounded up so that it is over by then; `space`
 * joins the number and the word.
 */
export function waitText(seconds: number, space = " "): string {
  const minutes = Math.ceil(seconds / 60);
  const [count, unit] = seconds < 60 ? [seconds, "second"] : minutes <= 90 ? [minutes, "minute"] : [Math.ceil(minutes / 60), "hour"];
  return `${count}${space}${unit}${count === 1 ? "" : "s"}`;
}

function isFullCode(digits: readonly string[]): boolean {
  return digits.length === CODE_LENGTH && digits.every((digit) => digit !== "");
}

/**
 * Whether a code just entered goes to the server at once: when it fills the last empty box, or when a
 * whole code arrives at once (pasted, or filled in from the mail). A digit changed in a full code
 * waits for "Confirm and continue", so fixing a refused code does not spend a try on every keystroke.
 */
export function sendsAtOnce(before: readonly string[], after: readonly string[], typed: string): boolean {
  return isFullCode(after) && (!isFullCode(before) || typed.replace(/\D/g, "").length >= CODE_LENGTH);
}

/**
 * Digits typed or pasted into box `index`. Anything that is not a digit is dropped first, so the code
 * as the mail writes it ("481 902") keeps all six digits; a whole code fills every box from the first,
 * whichever box it was pasted into; fewer digits fill the boxes from `index` on; nothing at all clears
 * the box. `focus` is the box to type in next.
 */
export function enterDigits(digits: readonly string[], index: number, typed: string): { digits: string[]; focus: number } {
  const next = Array.from({ length: CODE_LENGTH }, (_, position) => digits[position] ?? "");
  const clean = typed.replace(/\D/g, "");
  if (!clean) {
    next[index] = "";
    return { digits: next, focus: index };
  }
  let at = clean.length >= CODE_LENGTH ? 0 : index;
  for (const digit of clean) {
    if (at >= CODE_LENGTH) break;
    next[at] = digit;
    at += 1;
  }
  return { digits: next, focus: Math.min(at, CODE_LENGTH - 1) };
}
