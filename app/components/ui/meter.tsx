import type { CSSProperties } from "react";

/** Keeps a fill inside its track; a value that is not a number draws an empty track. */
function fillPercent(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(100, Math.max(0, value));
}

/**
 * A meter track with its fill. `value` is the filled share in percent, written as given, so
 * round it as the artboard does ("26.67", "73.3").
 * Accessibility follows the artboards: with `progress` and `label` a progress bar, with `label`
 * alone an image, with `hidden` hidden, otherwise no role (when the text beside it says it all).
 */
export function Meter({
  value,
  as: Tag = "div",
  className,
  style,
  fillStyle,
  label,
  progress,
  hidden,
}: {
  value: number;
  as?: "div" | "span";
  /** Classes besides "meter", such as "grow", or "over" on the camera. */
  className?: string;
  style?: CSSProperties;
  /** Extra style of the fill, such as `minWidth` or a background on the camera. */
  fillStyle?: CSSProperties;
  label?: string;
  progress?: { now: number; max: number };
  hidden?: boolean;
}) {
  const classes = className ? `meter ${className}` : "meter";
  const fill = <i style={{ width: `${fillPercent(value)}%`, ...fillStyle }}></i>;
  if (label !== undefined && progress) {
    return (
      <Tag
        className={classes}
        style={style}
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={progress.max}
        aria-valuenow={progress.now}
      >
        {fill}
      </Tag>
    );
  }
  if (label !== undefined) {
    return (
      <Tag className={classes} style={style} role="img" aria-label={label}>
        {fill}
      </Tag>
    );
  }
  return (
    <Tag className={classes} style={style} aria-hidden={hidden ? true : undefined}>
      {fill}
    </Tag>
  );
}
