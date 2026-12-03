import { describe, expect, it } from "vitest";
import {
  coachOutcome, coachParts, coachPercent, dockOf, initialPrepState, pendingBase, prepReducer, saveOutcome,
  type PrepEvent, type PrepState,
} from "./session-prep-state";

const SCRIPT = "Two years ago I stood in front of forty developers.";
const NEWER = "Two years ago I stood in front of fifty developers.";
const REVIEW = { summary: "A strong story.", suggestions: ["Open on the white screen.", "Cut the last line."] };

const run = (state: PrepState, ...events: PrepEvent[]) => events.reduce(prepReducer, state);
const reading = (pro = true) => initialPrepState({ script: SCRIPT, pro });

describe("editing by hand", () => {
  it("edits, saves and shows the saved chip, with the saved script as the next base", () => {
    const editing = run(reading(), { type: "edit" }, { type: "type", draft: "My own words." });
    expect(editing.card).toEqual({ view: "editing", draft: "My own words.", base: SCRIPT, changed: false });
    expect(dockOf(editing.card)).toBe("edit");
    const saved = run(editing, { type: "save" }, { type: "saved", script: "My own words." });
    expect(saved).toMatchObject({ script: "My own words.", card: { view: "reading" }, saving: false, saved: true });
    expect(pendingBase(run(saved, { type: "edit" }))).toBe("My own words.");
    expect(run(saved, { type: "savedShown" }).saved).toBe(false);
  });

  it("cancels back to the saved script", () => {
    const state = run(reading(), { type: "edit" }, { type: "type", draft: "x" }, { type: "cancel" });
    expect(state.card).toEqual({ view: "reading" });
    expect(state.script).toBe(SCRIPT);
  });

  it("keeps the draft beside the newer script when the script changed elsewhere", () => {
    const changed = run(reading(), { type: "edit" }, { type: "type", draft: "Mine." }, { type: "save" },
      { type: "saveFailed", code: "script_changed", script: NEWER });
    expect(changed.card).toEqual({ view: "editing", draft: "Mine.", base: NEWER, changed: true });
    expect(changed.script).toBe(NEWER);
    expect(dockOf(changed.card)).toBe("changed");
    // "Save my draft" saves over the newer script it was told about; "Use the newer one" drops the draft.
    expect(pendingBase(changed)).toBe(NEWER);
    expect(run(changed, { type: "save" }, { type: "saved", script: "Mine." })).toMatchObject({ script: "Mine.", saved: true });
    expect(run(changed, { type: "useNewer" })).toMatchObject({ script: NEWER, card: { view: "reading" } });
  });

  it("keeps the draft with a line on a script being rewritten or a failed save", () => {
    const editing = run(reading(), { type: "edit" }, { type: "type", draft: "Mine." }, { type: "save" });
    expect(run(editing, { type: "saveFailed", code: "script_in_progress" })).toMatchObject({
      saving: false, card: { view: "editing", draft: "Mine." }, line: { at: "save", code: "script_in_progress" },
    });
    for (const code of ["invalid_script", "network", "server_error", "day_not_found"]) {
      expect(run(editing, { type: "saveFailed", code })).toMatchObject({
        card: { view: "editing", draft: "Mine." }, line: { at: "save", code: "script_save_failed" },
      });
    }
    // A 409 without the newer text cannot offer it, so it reads as a failed save.
    expect(saveOutcome("script_changed", undefined)).toBe("failed");
    expect(saveOutcome("script_changed", null)).toBe("changed");
  });

  it("reads a retried save that meets its own text as saved, since only the first answer was lost", () => {
    const failed = run(reading(), { type: "edit" }, { type: "type", draft: "Mine.\n" }, { type: "save" },
      { type: "saveFailed", code: "network" });
    expect(failed.line).toEqual({ at: "save", code: "script_save_failed" });
    const retried = run(failed, { type: "save" }, { type: "saveFailed", code: "script_changed", script: "Mine." });
    expect(retried).toMatchObject({ script: "Mine.", card: { view: "reading" }, saving: false, saved: true, line: null });
    const applied = run(reading(), { type: "revise", request: "Shorter", at: 1 }, { type: "revised", script: "Short." },
      { type: "save" }, { type: "saveFailed", code: "script_changed", script: "Short." });
    expect(applied).toMatchObject({ script: "Short.", card: { view: "reading" }, saved: true });
  });

  it("writes by hand on a day whose script could not be written, against no script", () => {
    const failed = run(initialPrepState({ script: null, pro: false }), { type: "write", rewrite: false },
      { type: "writeFailed", code: "ai_unavailable" });
    expect(failed.line).toEqual({ at: "script", code: "ai_unavailable" });
    const own = run(failed, { type: "writeOwn" }, { type: "type", draft: "My script." });
    expect(own.card).toEqual({ view: "editing", draft: "My script.", base: null, changed: false });
    expect(own.line).toBeNull();
  });

  it("opens a kept draft only on a screen that is reading", () => {
    const card = { view: "editing" as const, draft: "Kept.", base: SCRIPT, changed: false };
    expect(run(reading(), { type: "restore", card }).card).toEqual(card);
    expect(run(reading(), { type: "write", rewrite: true }, { type: "restore", card }).card).toEqual({ view: "reading" });
  });
});

describe("writing and Rewrite", () => {
  it("shows the newer script with its line when a Rewrite meets a changed script", () => {
    const state = run(reading(), { type: "write", rewrite: true }, { type: "writeFailed", code: "script_changed", script: NEWER });
    expect(state).toMatchObject({ script: NEWER, writing: null, line: { at: "rewrite", code: "script_changed" } });
  });

  it("names a Rewrite refused while the script is rewritten, and keeps today's lines for the first writing", () => {
    expect(run(reading(), { type: "write", rewrite: true }, { type: "writeFailed", code: "script_in_progress" }).line)
      .toEqual({ at: "rewrite", code: "script_in_progress" });
    expect(run(reading(), { type: "write", rewrite: true }, { type: "writeFailed", code: "ai_rate_limited" }).line)
      .toEqual({ at: "rewrite", code: "ai_rate_limited" });
    const first = initialPrepState({ script: null, pro: true });
    expect(run(first, { type: "write", rewrite: false }, { type: "writeFailed", code: "script_in_progress" }).line)
      .toEqual({ at: "script", code: "script_error" });
    expect(run(first, { type: "write", rewrite: false }, { type: "writeFailed", code: "network" }).line)
      .toEqual({ at: "script", code: "script_error" });
  });

  it("drops the review of a script that a Rewrite replaced", () => {
    const state = run(reading(), { type: "review", at: 1 }, { type: "reviewed", review: REVIEW },
      { type: "write", rewrite: true }, { type: "written", script: NEWER });
    expect(state.script).toBe(NEWER);
    expect(state.coach.review).toBeNull();
  });

  it("drops the coach's failure notices about a script that a Rewrite replaced, and keeps the allowance used up", () => {
    const failed = run(reading(), { type: "revise", request: "Shorter", at: 1 }, { type: "coachFailed", code: "ai_request_failed" });
    expect(coachParts(failed.coach).notice).toBe("failed");
    const rewritten = run(failed, { type: "write", rewrite: true }, { type: "written", script: NEWER });
    expect(rewritten.coach).toMatchObject({ status: "idle", line: null });
    expect(coachParts(rewritten.coach).notice).toBeNull();
    const busy = run(reading(), { type: "review", at: 1 }, { type: "coachFailed", code: "script_in_progress" });
    expect(run(busy, { type: "write", rewrite: true }, { type: "writeFailed", code: "script_changed", script: NEWER }).coach.line).toBeNull();
    const limit = run(reading(), { type: "review", at: 1 }, { type: "coachFailed", code: "ai_rate_limited" },
      { type: "write", rewrite: true }, { type: "written", script: NEWER });
    expect(limit.coach.status).toBe("limit");
  });
});

describe("the coach", () => {
  it("reviews, tries a suggestion, compares and applies the proposal", () => {
    const reviewing = run(reading(), { type: "review", at: 1000 });
    expect(coachParts(reviewing.coach)).toMatchObject({ reading: true, actions: false, ask: false });
    const reviewed = run(reviewing, { type: "reviewed", review: REVIEW });
    expect(coachParts(reviewed.coach)).toMatchObject({ review: REVIEW, actions: false, ask: true, notice: null });
    const working = run(reviewed, { type: "revise", request: REVIEW.suggestions[0], at: 2000 });
    expect(coachParts(working.coach)).toMatchObject({ working: true, ask: false });
    const proposal = run(working, { type: "revised", script: NEWER });
    expect(proposal.card).toEqual({ view: "proposal", proposal: NEWER, request: REVIEW.suggestions[0], compare: "suggested" });
    expect(dockOf(proposal.card)).toBe("proposal");
    expect(run(proposal, { type: "compare", view: "current" }).card).toMatchObject({ compare: "current" });
    expect(pendingBase(proposal)).toBe(SCRIPT);
    const applied = run(proposal, { type: "save" }, { type: "saved", script: NEWER });
    expect(applied).toMatchObject({ script: NEWER, card: { view: "reading" }, saved: true });
    expect(applied.coach.review).toBeNull();
  });

  it("keeps the review after Discard, for another suggestion", () => {
    const state = run(reading(), { type: "reviewed", review: REVIEW }, { type: "revise", request: "Shorter", at: 1 },
      { type: "revised", script: NEWER }, { type: "discard" });
    expect(state.card).toEqual({ view: "reading" });
    expect(coachParts(state.coach).review).toEqual(REVIEW);
  });

  it("clears the box once its request is answered, and keeps a quick request out of it", () => {
    const typed = run(reading(), { type: "ask", text: "Add that it was my first talk " }, { type: "revise", request: "Add that it was my first talk", at: 1 },
      { type: "revised", script: NEWER });
    expect(typed.ask).toBe("");
    const quick = run(reading(), { type: "ask", text: "half typed" }, { type: "revise", request: "Shorter", at: 1 }, { type: "revised", script: NEWER });
    expect(quick.ask).toBe("half typed");
  });

  it("keeps words typed and not sent when a quick request or Try it fails", () => {
    const typed = run(reading(), { type: "ask", text: "Make it funnier" }, { type: "revise", request: "Shorter", at: 1 },
      { type: "coachFailed", code: "ai_request_failed" });
    expect(typed.ask).toBe("Make it funnier");
    const empty = run(reading(), { type: "revise", request: "Shorter", at: 1 }, { type: "coachFailed", code: "network" });
    expect(empty.ask).toBe("Shorter");
  });

  it("maps every refusal by its code", () => {
    const working = run(reading(), { type: "revise", request: "Simpler words", at: 1 });
    expect(coachParts(run(working, { type: "coachFailed", code: "ai_unavailable" }).coach)).toMatchObject({ notice: "unavailable", actions: true, ask: true });
    const limit = run(working, { type: "coachFailed", code: "ai_rate_limited" });
    expect(coachParts(limit.coach)).toEqual({ notice: "limit", reading: false, working: false, review: null, actions: false, ask: false });
    for (const code of ["ai_request_failed", "invalid_request", "persona_required", "network"]) {
      const failed = run(working, { type: "coachFailed", code });
      expect(coachParts(failed.coach)).toMatchObject({ notice: "failed", actions: true, ask: true });
      expect(failed.ask).toBe("Simpler words");
    }
    expect(run(working, { type: "coachFailed", code: "pro_required" })).toMatchObject({ pro: false, coach: { status: "idle" } });
    const busy = run(working, { type: "coachFailed", code: "script_in_progress" });
    expect(busy).toMatchObject({ script: SCRIPT, ask: "Simpler words", coach: { status: "idle", line: "script_in_progress" } });
    const changed = run(reading(), { type: "reviewed", review: REVIEW }, { type: "review", at: 1 },
      { type: "coachFailed", code: "script_changed", script: NEWER });
    expect(changed).toMatchObject({ script: NEWER, card: { view: "reading" }, coach: { status: "idle", line: "script_newer", review: null } });
    expect(coachParts(changed.coach)).toMatchObject({ actions: true, ask: true });
    expect(coachOutcome("anything")).toBe("failed");
  });

  it("keeps the day's AI allowance used up after a save", () => {
    const state = run(reading(), { type: "review", at: 1 }, { type: "coachFailed", code: "ai_rate_limited" },
      { type: "edit" }, { type: "type", draft: "Mine." }, { type: "save" }, { type: "saved", script: "Mine." });
    expect(state.coach.status).toBe("limit");
  });

  it("turns a proposal into a draft when the script changed before Apply", () => {
    const state = run(reading(), { type: "revise", request: "Shorter", at: 1 }, { type: "revised", script: "Short." },
      { type: "save" }, { type: "saveFailed", code: "script_changed", script: NEWER });
    expect(state.card).toEqual({ view: "editing", draft: "Short.", base: NEWER, changed: true });
  });

  it("leaves a draft alone when a late proposal meets it", () => {
    const state = run(reading(), { type: "revise", request: "Shorter", at: 1 }, { type: "edit" }, { type: "revised", script: "Short." });
    expect(state.card).toMatchObject({ view: "editing", draft: SCRIPT });
  });

  it("fills its progress bar with the usual time, short of full", () => {
    expect(coachPercent(0, "review")).toBe(0);
    expect(coachPercent(5, "review")).toBe(25);
    expect(coachPercent(15, "edit")).toBe(50);
    expect(coachPercent(120, "edit")).toBe(92);
    expect(coachPercent(Number.NaN, "edit")).toBe(0);
  });
});
