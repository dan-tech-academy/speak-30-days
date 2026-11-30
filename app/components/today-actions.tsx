"use client";

/* The interactive parts of the Today screen; the rest of its markup renders on the server. */
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { BellIcon, MoreIcon } from "./ui/icons";
import { Switch } from "./ui/switch";
import { JourneyDialogs, type DialogJourney, type JourneyDialogStep } from "./journey-dialogs";
import { opensLine, type ScriptPrefetch } from "./today-view";

/** What the options and the delete confirmation say about a journey. */
export type OptionsJourney = DialogJourney;

type Step = { dialog: JourneyDialogStep; journeyId: string };

const OpenOptions = createContext<((journeyId: string) => void) | null>(null);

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
  const [step, setStep] = useState<Step | null>(null);
  const close = useCallback(() => setStep(null), []);
  const open = useCallback((journeyId: string) => setStep({ dialog: "options", journeyId }), []);
  const journey = step ? journeys.find((item) => item.id === step.journeyId) : undefined;

  return (
    <OpenOptions.Provider value={open}>
      {children}
      {step && journey && (
        <JourneyDialogs
          journey={journey}
          step={step.dialog}
          onStep={(dialog) => setStep({ dialog, journeyId: journey.id })}
          onClose={close}
          center={center}
        />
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
