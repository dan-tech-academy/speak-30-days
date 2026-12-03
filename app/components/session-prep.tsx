"use client";

import Link from "./ui/link";
import { useCallback, useEffect, useMemo, useReducer, useRef, useState, type FocusEvent, type MouseEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { withLabel } from "@/lib/format";
import type { DayState } from "@/lib/progress";
import { markProposal } from "@/lib/script-diff";
import { normalizeScript } from "@/lib/script-rules";
import { scriptUnitsLabel } from "@/lib/session-format";
import { countSpokenUnits } from "@/lib/speaking-rate";
import { useConfirm } from "./confirm-dialog";
import { ChevronLeftIcon, LockIcon, MicIcon, VideoIcon } from "./ui/icons";
import { Rundown, SESSION_STEPS } from "./ui/rundown";
import { Seg } from "./ui/seg";
import { SessionBar } from "./ui/session-bar";
import { ErrorLine } from "./ui/error-line";
import { RevealText } from "./reveal-text";
import { sessionErrorMessage } from "./session-parts";
import { useHeightGlide } from "./use-height-glide";
import { CoachCard, CoachSheet, type CoachActions } from "./session-prep-coach";
import { LockedDayDialog, RewriteDialog } from "./session-prep-dialogs";
import { clearKept, deviceStorage, draftKey, keepOnDevice, keptOf, openingCard, readKept } from "./session-prep-draft";
import {
  LengthMeter, MarkedText, PrepNotice, RequestQuote, SavedToast, ScriptChips, ScriptEditor, ScriptFailed,
  ScriptPlaceholder, ScriptText, ScriptTools, VersionSwitch, scriptLength, type Layout,
} from "./session-prep-script";
import { dockOf, initialPrepState, pendingBase, pendingText, prepReducer } from "./session-prep-state";
import { prepBack } from "./session-prep-view";

type Mode = "video" | "audio";
/** The recording mode last chosen in this browser. */
const MODE_KEY = "s30_mode";
/** How long "Script saved" shows after a save. */
const SAVED_MS = 2000;

const MODES = [
  { value: "video" as const, label: <><VideoIcon className="is-s" />Video</> },
  { value: "audio" as const, label: <><MicIcon className="is-s" />Audio only</> },
];

/** What a script route answers: the script, a review, or a refusal's `error` code (with the newer script on a 409). */
type Reply = {
  ok: boolean;
  error?: string;
  script?: string | null;
  summary?: string;
  suggestions?: string[];
};

/** Calls a script route; a refusal keeps the route's `error` code, and no answer at all reads as "network". */
async function send(url: string, method: "POST" | "PATCH", body?: unknown): Promise<Reply> {
  try {
    const response = await fetch(url, {
      method,
      ...(body === undefined ? {} : { headers: { "content-type": "application/json" }, body: JSON.stringify(body) }),
    });
    const reply = (await response.json().catch(() => ({}))) as Omit<Reply, "ok">;
    return response.ok ? { ...reply, ok: true } : { ...reply, ok: false, error: reply.error ?? "server_error" };
  } catch {
    return { ok: false, error: "network" };
  }
}

/**
 * Prep: today's skill, the coach's note from the day before, the script, and the choice of video or audio
 * before "Record". The script can be edited by hand and rewritten by anyone, and on Pro reviewed and changed
 * by the AI coach, whose proposal shows its changes marked until it is applied or discarded. The phone markup
 * (PrepScript) shows below 900px and the large-screen one (DeskPrepScript) from 900px; both read the same
 * state, so every request is made once.
 */
export function SessionPrep({
  journeyId,
  dayNumber,
  days,
  takeSeconds,
  language,
  title,
  skill,
  coachNote,
  initialScript,
  unit,
  isPro,
  recordable,
  dayState,
  openDayNumber,
  opensInMs,
  takeCount,
}: {
  journeyId: string;
  dayNumber: number;
  /** The journey's length ("Day 9 of 30"). */
  days: number;
  /** The journey's take length, the length the script is written for ("01:30"). */
  takeSeconds: number;
  /** The script's language. */
  language: string;
  title: string;
  /** Today's skill, a sentence. */
  skill: string;
  /** The coach's note on the day before, when that day has one. */
  coachNote: string | null;
  initialScript: string | null;
  unit: "word" | "syllable" | "char";
  /** Pro as the page was drawn: the AI coach, and Record on any day. */
  isPro: boolean;
  /** Record opens the recorder; on Free, a day that is not open yet asks to go Pro instead. */
  recordable: boolean;
  dayState: DayState;
  /** The day to record now on Free, offered by the locked day's dialog; null once today's day is recorded. */
  openDayNumber: number | null;
  /** Time until midnight on the day that opens next, when this is that day. */
  opensInMs: number | null;
  /** The day's takes, which keep the script they were recorded with. */
  takeCount: number;
}) {
  const router = useRouter();
  const confirm = useConfirm();
  const [state, dispatch] = useReducer(prepReducer, { script: initialScript, pro: isPro }, initialPrepState);
  const [mode, setMode] = useState<Mode>("video");
  const [dialog, setDialog] = useState<"coach" | "rewrite" | "locked" | null>(null);
  const [editorFocus, setEditorFocus] = useState(false);
  // The coach's clock: the time of the last tick, counted from when it began to read or change the script.
  const [clock, setClock] = useState(0);
  const startedRef = useRef(false);
  const viewRef = useRef(state.card.view);
  const scriptUrl = `/api/journeys/${journeyId}/days/${dayNumber}/script`;
  const draftAt = draftKey(journeyId, dayNumber);
  const card = state.card;
  const dock = dockOf(card);
  const coachBusy = state.coach.status === "reviewing" || state.coach.status === "working";
  // A draft with changes of its own, or a proposal: kept on this device, yet not saved, so leaving asks first.
  const unsaved = keptOf(card, state.script) !== null;

  useEffect(() => {
    try {
      const saved = localStorage.getItem(MODE_KEY);
      if (saved === "audio" || saved === "video") setMode(saved);
    } catch { /* storage may be unavailable */ }
  }, []);

  // The server claims the day while it writes, so a second request waits for the same script. A Rewrite names
  // the script it replaces (`base`): one changed on another device is shown instead of rewritten.
  const writeScript = useCallback(async (base: string | null) => {
    const rewrite = base !== null;
    dispatch({ type: "write", rewrite });
    const reply = await send(rewrite ? `${scriptUrl}?regenerate=1` : scriptUrl, "POST", rewrite ? { base } : undefined);
    if (reply.ok && reply.script) dispatch({ type: "written", script: reply.script });
    else dispatch({ type: "writeFailed", code: reply.error ?? "script_error", script: reply.script });
  }, [scriptUrl]);

  // A draft or a proposal kept on this device opens again; otherwise a day without a script asks for one, once.
  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;
    const storage = deviceStorage();
    const kept = readKept(storage, draftAt);
    const opening = openingCard(initialScript, kept);
    if (opening.view !== "reading") {
      dispatch({ type: "restore", card: opening });
      return;
    }
    if (kept) clearKept(storage, draftAt);
    if (initialScript === null) void writeScript(null);
  }, [draftAt, initialScript, writeScript]);

  // What the card holds stays on this device, so leaving by any way, the browser's Back included, loses
  // nothing: a draft while it has changes, a proposal until it is applied or discarded. It is dropped once the
  // changes are undone, saved or cancelled, the proposal discarded, or the newer script taken.
  useEffect(() => {
    const storage = deviceStorage();
    const kept = keptOf(card, state.script);
    if (kept) keepOnDevice(storage, draftAt, kept);
    else if (viewRef.current !== "reading") clearKept(storage, draftAt);
    viewRef.current = card.view;
  }, [card, state.script, draftAt]);

  // When the control that held focus goes with what it belonged to (Save once saved, a request once the coach
  // works, Apply once applied, the Rewrite dialog's button), focus moves to a heading rather than the page's top:
  // the coach's when only the coach changed, else "Your script". Each layout has its own; only the one shown
  // takes focus, without scrolling. A page that opens with nothing focused is left alone.
  const focusedRef = useRef<Element | null>(null);
  const shownRef = useRef({ dock, coach: state.coach.status });
  useEffect(() => {
    const before = shownRef.current;
    shownRef.current = { dock, coach: state.coach.status };
    const lost = focusedRef.current;
    if (!lost || lost.isConnected) return;
    focusedRef.current = null;
    if (document.activeElement && document.activeElement !== document.body) return;
    const home = before.dock === dock && before.coach !== state.coach.status ? "coach" : "script";
    const heading = (name: string) => Array.from(document.querySelectorAll<HTMLElement>(`[data-focus-home="${name}"]`))
      .find((element) => element.getClientRects().length > 0);
    (heading(home) ?? heading("script"))?.focus({ preventScroll: true });
  });
  const noteFocus = (event: FocusEvent<HTMLElement>) => {
    focusedRef.current = event.target;
  };

  useEffect(() => {
    if (!state.saved) return undefined;
    const timer = setTimeout(() => dispatch({ type: "savedShown" }), SAVED_MS);
    return () => clearTimeout(timer);
  }, [state.saved]);

  // Closing or reloading the tab with a draft or a proposal open asks first, with the browser's own prompt.
  useEffect(() => {
    if (!unsaved) return undefined;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [unsaved]);

  // At midnight the server decides again: the next day opens once the day before it is recorded.
  useEffect(() => {
    if (recordable || opensInMs === null) return undefined;
    const timer = setTimeout(() => router.refresh(), Math.max(0, opensInMs) + 1000);
    return () => clearTimeout(timer);
  }, [recordable, opensInMs, router]);

  useEffect(() => {
    if (!coachBusy) return undefined;
    const timer = setInterval(() => setClock(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [coachBusy]);
  const coachSeconds = coachBusy ? Math.max(0, Math.floor((clock - state.coach.since) / 1000)) : 0;

  const chooseMode = (next: Mode) => {
    setMode(next);
    try { localStorage.setItem(MODE_KEY, next); } catch { /* the choice lasts for this visit */ }
  };

  // Save, "Save my draft" and Apply: the draft or the proposal, saved over the script it was made from.
  const save = async () => {
    const text = pendingText(card);
    if (text === null || state.saving || !normalizeScript(text)) return;
    const base = pendingBase(state);
    dispatch({ type: "save" });
    const reply = await send(scriptUrl, "PATCH", { script: text, base });
    if (reply.ok && typeof reply.script === "string") dispatch({ type: "saved", script: reply.script });
    else dispatch({ type: "saveFailed", code: reply.error ?? "server_error", script: reply.script });
  };

  // On the phone a review or a failure shows only in the coach's sheet, so it opens again for the answer when it
  // was closed while the coach worked, unless another dialog took its place.
  const backToSheet = (fromSheet: boolean) => {
    if (fromSheet) setDialog((open) => open ?? "coach");
  };

  const review = async () => {
    const base = state.script;
    if (base === null || coachBusy || state.writing) return;
    const fromSheet = dialog === "coach";
    const at = Date.now();
    setClock(at);
    dispatch({ type: "review", at });
    const reply = await send(`${scriptUrl}/review`, "POST", { base });
    if (reply.ok && typeof reply.summary === "string") {
      dispatch({ type: "reviewed", review: { summary: reply.summary, suggestions: Array.isArray(reply.suggestions) ? reply.suggestions : [] } });
    } else {
      dispatch({ type: "coachFailed", code: reply.error ?? "server_error", script: reply.script });
    }
    backToSheet(fromSheet);
  };

  // "Try it", a quick request or the request box: the coach proposes a changed script.
  const revise = async (request: string) => {
    const base = state.script;
    const instruction = request.trim();
    if (base === null || !instruction || coachBusy || state.writing) return;
    const fromSheet = dialog === "coach";
    const at = Date.now();
    setClock(at);
    dispatch({ type: "revise", request: instruction, at });
    const reply = await send(`${scriptUrl}/revise`, "POST", { instruction, base });
    if (reply.ok && typeof reply.script === "string") {
      dispatch({ type: "revised", script: reply.script });
      // The proposal takes the script's place, so the sheet steps aside for it.
      setDialog((open) => (open === "coach" ? null : open));
    } else {
      dispatch({ type: "coachFailed", code: reply.error ?? "server_error", script: reply.script });
      backToSheet(fromSheet);
    }
  };

  const edit = () => {
    setEditorFocus(true);
    dispatch({ type: "edit" });
  };

  const writeOwn = () => {
    setEditorFocus(true);
    dispatch({ type: "writeOwn" });
  };

  // Leaving the editor on a day that still has no script asks for one, as opening the day does.
  const cancel = () => {
    dispatch({ type: "cancel" });
    if (state.script === null && !state.writing) void writeScript(null);
  };

  const takeNewer = () => {
    dispatch({ type: "useNewer" });
    if (state.script === null && !state.writing) void writeScript(null);
  };

  const rewrite = () => {
    setDialog(null);
    if (state.script !== null && !state.writing) void writeScript(state.script);
  };

  // Leaving with a draft or a proposal open asks first; a draft stays on this device either way.
  const guard = (href: string) => (event: MouseEvent<HTMLAnchorElement>) => {
    if (!unsaved) return;
    event.preventDefault();
    void confirm({
      title: "Leave without saving?",
      message: "Your changes to this script aren't saved.",
      confirmLabel: "Leave",
      cancelLabel: "Keep editing",
      tone: "danger",
    }).then((leave) => {
      if (leave) router.push(href);
    });
  };

  const back = prepBack(dayState, journeyId);
  const dayLabel = `Day ${dayNumber} of ${days}`;

  const proposalText = card.view === "proposal" ? card.proposal : null;
  const marks = useMemo(
    () => (proposalText !== null && state.script !== null ? markProposal(state.script, proposalText, language) : null),
    [proposalText, state.script, language],
  );
  const pending = pendingText(card);
  const length = pending === null ? null : scriptLength(pending, language, unit, takeSeconds);
  const units = state.script ? scriptUnitsLabel(countSpokenUnits(state.script, language), unit) : "";
  const draftEmpty = pending !== null && !normalizeScript(pending);
  const rewriting = state.writing === "rewrite";

  // A failure sits right above what tries again: "Try again" in the card while the day has no script, the
  // tools after a Rewrite, Save or Apply after a save.
  const lineAt = (at: "script" | "rewrite" | "save") => (
    state.line?.at === at ? <ErrorLine>{sessionErrorMessage(state.line.code)}</ErrorLine> : null
  );
  const scriptLine = lineAt("script");
  const failed = Boolean(scriptLine) && !state.writing;
  // While the script is on its way the card breathes in its place; while it is rewritten the old one steps
  // back, and the card eases to the height of whatever comes in.
  const glide = useHeightGlide(`${card.view}:${card.view === "proposal" ? card.compare : ""}:${failed}:${state.script}`);
  const body = card.view === "proposal" && marks
    ? <MarkedText paragraphs={marks[card.compare]} compare={card.compare} language={language} />
    : state.script !== null
      ? <ScriptText script={state.script} language={language} rewriting={rewriting} />
      : failed
        ? <ScriptFailed line={scriptLine} onRetry={() => void writeScript(null)} onWriteOwn={writeOwn} />
        : <ScriptPlaceholder />;
  const cardBusy = state.script === null && !failed;

  const chips = card.view === "reading" && state.script && <ScriptChips units={units} takeSeconds={takeSeconds} />;
  const versions = card.view === "proposal" && (
    <VersionSwitch compare={card.compare} onCompare={(view) => dispatch({ type: "compare", view })} />
  );
  const changedNotice = card.view === "editing" && card.changed && (
    <PrepNotice lead="The script changed on another screen." rest="Your draft is still here." />
  );
  const editor = (layout: Layout, labelledBy: string) => card.view === "editing" && (
    <ScriptEditor
      layout={layout}
      draft={card.draft}
      language={language}
      labelledBy={labelledBy}
      focus={editorFocus}
      saving={state.saving}
      onType={(draft) => dispatch({ type: "type", draft })}
    />
  );
  const tools = (layout: Layout) => card.view === "reading" && state.script !== null && (
    <>
      {lineAt("rewrite")}
      <ScriptTools
        layout={layout}
        pro={state.pro}
        waiting={state.writing !== null || coachBusy}
        rewriting={rewriting}
        saved={state.saved}
        onEdit={edit}
        onRewrite={() => setDialog("rewrite")}
        onCoach={() => setDialog("coach")}
        onProLink={guard("/pro")}
      />
    </>
  );
  const coachActions: CoachActions = {
    onReview: () => void review(),
    onRequest: (request) => void revise(request),
    onAsk: (text) => dispatch({ type: "ask", text }),
    waiting: state.writing !== null || state.script === null,
  };

  const modes = <Seg options={MODES} value={mode} onChange={chooseMode} label="Recording mode" />;
  // While the script is written or rewritten, a take would be scored against a script the speaker never saw,
  // so Record waits for it; the motion layer dims it until the script is in. On Free, a day that is not open
  // yet carries the lock and asks to go Pro.
  const scriptWaiting = state.writing !== null || state.script === null;
  const record = recordable ? (
    <Link
      className="btn btn-air btn-lg btn-block m-sheen"
      href={`/journeys/${journeyId}/day/${dayNumber}/record?kind=${mode}`}
      aria-disabled={scriptWaiting || undefined}
      onClick={(event) => { if (scriptWaiting) event.preventDefault(); }}
    >
      Record
    </Link>
  ) : (
    <button className="btn btn-air btn-lg btn-block" type="button" aria-haspopup="dialog" onClick={() => setDialog("locked")}>
      <LockIcon className="is-s" label="Locked" />Record
    </button>
  );

  const editButtons = (
    <div className="grid-2" style={{ "--gap": "10px" }}>
      <button className="btn btn-line btn-lg" type="button" disabled={state.saving} onClick={cancel}>Cancel</button>
      <button className="btn btn-air btn-lg" type="button" disabled={draftEmpty} aria-busy={state.saving || undefined} onClick={() => void save()}>Save</button>
    </div>
  );
  const changedButtons = (
    <>
      <button className="btn btn-air btn-lg btn-block" type="button" disabled={draftEmpty} aria-busy={state.saving || undefined} onClick={() => void save()}>Save my draft</button>
      <button className="btn btn-line btn-lg btn-block" type="button" disabled={state.saving} onClick={takeNewer}>Use the newer one</button>
    </>
  );
  const proposalButtons = (
    <div className="grid-2" style={{ "--gap": "10px" }}>
      <button className="btn btn-line btn-lg" type="button" disabled={state.saving} onClick={() => dispatch({ type: "discard" })}>Discard</button>
      <button className="btn btn-air btn-lg" type="button" aria-busy={state.saving || undefined} onClick={() => void save()}>Apply</button>
    </div>
  );
  const lengthMeter = length && <LengthMeter length={length} takeSeconds={takeSeconds} />;

  const dialogs = (layout: Layout) => (
    <>
      {dialog === "rewrite" && (
        <RewriteDialog layout={layout} takeCount={takeCount} onRewrite={rewrite} onClose={() => setDialog(null)} />
      )}
      {dialog === "locked" && (
        <LockedDayDialog
          layout={layout}
          journeyId={journeyId}
          dayNumber={dayNumber}
          dayState={dayState}
          openDayNumber={openDayNumber}
          onClose={() => setDialog(null)}
        />
      )}
    </>
  );

  // The coach's note comes into focus word by word, as the coach's words do on Feedback.
  const tiles = (padding: string): ReactNode => (
    <>
      <div className="card" style={{ padding }}>
        <p className="title">{withLabel("Today's skill", skill)}</p>
      </div>
      {coachNote && (
        <div className="card" style={{ padding }}>
          <p className="title"><RevealText text={withLabel("Coach", coachNote)} /></p>
        </div>
      )}
    </>
  );

  return (
    <>
      <div className="s30 phone only-phone" onFocus={noteFocus}>
        <SessionBar backHref={back.href} backLabel={back.label} onBack={guard(back.href)} label={dayLabel} />
        <Rundown steps={SESSION_STEPS} current={0} label="Session steps" />

        <main className="screen" style={{ "--gap": "28px", paddingTop: "26px" }}>
          <h1 className="display d-l"><RevealText text={title} /></h1>

          <section className="stack pp-pair" style={{ "--gap": "2px" }}>
            {tiles("16px 20px")}
          </section>

          <section className="stack" style={{ "--gap": "12px" }} aria-labelledby="ps-title">
            <div className="row between">
              <h2 id="ps-title" className="display d-s" tabIndex={-1} data-focus-home="script">Your script</h2>
              {chips}
            </div>
            {card.view === "proposal" && <RequestQuote request={card.request} />}
            {versions}
            {changedNotice}
            {card.view !== "editing" && (
              <div ref={glide} className="card" style={{ padding: "24px 22px 26px" }} aria-busy={cardBusy || undefined}>
                {body}
              </div>
            )}
            {editor("phone", "ps-title")}
            {tools("phone")}
          </section>
        </main>

        <div className="dock is-sticky">
          {state.saved && <SavedToast />}
          {dock === "record" && (
            <>
              {modes}
              {record}
            </>
          )}
          {lengthMeter}
          {lineAt("save")}
          {dock === "edit" && editButtons}
          {dock === "changed" && changedButtons}
          {dock === "proposal" && proposalButtons}
        </div>

        {dialog === "coach" && state.pro && (
          <CoachSheet state={state} seconds={coachSeconds} actions={coachActions} onClose={() => setDialog(null)} />
        )}
        {dialogs("phone")}
      </div>

      <div className="s30 only-desk" onFocus={noteFocus}>
        <div className="dp-page">
          <header className="dp-top">
            <Link className="btn btn-quiet btn-sm" href={back.href} onClick={guard(back.href)}>
              <ChevronLeftIcon className="is-s" />{back.label}
            </Link>
            <Rundown steps={SESSION_STEPS} current={0} label="Session steps" />
            <span className="label">{dayLabel}</span>
          </header>

          <main className="a-main stack" style={{ "--gap": "28px" }}>
            <h1 className="display dp-title"><RevealText text={title} /></h1>

            <div className="a-cols dp-cols">
              <section className="stack" style={{ "--gap": "12px" }} aria-labelledby="dp-script-title">
                <div className="row between dp-head">
                  <h2 id="dp-script-title" className="display d-s" tabIndex={-1} data-focus-home="script">Your script</h2>
                  {chips}
                  {versions}
                </div>
                {changedNotice}
                {card.view !== "editing" && (
                  <div ref={glide} className="card dp-script" aria-busy={cardBusy || undefined}>
                    {body}
                  </div>
                )}
                {editor("desk", "dp-script-title")}
                {tools("desk")}
              </section>

              <div className="dp-side">
                <section className="stack dp-pair" style={{ "--gap": "2px" }}>
                  {tiles("18px 22px")}
                </section>

                {dock === "record" ? (
                  <>
                    <CoachCard state={state} seconds={coachSeconds} actions={coachActions} onProLink={guard("/pro")} />
                    <div className="stack" style={{ "--gap": "10px" }}>
                      {modes}
                      {record}
                    </div>
                  </>
                ) : (
                  <section className="card stack" style={{ "--gap": "16px", padding: "20px 22px 22px" }} aria-label="Script length">
                    {card.view === "proposal" && <RequestQuote request={card.request} />}
                    {lengthMeter}
                    {lineAt("save")}
                    {dock === "edit" && editButtons}
                    {dock === "changed" && <div className="stack" style={{ "--gap": "10px" }}>{changedButtons}</div>}
                    {dock === "proposal" && proposalButtons}
                  </section>
                )}
              </div>
            </div>
          </main>

          {dialogs("desk")}
        </div>
      </div>
    </>
  );
}
