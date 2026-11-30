import type { CSSProperties } from "react";

/**
 * Icons the recording boards draw that the shared set (ui/icons.tsx) does not have yet, with the same
 * markup: decorative, so hidden from assistive technology.
 */
type IconProps = { className?: string; style?: CSSProperties };

function classes(className?: string): string {
  return className ? `ic ${className}` : "ic";
}

/** A camera crossed out: StudioBlocked and DeskStudioBlocked. */
export function CameraOffIcon({ className, style }: IconProps) {
  return (
    <svg className={classes(className)} style={style} viewBox="0 0 24 24" aria-hidden="true">
      <rect x="3" y="6.5" width="13" height="11" rx="3"></rect>
      <path d="M16 10.5l5-3v9l-5-3z"></path>
      <path d="M3 3.5l18 17"></path>
    </svg>
  );
}

/** The alert in the neutral notice tile, drawn in ink, never red: ReviewSaveFailed and ReviewStorageFull. */
export function AlertIcon({ className, style }: IconProps) {
  return (
    <svg className={classes(className)} style={style} viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="8.5"></circle>
      <path d="M12 7.5v5.5M12 16.3v.2"></path>
    </svg>
  );
}
