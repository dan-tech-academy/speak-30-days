/* Icons of the previous design, kept only for screens that are not ported yet. Ported screens use
   the canvas icon set in ./ui/icons.tsx; delete this file with its last caller. */
import type { ReactNode } from "react";

type IconProps = { size?: number; className?: string };

function Svg({ size = 20, className, children }: IconProps & { children: ReactNode }) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </svg>
  );
}

export function FlameIcon({ size = 22, className }: IconProps) {
  return <Svg size={size} className={className}>
    <path d="M12 22a7 7 0 0 0 7-7c0-4-3-6-3-10-2 1-3 3-3 5-2-1-3-3-3-5-1 3-5 6-5 10a7 7 0 0 0 7 7Z" />
    <path d="M12 22a3 3 0 0 0 3-3c0-2-2-3-2-5-2 1-4 3-4 5a3 3 0 0 0 3 3Z" />
  </Svg>;
}

export function MicrophoneIcon({ size = 18, className }: IconProps) {
  return <Svg size={size} className={className}>
    <rect x="9" y="3" width="6" height="12" rx="3" />
    <path d="M5 11a7 7 0 0 0 14 0M12 18v3m-4 0h8" />
  </Svg>;
}

export function CameraIcon({ size = 18, className }: IconProps) {
  return <Svg size={size} className={className}>
    <rect x="3" y="6" width="12" height="12" rx="2" />
    <path d="m15 10 6-3v10l-6-3z" />
  </Svg>;
}

export function TimerIcon({ size = 16, className }: IconProps) {
  return <Svg size={size} className={className}>
    <circle cx="12" cy="14" r="8" />
    <path d="M12 10v4l3 2m-5-12h4m-2 0v2" />
  </Svg>;
}

export function CalendarIcon({ size = 20, className }: IconProps) {
  return <Svg size={size} className={className}>
    <rect x="3.5" y="5" width="17" height="15.5" rx="3" />
    <path d="M3.5 10h17M8 3v4m8-4v4m-7.5 7.5 2.2 2.2 4.3-4.3" />
  </Svg>;
}

export function ChartIcon({ size = 20, className }: IconProps) {
  return <Svg size={size} className={className}>
    <path d="M4 20V4m0 16h16" />
    <path d="m7.5 15 3.5-4 3 2.5L19.5 7" />
  </Svg>;
}

export function LibraryIcon({ size = 20, className }: IconProps) {
  return <Svg size={size} className={className}>
    <rect x="3.5" y="7" width="17" height="13" rx="3" />
    <path d="M6.5 4h11M10.5 11v5l4-2.5z" />
  </Svg>;
}

export function UserIcon({ size = 20, className }: IconProps) {
  return <Svg size={size} className={className}>
    <circle cx="12" cy="8.5" r="4" />
    <path d="M4.5 20.5c1.3-3.6 4.2-5.5 7.5-5.5s6.2 1.9 7.5 5.5" />
  </Svg>;
}

export function SparkleIcon({ size = 18, className }: IconProps) {
  return <Svg size={size} className={className}>
    <path d="M12 3.5 13.9 9a1.6 1.6 0 0 0 1.1 1.1L20.5 12l-5.5 1.9a1.6 1.6 0 0 0-1.1 1.1L12 20.5 10.1 15a1.6 1.6 0 0 0-1.1-1.1L3.5 12 9 10.1A1.6 1.6 0 0 0 10.1 9z" />
  </Svg>;
}

export function CheckIcon({ size = 18, className }: IconProps) {
  return <Svg size={size} className={className}><path d="m5 12.5 4.2 4.2L19 7" /></Svg>;
}

export function LockIcon({ size = 16, className }: IconProps) {
  return <Svg size={size} className={className}>
    <rect x="5" y="10.5" width="14" height="10" rx="2.5" />
    <path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" />
  </Svg>;
}

export function ArrowRightIcon({ size = 18, className }: IconProps) {
  return <Svg size={size} className={className}><path d="M5 12h14m-5-5 5 5-5 5" /></Svg>;
}

export function ArrowLeftIcon({ size = 18, className }: IconProps) {
  return <Svg size={size} className={className}><path d="M19 12H5m5-5-5 5 5 5" /></Svg>;
}

export function ChevronDownIcon({ size = 18, className }: IconProps) {
  return <Svg size={size} className={className}><path d="m6 9 6 6 6-6" /></Svg>;
}

export function ClockIcon({ size = 16, className }: IconProps) {
  return <Svg size={size} className={className}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 7.5V12l3 2" />
  </Svg>;
}

export function GlobeIcon({ size = 18, className }: IconProps) {
  return <Svg size={size} className={className}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M3.5 12h17M12 3.5c2.4 2.3 3.6 5.1 3.6 8.5s-1.2 6.2-3.6 8.5c-2.4-2.3-3.6-5.1-3.6-8.5s1.2-6.2 3.6-8.5Z" />
  </Svg>;
}

export function LogoutIcon({ size = 18, className }: IconProps) {
  return <Svg size={size} className={className}>
    <path d="M14 4.5h3.5a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H14M10 16l-4-4 4-4m-4 4h11" />
  </Svg>;
}

export function BellIcon({ size = 18, className }: IconProps) {
  return <Svg size={size} className={className}>
    <path d="M6.5 16.5V11a5.5 5.5 0 0 1 11 0v5.5l1.5 1.5H5z" />
    <path d="M10 20.5a2.2 2.2 0 0 0 4 0" />
  </Svg>;
}

export function TrophyIcon({ size = 20, className }: IconProps) {
  return <Svg size={size} className={className}>
    <path d="M8 4.5h8v4.5a4 4 0 0 1-8 0zM8 6.5H4.5a3 3 0 0 0 3.5 4M16 6.5h3.5a3 3 0 0 1-3.5 4M12 13v3.5m-3.5 4h7l-.8-4h-5.4z" />
  </Svg>;
}

export function ShieldIcon({ size = 20, className }: IconProps) {
  return <Svg size={size} className={className}>
    <path d="M12 3.5 19 6v5.5c0 4.3-2.9 7.6-7 9-4.1-1.4-7-4.7-7-9V6z" />
    <path d="m8.8 12.2 2.2 2.2 4.2-4.4" />
  </Svg>;
}

export function ScrollTextIcon({ size = 20, className }: IconProps) {
  return <Svg size={size} className={className}>
    <rect x="4.5" y="3.5" width="15" height="17" rx="3" />
    <path d="M8 8h8M8 11.5h8M8 15h5" />
  </Svg>;
}

export function WaveIcon({ size = 20, className }: IconProps) {
  return <Svg size={size} className={className}>
    <path d="M3.5 12h1.5M7.5 8v8M11 5v14M14.5 8.5v7M18 10.5v3M20.5 12h0" />
  </Svg>;
}

export function TargetIcon({ size = 20, className }: IconProps) {
  return <Svg size={size} className={className}>
    <circle cx="12" cy="12" r="8.5" />
    <circle cx="12" cy="12" r="4.5" />
    <circle cx="12" cy="12" r=".8" />
  </Svg>;
}

export function RefreshIcon({ size = 16, className }: IconProps) {
  return <Svg size={size} className={className}>
    <path d="M19.5 11a7.5 7.5 0 0 0-13.4-4.2L4.5 8.5M4.5 4v4.5H9M4.5 13a7.5 7.5 0 0 0 13.4 4.2l1.6-1.7M19.5 20v-4.5H15" />
  </Svg>;
}

export function PlayIcon({ size = 18, className }: IconProps) {
  return <Svg size={size} className={className}><path d="M8 5.5v13l10.5-6.5z" /></Svg>;
}

export function CopyIcon({ size = 16, className }: IconProps) {
  return <Svg size={size} className={className}>
    <rect x="8.5" y="8.5" width="11" height="11" rx="2.5" />
    <path d="M15.5 8.5V6.5a2 2 0 0 0-2-2h-7a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h2" />
  </Svg>;
}

export function DownloadIcon({ size = 16, className }: IconProps) {
  return <Svg size={size} className={className}><path d="M12 4v11m-4.5-4.5L12 15l4.5-4.5M5 19.5h14" /></Svg>;
}

export function QuoteIcon({ size = 20, className }: IconProps) {
  return <Svg size={size} className={className}>
    <path d="M9.5 7.5h-3a2 2 0 0 0-2 2v3h5v-5Zm0 5c0 2.2-1 3.6-3 4.5M19.5 7.5h-3a2 2 0 0 0-2 2v3h5v-5Zm0 5c0 2.2-1 3.6-3 4.5" />
  </Svg>;
}
