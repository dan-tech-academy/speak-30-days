"use client";

/* The interactive parts of the Today screen; the rest of its markup renders on the server. */
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Dialog } from "./ui/dialog";
import { BellIcon, MoreIcon } from "./ui/icons";
import { Switch } from "./ui/switch";
import { deleteNoteParts, opensLine, type ScriptPrefetch } from "./today-view";

/** What the options and the delete confirmation say about a journey. */
export type OptionsJourney = { id: string; name: string; takes: number };

type Step = { dialog: "options" | "delete"; journeyId: string };

const OpenOptions = createContext<((journeyId: string) => void) | null>(null);

const TITLE_STYLE = { fontSize: "19px", lineHeight: "1.3", textWrap: "pretty" } as const;

/**
 * Holds the dialog of choices behind a journey's three dots and the delete confirmation it leads to
 * (MainMenu and MainDelete, or DeskTodayMenu and DeskTodayDelete with `center`). It adds no element:
 * the dialogs follow its children, inside the screen root, where the artboards place them.
 */
export function JourneyOptions({
  journeys,
  center = false,
  children,
}: {
  journeys: OptionsJourney[];
  center?: boolean;
  children: ReactNode;
}) {
  const router = useRouter();
  const [step, setStep] = useState<Step | null>(null);
  const deleting = useRef(false);
  const close = useCallback(() => setStep(null), []);
  const open = useCallback((journeyId: string) => setStep({ dialog: "options", journeyId }), []);
  const journey = step ? journeys.find((item) => item.id === step.journeyId) : undefined;
  const [noteBefore, noteCount, noteAfter] = deleteNoteParts(journey?.takes ?? 0);

  async function remove(journeyId: string) {
    if (deleting.current) return;
    deleting.current = true;
    try {
      const response = await fetch(`/api/journeys/${encodeURIComponent(journeyId)}`, { method: "DELETE" });
      if (response.status === 401) {
        router.push(`/login?next=${encodeURIComponent("/today")}`);
        return;
      }
      // A journey that is already gone (deleted in another tab) is what the person asked for.
      if (!response.ok && response.status !== 404) throw new Error(`DELETE /api/journeys/${journeyId} answered ${response.status}`);
      setStep(null);
      router.refresh();
    } catch (error) {
      // The design draws no failure state: the confirmation stays open, and the route is safe to retry.
      console.error("Deleting the journey failed", error);
    } finally {
      deleting.current = false;
    }
  }

  return (
    <OpenOptions.Provider value={open}>
      {children}
      {step?.dialog === "options" && journey && (
        <Dialog onClose={close} labelledBy="opt-title" center={center}>
          <h2 id="opt-title" className="display" style={TITLE_STYLE}>{journey.name}</h2>
          <div className="stack" style={{ "--gap": "10px" }}>
            {/* Renaming waits for the owner's approval of its dialog, so the choice has no action yet. */}
            <button className="btn btn-line btn-lg btn-block" type="button">Rename</button>
            <button
              className="btn btn-line btn-lg btn-block"
              type="button"
              onClick={() => setStep({ dialog: "delete", journeyId: journey.id })}
            >
              Delete journey
            </button>
            <button className="btn btn-quiet btn-lg btn-block" type="button" onClick={close}>Cancel</button>
          </div>
        </Dialog>
      )}
      {step?.dialog === "delete" && journey && (
        <Dialog onClose={close} role="alertdialog" labelledBy="del-title" describedBy="del-note" center={center}>
          <div className="stack" style={{ "--gap": "8px" }}>
            <h2 id="del-title" className="display" style={TITLE_STYLE}>Delete {journey.name}?</h2>
            <p id="del-note" className="muted">{noteBefore}{noteCount}{noteAfter}</p>
          </div>
          <div className="stack" style={{ "--gap": "10px" }}>
            <button className="btn btn-ink btn-lg btn-block" type="button" onClick={() => void remove(journey.id)}>
              Delete journey
            </button>
            {/* A choice that cannot be undone starts on Cancel. */}
            <button className="btn btn-line btn-lg btn-block" type="button" autoFocus onClick={close}>Cancel</button>
          </div>
        </Dialog>
      )}
    </OpenOptions.Provider>
  );
}

/** The quiet three-dot button of a journey tile; it opens the dialog of choices of the nearest `JourneyOptions`. */
export function MoreButton({ journeyId, name, className }: { journeyId: string; name: string; className: string }) {
  const open = useContext(OpenOptions);
  if (!open) throw new Error("MoreButton must be used within JourneyOptions");
  return (
    <button
      className={`btn btn-quiet btn-icon more ${className}`}
      type="button"
      aria-haspopup="dialog"
      aria-label={`Options for ${name}`}
      onClick={() => open(journeyId)}
    >
      <MoreIcon />
    </button>
  );
}

const COUNTDOWN_TICK_MS = 30_000;

function Countdown({ dayNumber, opensInMs }: { dayNumber: number; opensInMs: number }) {
  const router = useRouter();
  const [left, setLeft] = useState(opensInMs);
  useEffect(() => {
    const start = Date.now();
    const timer = window.setInterval(() => {
      const remaining = opensInMs - (Date.now() - start);
      setLeft(remaining);
      // The day is open now: load the screen again so the journey shows its record action.
      if (remaining <= 0) {
        window.clearInterval(timer);
        router.refresh();
      }
    }, COUNTDOWN_TICK_MS);
    return () => window.clearInterval(timer);
  }, [opensInMs, router]);
  return <p className="muted">{opensLine(dayNumber, left)}</p>;
}

/** "Day 10 opens in 5 h 12 min", counting down from the time the server measured to the account's midnight. */
export function OpensIn({ dayNumber, opensInMs }: { dayNumber: number; opensInMs: number }) {
  // A new measurement from the server starts a new count.
  return <Countdown key={opensInMs} dayNumber={dayNumber} opensInMs={opensInMs} />;
}

/** The "Remind me at 8:00 PM" switch of Done. It flips at once and flips back when the setting does not save. */
export function ReminderSwitch({ enabled, label }: { enabled: boolean; label: string }) {
  const [on, setOn] = useState(enabled);
  const latest = useRef(0);

  async function toggle() {
    const next = !on;
    const request = ++latest.current;
    setOn(next);
    try {
      const response = await fetch("/api/preferences", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ reminder_enabled: next }),
      });
      if (!response.ok) throw new Error(`POST /api/preferences answered ${response.status}`);
    } catch (error) {
      // The design draws no failure state; the switch shows the setting that is still saved.
      console.error("Saving the reminder failed", error);
      if (latest.current === request) setOn(!next);
    }
  }

  return (
    <button className="dn-toggle" type="button" role="switch" aria-checked={on} onClick={() => void toggle()}>
      <span className="row" style={{ "--gap": "10px" }}><BellIcon />{label}</span>
      <Switch on={on} />
    </button>
  );
}

const prefetched = new Set<string>();

/**
 * Asks the server to write the scripts of `days` ahead of time, so Prep opens at once. The server claims
 * a day before writing it, so a page that asks at the same time waits instead of paying twice. Renders nothing.
 */
export function ScriptPrefetches({ days }: { days: ScriptPrefetch[] }) {
  useEffect(() => {
    for (const { journeyId, dayNumber } of days) {
      const key = `${journeyId}/${dayNumber}`;
      if (prefetched.has(key)) continue;
      prefetched.add(key);
      void fetch(`/api/journeys/${encodeURIComponent(journeyId)}/days/${dayNumber}/script?prefetch=1`, {
        method: "POST",
        keepalive: true,
      })
        // Reading the body ends the request; an unread one keeps its connection busy.
        .then((response) => response.text())
        .catch(() => {
          prefetched.delete(key);
        });
    }
  }, [days]);
  return null;
}
