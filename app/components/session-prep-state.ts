/**
 * Prep's script and coach as one state, with the events that move it, as the boards PrepScript and
 * DeskPrepScript play them: reading, editing (and its "changed" notice), a proposal, a save and the "Script
 * saved" chip, the coach idle, reading, working, with a review, and its notices. Pure, so every move is tested.
 * Errors are told apart by the `error` code a route answers with, never by its status alone.
 */

import { normalizeScript } from "@/lib/script-rules";

/** What the script card shows: the saved script, the editor, or a proposal from the coach. */
export type ScriptCard =
  | { view: "reading" }
  /** `base` is the script the draft replaces; `changed` shows the board's notice, with "Save my draft". */
  | { view: "editing"; draft: string; base: string | null; changed: boolean }
  | { view: "proposal"; proposal: string; request: string; compare: "suggested" | "current" };

export type CoachStatus = "idle" | "reviewing" | "working" | "unavailable" | "limit" | "failed";

export type ScriptReview = { summary: string; suggestions: string[] };

export type PrepState = {
  /** The day's saved script as the server last sent it, the base of every request; null while the day has none. */
  script: string | null;
  card: ScriptCard;
  /** The script is being written for the first time, or rewritten. */
  writing: "write" | "rewrite" | null;
  /** A save is on its way: Save, "Save my draft" or Apply. */
  saving: boolean;
  /** "Script saved" shows, for a moment after a save. */
  saved: boolean;
  /**
   * The error line and where it sits, right above what tries again: in the card while the day has no script,
   * above the tools after a Rewrite, above Save or Apply after a save.
   */
  line: { at: "script" | "rewrite" | "save"; code: string } | null;
  coach: {
    status: CoachStatus;
    /** When the coach began to read or change the script, for its clock. */
    since: number;
    /** What the coach is changing, quoted while it works and above its proposal. */
    request: string;
    /** The review of the saved script, kept until the script changes. */
    review: ScriptReview | null;
    /** A line no board draws: the script changed on another device, or is being rewritten. */
    line: string | null;
  };
  /** The text of the request box. */
  ask: string;
  /** Pro as the page was drawn; the coach's `pro_required` turns it off. */
  pro: boolean;
};

export type PrepEvent =
  | { type: "write"; rewrite: boolean }
  | { type: "written"; script: string }
  | { type: "writeFailed"; code: string; script?: string | null }
  | { type: "edit" }
  /** "Write my own" on a day whose script could not be written: the editor, empty, saved against no script. */
  | { type: "writeOwn" }
  | { type: "type"; draft: string }
  | { type: "cancel" }
  /** Save, "Save my draft" or Apply is sent. */
  | { type: "save" }
  | { type: "saved"; script: string }
  | { type: "saveFailed"; code: string; script?: string | null }
  | { type: "useNewer" }
  | { type: "savedShown" }
  | { type: "review"; at: number }
  | { type: "reviewed"; review: ScriptReview }
  | { type: "revise"; request: string; at: number }
  | { type: "revised"; script: string }
  | { type: "coachFailed"; code: string; script?: string | null }
  | { type: "compare"; view: "suggested" | "current" }
  | { type: "discard" }
  | { type: "ask"; text: string }
  /** A draft kept on the device opens the editor once the page is in. */
  | { type: "restore"; card: ScriptCard };

/** The errors of a first writing with words of their own; anything else reads as "Couldn't write the script". */
const WRITE_LINES = new Set(["ai_unavailable", "ai_rate_limited", "script_changed", "day_not_found"]);

export function initialPrepState({ script, pro, card = { view: "reading" } }: { script: string | null; pro: boolean; card?: ScriptCard }): PrepState {
  return {
    script,
    card,
    writing: null,
    saving: false,
    saved: false,
    line: null,
    coach: { status: "idle", since: 0, request: "", review: null, line: null },
    ask: "",
    pro,
  };
}

/**
 * The saved script as the server sent it. A different script ends what the coach said about the old one: its
 * review, a failure's notice and its line ("Send it again" would no longer send it as it was); the day's AI
 * allowance stays used up.
 */
function adopt(state: PrepState, script: string | null): PrepState {
  if (script === state.script) return state;
  const status = state.coach.status === "unavailable" || state.coach.status === "failed" ? "idle" : state.coach.status;
  return { ...state, script, coach: { ...state.coach, status, review: null, line: null } };
}

/** The text a save sends: the draft, or the proposal being applied. */
export function pendingText(card: ScriptCard): string | null {
  if (card.view === "editing") return card.draft;
  if (card.view === "proposal") return card.proposal;
  return null;
}

/** The script a save is made from: the draft's base, or the saved script a proposal changes. */
export function pendingBase(state: PrepState): string | null {
  return state.card.view === "editing" ? state.card.base : state.script;
}

/** What a refused save means: the newer script to choose from, a script being rewritten, or a failure. */
export function saveOutcome(code: string, script: string | null | undefined): "changed" | "in_progress" | "failed" {
  if (code === "script_changed" && script !== undefined) return "changed";
  if (code === "script_in_progress") return "in_progress";
  return "failed";
}

/** What a refused review or edit means for the coach. */
export function coachOutcome(code: string): "changed" | "in_progress" | "limit" | "unavailable" | "free" | "failed" {
  switch (code) {
    case "script_changed": return "changed";
    case "script_in_progress": return "in_progress";
    case "ai_rate_limited": return "limit";
    case "ai_unavailable": return "unavailable";
    case "pro_required": return "free";
    default: return "failed";
  }
}

export function prepReducer(state: PrepState, event: PrepEvent): PrepState {
  switch (event.type) {
    case "write":
      return { ...state, writing: event.rewrite ? "rewrite" : "write", line: null };
    case "written":
      return { ...adopt(state, event.script), writing: null, line: null };
    case "writeFailed": {
      const rewrite = state.writing === "rewrite";
      // A script changed elsewhere is shown instead of the one the page asked to replace.
      const next = { ...(event.script ? adopt(state, event.script) : state), writing: null };
      if (!rewrite) return { ...next, line: { at: "script", code: WRITE_LINES.has(event.code) ? event.code : "script_error" } };
      const code = event.code === "script_in_progress" || WRITE_LINES.has(event.code) ? event.code : "script_error";
      return { ...next, line: { at: "rewrite", code } };
    }
    case "edit":
      if (state.script === null || state.card.view !== "reading") return state;
      return { ...state, card: { view: "editing", draft: state.script, base: state.script, changed: false }, line: null, saved: false };
    case "writeOwn":
      return { ...state, card: { view: "editing", draft: "", base: null, changed: false }, line: null };
    case "type":
      return state.card.view === "editing" ? { ...state, card: { ...state.card, draft: event.draft } } : state;
    case "cancel":
      return state.card.view === "editing" ? { ...state, card: { view: "reading" }, line: null } : state;
    case "save":
      return { ...state, saving: true, line: null };
    case "saved": {
      // A new script clears the coach's notices, which were about the old one; the day's AI allowance stays used up.
      const next = adopt(state, event.script);
      const status = next.coach.status === "limit" ? "limit" : "idle";
      return { ...next, card: { view: "reading" }, saving: false, saved: true, line: null, coach: { ...next.coach, status, line: null } };
    }
    case "saveFailed": {
      const next = { ...state, saving: false };
      const outcome = saveOutcome(event.code, event.script);
      if (outcome === "changed") {
        const draft = pendingText(state.card) ?? "";
        const newer = event.script ?? null;
        // The newer script is this very text: an earlier save went through and only its answer was lost.
        if (newer !== null && normalizeScript(draft) === newer) return prepReducer(next, { type: "saved", script: newer });
        // The draft, or the proposal being applied, stays in the editor, ready to be saved over the newer script.
        return { ...adopt(next, newer), card: { view: "editing", draft, base: newer, changed: true }, line: null };
      }
      return { ...next, line: { at: "save", code: outcome === "in_progress" ? "script_in_progress" : "script_save_failed" } };
    }
    case "useNewer":
      return { ...state, card: { view: "reading" }, line: null };
    case "savedShown":
      return { ...state, saved: false };
    case "review":
      return { ...state, coach: { ...state.coach, status: "reviewing", since: event.at, line: null } };
    case "reviewed":
      return { ...state, coach: { ...state.coach, status: "idle", review: event.review, line: null } };
    case "revise":
      return { ...state, coach: { ...state.coach, status: "working", request: event.request, since: event.at, line: null } };
    case "revised":
      // Edit waits while the coach works; a proposal that still meets a draft leaves the draft alone.
      if (state.card.view === "editing") return { ...state, coach: { ...state.coach, status: "idle" } };
      return {
        ...state,
        card: { view: "proposal", proposal: event.script, request: state.coach.request, compare: "suggested" },
        coach: { ...state.coach, status: "idle" },
        // A request sent from the box is now quoted above its proposal.
        ask: state.ask.trim() === state.coach.request ? "" : state.ask,
        line: null,
        saved: false,
      };
    case "coachFailed": {
      // A failed request goes back into an empty box, so "Send it again" sends it as it was; words typed there
      // and not sent stay as they are.
      const ask = state.coach.status === "working" && !state.ask.trim() ? state.coach.request : state.ask;
      const outcome = coachOutcome(event.code);
      const coach = { ...state.coach, status: "idle" as CoachStatus, line: null as string | null };
      switch (outcome) {
        case "changed": {
          const next = event.script === undefined ? state : adopt(state, event.script);
          return { ...next, ask, coach: { ...next.coach, status: "idle", line: "script_newer" } };
        }
        case "in_progress":
          return { ...state, ask, coach: { ...coach, line: "script_in_progress" } };
        case "free":
          return { ...state, pro: false, coach };
        case "limit":
          return { ...state, coach: { ...coach, status: "limit" } };
        case "unavailable":
          return { ...state, ask, coach: { ...coach, status: "unavailable" } };
        default:
          return { ...state, ask, coach: { ...coach, status: "failed" } };
      }
    }
    case "compare":
      return state.card.view === "proposal" ? { ...state, card: { ...state.card, compare: event.view } } : state;
    case "discard":
      return state.card.view === "proposal" ? { ...state, card: { view: "reading" }, line: null } : state;
    case "ask":
      return { ...state, ask: event.text };
    case "restore":
      return state.card.view === "reading" && !state.writing ? { ...state, card: event.card } : state;
    default:
      return state;
  }
}

/**
 * What the coach shows, as the boards draw each status: the notice of a failure, the clock while it reads or
 * works, the review, "Review my script" and the quick requests (`actions`), and the request box (`ask`).
 */
export function coachParts(coach: PrepState["coach"]) {
  const { status, review } = coach;
  const open = status === "idle" || status === "unavailable" || status === "failed";
  return {
    notice: status === "unavailable" || status === "failed" || status === "limit" ? status : null,
    reading: status === "reviewing",
    working: status === "working",
    review: status === "idle" ? review : null,
    actions: open && !(status === "idle" && review),
    ask: open,
  };
}

/** What the dock (the side card on a large screen) offers: Record, Cancel and Save, the changed choice, or Discard and Apply. */
export function dockOf(card: ScriptCard): "record" | "edit" | "changed" | "proposal" {
  if (card.view === "editing") return card.changed ? "changed" : "edit";
  return card.view === "proposal" ? "proposal" : "record";
}

/** Seconds a review and an edit usually take, for the coach's progress bar. */
const COACH_SECONDS = { review: 20, edit: 30 } as const;
/** The bar stops short of full until the answer is in. */
const COACH_CAP = 92;

/** The coach's progress bar after `seconds`, an estimate: its share of the usual time, held at 92%. */
export function coachPercent(seconds: number, task: keyof typeof COACH_SECONDS): number {
  if (!Number.isFinite(seconds) || seconds <= 0) return 0;
  return Math.min(COACH_CAP, Math.round((seconds * 100) / COACH_SECONDS[task]));
}
