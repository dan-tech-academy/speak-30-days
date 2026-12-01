"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { CheckIcon } from "./ui/icons";
import { Dialog } from "./ui/dialog";
import { ErrorLine } from "./ui/error-line";
import {
  ALL_CLEANUP_OPTIONS, anyCleanupOption, cleanupStateFrom, type CleanupOptions, type CleanupState,
} from "./journeys-day-cleanup-state";

const UNKNOWN: CleanupState = { kind: "unknown" };
/** How often a copy being made is checked on. */
const POLL_MS = 4000;
/** The line above the take's picture once a clean-up has made no copy. */
const NOT_CLEANED = "Couldn't clean up this take. Please retry.";

const cleanUrl = (takeId: string) => `/api/recordings/${encodeURIComponent(takeId)}/clean`;

/** The clean-up being chosen in the dialog. */
type Choice = { takeId: string; takeNumber: number; options: CleanupOptions };

type CleanupStore = {
  stateOf: (takeId: string) => CleanupState;
  /** Asks once for a take's clean-up state, when the take is open. */
  load: (takeId: string) => void;
  /** True when the take plays and downloads its cleaned copy: it has one, and the original is not picked. */
  showsCleaned: (takeId: string) => boolean;
  /**
   * True when a clean-up that was under way while the screen was open made no copy (refused, or failed
   * while being made) and "Clean up" is back; the next try, which shows "Cleaning up", ends it.
   */
  failed: (takeId: string) => boolean;
  pick: (takeId: string, cleaned: boolean) => void;
  choice: Choice | null;
  choose: (takeId: string, takeNumber: number) => void;
  toggle: (option: keyof CleanupOptions) => void;
  cancel: () => void;
  start: () => void;
};

const CleanupContext = createContext<CleanupStore | null>(null);

function useCleanupStore(): CleanupStore {
  const store = useContext(CleanupContext);
  if (!store) throw new Error("The clean-up controls need DayCleanupProvider around them.");
  return store;
}

/**
 * The clean-up of a day's takes (Pro), shared by the phone and large-screen markups: each take's
 * state, read from the clean-up route when the take is open and checked every 4 seconds while its
 * copy is made; whether a clean-up made no copy; the copy picked for playing and downloading; and the
 * dialog of options.
 */
export function DayCleanupProvider({ children }: { children: ReactNode }) {
  const [states, setStates] = useState<Record<string, CleanupState>>({});
  const [originals, setOriginals] = useState<Record<string, boolean>>({});
  // The takes seen "Cleaning up" on this screen: one that is back to "Clean up" made no copy.
  const [watched, setWatched] = useState<Record<string, boolean>>({});
  const [choice, setChoice] = useState<Choice | null>(null);
  const requested = useRef(new Set<string>());
  const mounted = useRef(false);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const put = useCallback((takeId: string, state: CleanupState) => {
    setStates((all) => ({ ...all, [takeId]: state }));
    if (state.kind === "cleaning") setWatched((all) => (all[takeId] ? all : { ...all, [takeId]: true }));
  }, []);

  const read = useCallback(async (takeId: string) => {
    try {
      const response = await fetch(cleanUrl(takeId));
      const body: unknown = await response.json().catch(() => null);
      if (mounted.current) put(takeId, cleanupStateFrom(response.status, body));
    } catch {
      // Offline: the take keeps what it shows, and a later check asks again.
    }
  }, [put]);

  const load = useCallback((takeId: string) => {
    if (requested.current.has(takeId)) return;
    requested.current.add(takeId);
    void read(takeId);
  }, [read]);

  // While copies are made, check on them until each is ready or has failed.
  const cleaning = Object.keys(states).filter((takeId) => states[takeId].kind === "cleaning").join(" ");
  useEffect(() => {
    if (!cleaning) return undefined;
    const takeIds = cleaning.split(" ");
    const timer = window.setInterval(() => {
      for (const takeId of takeIds) void read(takeId);
    }, POLL_MS);
    return () => window.clearInterval(timer);
  }, [cleaning, read]);

  const start = useCallback(() => {
    if (!choice || !anyCleanupOption(choice.options)) return;
    const { takeId, options } = choice;
    setChoice(null);
    put(takeId, { kind: "cleaning" });
    // A new copy plays once it is ready, as the switch starts on "Cleaned".
    setOriginals((all) => ({ ...all, [takeId]: false }));
    void (async () => {
      try {
        const response = await fetch(cleanUrl(takeId), {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(options),
        });
        // The queued copy (202) or one already being made (409) is "Cleaning up" already.
        await response.body?.cancel();
        if (!mounted.current || response.ok || response.status === 409) return;
        // Refused (storage full, today's limit, the media service down): back to the button with the
        // failure line above the picture; the take's own state then confirms the button or takes it away.
        put(takeId, { kind: "none", available: true, options });
        void read(takeId);
      } catch {
        // The request may or may not have reached the server: the take's state tells.
        if (mounted.current) void read(takeId);
      }
    })();
  }, [choice, put, read]);

  const store = useMemo<CleanupStore>(() => ({
    stateOf: (takeId) => states[takeId] ?? UNKNOWN,
    load,
    showsCleaned: (takeId) => states[takeId]?.kind === "ready" && !originals[takeId],
    failed: (takeId) => {
      const state = states[takeId];
      return watched[takeId] === true && state?.kind === "none" && state.available;
    },
    pick: (takeId, cleaned) => setOriginals((all) => ({ ...all, [takeId]: !cleaned })),
    choice,
    choose: (takeId, takeNumber) => {
      const state = states[takeId];
      setChoice({ takeId, takeNumber, options: state?.kind === "none" ? state.options : ALL_CLEANUP_OPTIONS });
    },
    toggle: (option) => setChoice((current) => (current
      ? { ...current, options: { ...current.options, [option]: !current.options[option] } }
      : current)),
    cancel: () => setChoice(null),
    start,
  }), [states, originals, watched, choice, load, start]);

  return <CleanupContext.Provider value={store}>{children}</CleanupContext.Provider>;
}

/** The sparkle of the "Clean up" button, as DayDetailCleanup draws it; no other board uses it. */
function SparkleIcon() {
  return (
    <svg className="ic is-s" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M10.5 4l1.6 4.4 4.4 1.6-4.4 1.6-1.6 4.4-1.6-4.4L4.5 10l4.4-1.6z"></path>
      <path d="M18 14.5l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"></path>
    </svg>
  );
}

/**
 * The take's clean-up over the top-right corner of its picture, `inset` from the edges: "Clean up"
 * (Pro, where the media service runs), "Cleaning up" while the copy is made, then the switch
 * between the original and the cleaned copy. Nothing until the take's state is known.
 */
export function CleanupControl({ takeId, takeNumber, inset }: { takeId: string; takeNumber: number; inset: string }) {
  const store = useCleanupStore();
  const { load } = store;
  useEffect(() => {
    load(takeId);
  }, [load, takeId]);

  const state = store.stateOf(takeId);
  if (state.kind === "none" && state.available) {
    return (
      <button
        className="over btn btn-sm cu-glass"
        type="button"
        style={{ right: inset, top: inset }}
        aria-haspopup="dialog"
        onClick={() => store.choose(takeId, takeNumber)}
      >
        <SparkleIcon />Clean up
      </button>
    );
  }
  if (state.kind === "cleaning") {
    return (
      <span className="over chip chip-over" style={{ right: inset, top: inset, minHeight: "32px", padding: "0 12px" }} role="status">
        <span className="tally is-accent is-live"></span>Cleaning up
      </span>
    );
  }
  if (state.kind === "ready") {
    const cleaned = store.showsCleaned(takeId);
    return (
      <div className={`over is-studio seg cu-seg is-slide is-2 ${cleaned ? "at-1" : "at-0"}`} style={{ right: inset, top: inset }} role="group" aria-label="Version to play and download">
        <span className="seg-thumb" aria-hidden="true"></span>
        <button type="button" className={cleaned ? undefined : "is-on"} aria-pressed={!cleaned} onClick={() => store.pick(takeId, false)}>Original</button>
        <button type="button" className={cleaned ? "is-on" : undefined} aria-pressed={cleaned} onClick={() => store.pick(takeId, true)}>Cleaned</button>
      </div>
    );
  }
  return null;
}

/**
 * The line of a clean-up that made no copy, for the take's card to draw right above its picture, whose top
 * corner holds "Clean up" again. It goes with the next try. Nothing otherwise.
 */
export function CleanupError({ takeId }: { takeId: string }) {
  const store = useCleanupStore();
  return store.failed(takeId) ? <ErrorLine>{NOT_CLEANED}</ErrorLine> : null;
}

/** True when the take plays and downloads its cleaned copy. */
export function useCleanedCopy(takeId: string | null): boolean {
  const store = useCleanupStore();
  return takeId !== null && store.showsCleaned(takeId);
}

const OPTION_LABELS: ReadonlyArray<readonly [keyof CleanupOptions, string]> = [
  ["denoise", "Denoise and enhance audio"],
  ["cut_silence", "Cut long silences"],
  ["cut_fillers", "Cut filler words"],
];

/**
 * The options of a clean-up as tiles that start all on, then "Clean up" or "Cancel". `center` sets
 * it in the middle of a large screen; `titleId` keeps the ids of the two layouts apart.
 */
export function CleanupDialog({ center = false, titleId }: { center?: boolean; titleId: string }) {
  const store = useCleanupStore();
  const { choice } = store;
  if (!choice) return null;
  const { options } = choice;
  return (
    <Dialog onClose={store.cancel} labelledBy={titleId} center={center}>
      <h2 id={titleId} className="display" style={{ fontSize: "19px", lineHeight: "1.3", textWrap: "pretty" }}>{`Clean up take ${choice.takeNumber}`}</h2>
      <div className="stack" style={{ "--gap": "8px" }} role="group" aria-labelledby={titleId}>
        {OPTION_LABELS.map(([key, label]) => (
          <button
            key={key}
            className={options[key] ? "option cu-opt is-on" : "option cu-opt"}
            type="button"
            aria-pressed={options[key]}
            onClick={() => store.toggle(key)}
          >
            <span className="box"><CheckIcon className="is-s" /></span>
            <span className="strong">{label}</span>
          </button>
        ))}
      </div>
      <p className="small muted">The original take is kept.</p>
      <div className="stack" style={{ "--gap": "10px" }}>
        {/* The server needs one option at least; with none on, the button does nothing (no state is drawn for it). */}
        <button
          className="btn btn-air btn-lg btn-block"
          type="button"
          aria-disabled={anyCleanupOption(options) ? undefined : true}
          onClick={store.start}
        >
          Clean up
        </button>
        <button className="btn btn-line btn-lg btn-block" type="button" onClick={store.cancel}>Cancel</button>
      </div>
    </Dialog>
  );
}
