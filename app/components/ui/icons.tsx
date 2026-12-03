import type { CSSProperties, ReactNode } from "react";

/* The icons drawn on the canvas artboards, with their paths copied unchanged. Each renders
   `<svg class="ic …" viewBox="0 0 24 24">`; size and tone come from the kit classes
   ("is-s", "is-l", "faint") passed in `className`. */

export type IconProps = {
  /** Classes after `ic`, as on the artboards: "is-s", "is-l", "faint", or a screen's own class. */
  className?: string;
  style?: CSSProperties;
  /** Accessible name. With it the icon is `role="img"`; without it the icon is hidden from assistive technology. */
  label?: string;
};

function Icon({ className, style, label, filled, children }: IconProps & { filled?: boolean; children: ReactNode }) {
  const classes = ["ic", className, filled ? "is-fill" : undefined].filter(Boolean).join(" ");
  if (label) {
    return (
      <svg className={classes} viewBox="0 0 24 24" role="img" aria-label={label} style={style}>
        {children}
      </svg>
    );
  }
  return (
    <svg className={classes} viewBox="0 0 24 24" aria-hidden="true" style={style}>
      {children}
    </svg>
  );
}

/** Today tab. */
export function TodayIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <circle cx="12" cy="12" r="8.5"></circle>
      <circle cx="12" cy="12" r="3.5" fill="currentColor" stroke="none"></circle>
    </Icon>
  );
}

/** Journeys tab. */
export function JourneysIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <rect x="4" y="4" width="6.5" height="6.5" rx="1.8"></rect>
      <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.8"></rect>
      <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.8"></rect>
      <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.8"></rect>
    </Icon>
  );
}

/** Me tab. */
export function MeIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <circle cx="12" cy="8.5" r="3.5"></circle>
      <path d="M5 20c.8-3.6 3.5-5.5 7-5.5s6.2 1.9 7 5.5"></path>
    </Icon>
  );
}

/** The quiet three-dot button that opens a journey's options. */
export function MoreIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <circle cx="5" cy="12" r="1.7" fill="currentColor" stroke="none"></circle>
      <circle cx="12" cy="12" r="1.7" fill="currentColor" stroke="none"></circle>
      <circle cx="19" cy="12" r="1.7" fill="currentColor" stroke="none"></circle>
    </Icon>
  );
}

/** Back links of the session bar. */
export function ChevronLeftIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M15 6l-6 6 6 6"></path>
    </Icon>
  );
}

/** Rows that open another screen. */
export function ChevronRightIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M9 6l6 6-6 6"></path>
    </Icon>
  );
}

/** The last child of a fold's summary; the kit turns it when the fold opens. */
export function ChevronDownIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M6 9l6 6 6-6"></path>
    </Icon>
  );
}

/** Between two figures (the share card labels it "down to" or "up to"), and on today's row of a journey. */
export function ArrowRightIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M5 12h14M13 6l6 6-6 6"></path>
    </Icon>
  );
}

export function CheckIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M5 12.5l4.5 4.5L19 7.5"></path>
    </Icon>
  );
}

/** A day that has not opened yet; the artboards give it the label "Locked". */
export function LockIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <rect x="5" y="11" width="14" height="9" rx="2.5"></rect>
      <path d="M8 11V8a4 4 0 0 1 8 0v3"></path>
    </Icon>
  );
}

export function PlusIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M12 5v14M5 12h14"></path>
    </Icon>
  );
}

/** Play a take; a filled glyph. */
export function PlayIcon(props: IconProps) {
  return (
    <Icon {...props} filled>
      <path d="M8 5.5v13l11-6.5z"></path>
    </Icon>
  );
}

/** Pause the teleprompter text; a filled glyph. */
export function PauseIcon(props: IconProps) {
  return (
    <Icon {...props} filled>
      <rect x="6.5" y="5.5" width="4" height="13" rx="1.5"></rect>
      <rect x="13.5" y="5.5" width="4" height="13" rx="1.5"></rect>
    </Icon>
  );
}

/** Video recording mode. */
export function VideoIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <rect x="3" y="6.5" width="13" height="11" rx="3"></rect>
      <path d="M16 10.5l5-3v9l-5-3z"></path>
    </Icon>
  );
}

/** Audio-only recording mode and "Following your voice". */
export function MicIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <rect x="9" y="3" width="6" height="11" rx="3"></rect>
      <path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"></path>
    </Icon>
  );
}

/** "Rewrite" a script and "Retake". */
export function RefreshIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M19 12a7 7 0 1 1-2.1-5M19 4.5V8h-3.5"></path>
    </Icon>
  );
}

/** Leave the studio. */
export function CloseIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M6 6l12 12M18 6L6 18"></path>
    </Icon>
  );
}

/** Teleprompter settings. */
export function SettingsIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M4 7h9M19 7h1M4 17h3M13 17h7"></path>
      <circle cx="16" cy="7" r="2.5"></circle>
      <circle cx="10" cy="17" r="2.5"></circle>
    </Icon>
  );
}

/** Level bars, beside what the AI coach measures. */
export function WaveIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M4 11v2M8 8v8M12 4.5v15M16 8v8M20 11v2"></path>
    </Icon>
  );
}

/** Reminders. */
export function BellIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15z"></path>
      <path d="M10 20.5a2 2 0 0 0 4 0"></path>
    </Icon>
  );
}

export function ClockIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <circle cx="12" cy="12" r="8.5"></circle>
      <path d="M12 7.5V12l3 2"></path>
    </Icon>
  );
}

export function ShareIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M12 15V4M8 8l4-4 4 4M5 13v6h14v-6"></path>
    </Icon>
  );
}

export function DownloadIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M12 4v11M7 11l5 5 5-5M5 20h14"></path>
    </Icon>
  );
}

/** Copy the transfer note. */
export function CopyIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <rect x="8.5" y="8.5" width="11" height="11" rx="2.5"></rect>
      <path d="M15.5 8.5V6.5a2 2 0 0 0-2-2h-7a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h2"></path>
    </Icon>
  );
}

export function SignOutIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M14 5H6.5A1.5 1.5 0 0 0 5 6.500v11A1.5 1.5 0 0 0 6.5 19H14M10 12h10M16.5 8.500L20 12l-3.5 3.5"></path>
    </Icon>
  );
}

/** Script language, in the kit's list sample. */
export function GlobeIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <circle cx="12" cy="12" r="8.5"></circle>
      <path d="M3.5 12h17M12 3.5c2.6 2.6 2.6 14.4 0 17M12 3.5c-2.6 2.6-2.6 14.4 0 17"></path>
    </Icon>
  );
}

/** Privacy, in the kit's list sample. */
export function ShieldIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M12 3.5l7 2.5v5.5c0 4.2-2.8 7.4-7 9-4.2-1.6-7-4.8-7-9V6z"></path>
    </Icon>
  );
}

/** A camera crossed out: StudioBlocked and DeskStudioBlocked. */
export function CameraOffIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <rect x="3" y="6.5" width="13" height="11" rx="3"></rect>
      <path d="M16 10.5l5-3v9l-5-3z"></path>
      <path d="M3 3.5l18 17"></path>
    </Icon>
  );
}

/** The alert of the neutral notice tile, drawn in ink, never red: ReviewSaveFailed and ReviewStorageFull. */
export function AlertIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <circle cx="12" cy="12" r="8.5"></circle>
      <path d="M12 7.5v5.5M12 16.3v.2"></path>
    </Icon>
  );
}

/** Edit, the pencil of the script tools (PrepScript). */
export function PencilIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M5 19h3.6L18.4 9.2a2 2 0 0 0 0-2.8l-.8-.8a2 2 0 0 0-2.8 0L5 15.4z"></path>
      <path d="M13.5 7.5l3 3"></path>
    </Icon>
  );
}

/** The AI coach's sparkle: Coach, "Review my script" and a request quoted (PrepScript). */
export function SparkleIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M10.5 4l1.6 4.4 4.4 1.6-4.4 1.6-1.6 4.4-1.6-4.4L4.5 10l4.4-1.6z"></path>
      <path d="M18 14.5l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"></path>
    </Icon>
  );
}

/** Send, the arrow up of the coach's request box (PrepScript). */
export function SendIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M12 19V5.5M6.5 11L12 5.5 17.5 11"></path>
    </Icon>
  );
}

/** Close of the coach's sheet, a lighter cross than Studio's (PrepScriptCoach). */
export function DismissIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M6.5 6.5l11 11M17.5 6.5l-11 11"></path>
    </Icon>
  );
}
