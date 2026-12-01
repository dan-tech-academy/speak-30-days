"use client";

/* The interactive parts of the Today screen; the rest of its markup renders on the server. */
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { BellIcon, ChevronDownIcon, MoreIcon } from "./ui/icons";
import { Switch } from "./ui/switch";
import { JourneyDialogs, type DialogJourney, type JourneyDialogStep } from "./journey-dialogs";
import { ReminderTimeDialog } from "./reminder-time-dialog";
import { useReminderSetting } from "./use-reminder-setting";
import { opensLine, reminderTime, reminderTimeLabel, type ScriptPrefetch } from "./today-view";

/** What the options, the rename dialog and the delete confirmation say about a journey. */
export type OptionsJourney = DialogJourney;

type Step = { dialog: JourneyDialogStep; journeyId: string };

const OpenOptions = createContext<((journeyId: string) => void) | null>(null);

/**
 * Holds the dialog of choices behind a journey's three dots and the rename and delete dialogs it leads
 * to (MainMenu, MainRename and MainDelete, or DeskTodayMenu, DeskTodayRename and DeskTodayDelete with
 * `center`). It adds no element: the dialogs follow its children, inside the screen root, where the
 * artboards place them.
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

type OpensLineClass = "muted" | "lead";

function Countdown({ className, dayNumber, opensInMs }: { className: OpensLineClass; dayNumber: number; opensInMs: number }) {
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
  // Each number is keyed by its place and value, so a number that changes rolls in while the rest stays.
  return (
    <p className={className}>
      {opensLine(dayNumber, left).split(/(\d+)/).map((part, index) => (index % 2
        ? <span key={`${index}:${part}`} className="m-roll">{part}</span>
        : part))}
    </p>
  );
}

/**
 * "Day 10 opens in 5 h 12 min", counting down from the time the server measured to the account's
 * midnight. The line is "muted" on the phone tiles and "lead" on the large-screen tiles.
 */
export function OpensIn({ className, dayNumber, opensInMs }: { className: OpensLineClass; dayNumber: number; opensInMs: number }) {
  // A new measurement from the server starts a new count.
  return <Countdown key={opensInMs} className={className} dayNumber={dayNumber} opensInMs={opensInMs} />;
}

type Reminder = { on: boolean; toggle: () => Promise<void>; hour: number; setHour: (hour: number) => void };

const ReminderContext = createContext<Reminder | null>(null);

/**
 * The account's email reminder as Done and DeskDone show it. Both drawings render and the window shows
 * one of them, so they share one switch position and one hour: turning a tablet keeps what was changed.
 */
export function ReminderSettings({ enabled, hour, children }: { enabled: boolean; hour: number; children: ReactNode }) {
  const [on, toggle] = useReminderSetting(enabled);
  const [savedHour, setSavedHour] = useState(hour);
  return (
    <ReminderContext.Provider value={{ on, toggle, hour: savedHour, setHour: setSavedHour }}>
      {children}
    </ReminderContext.Provider>
  );
}

/**
 * The reminder row of Done and DeskDone: "Remind me at" with the time button, which opens the reminder
 * time dialog, and the switch, which flips at once and flips back when the setting does not save. The
 * dialog is rendered at the end of the screen root, where the artboards place their dialogs.
 */
export function ReminderRow({ className, center }: { className: string; center: boolean }) {
  const reminder = useContext(ReminderContext);
  const [dialogRoot, setDialogRoot] = useState<Element | null>(null);
  if (!reminder) throw new Error("ReminderRow must be used within ReminderSettings");
  const { on, toggle, hour, setHour } = reminder;

  return (
    <div className={className}>
      <p className="row" style={{ "--gap": "10px" }}>
        <BellIcon />
        {"Remind me at "}
        <button
          className="btn btn-line btn-sm dn-time"
          type="button"
          aria-haspopup="dialog"
          aria-label={reminderTimeLabel(hour)}
          onClick={(event) => setDialogRoot(event.currentTarget.closest(".s30"))}
        >
          {reminderTime(hour)}
          <ChevronDownIcon className="is-s" />
        </button>
      </p>
      <button className="dn-switch" type="button" role="switch" aria-checked={on} aria-label="Email reminder" onClick={() => void toggle()}>
        <Switch on={on} />
      </button>
      {dialogRoot && createPortal(
        <ReminderTimeDialog
          hour={hour}
          center={center}
          onClose={() => setDialogRoot(null)}
          onSaved={(saved) => {
            setHour(saved);
            setDialogRoot(null);
          }}
        />,
        dialogRoot,
      )}
    </div>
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
