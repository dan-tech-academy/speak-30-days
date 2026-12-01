"use client";

import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import Link from "./link";

export type SegOption<T extends string> = {
  value: T;
  label: ReactNode;
  /** Makes the option a link that marks itself `aria-current="page"` when chosen, as the journey views do. */
  href?: string;
};

/**
 * Where each switch of links last stood, by the switch's name. Each of its options opens another page, so
 * the switch is drawn anew on every page; the new one starts its thumb where the last one left it and
 * slides on from there. Written only in the browser.
 */
const lastStops = new Map<string, number>();

/**
 * The segmented switch. Options are buttons with `aria-pressed`, or links when they carry an
 * `href`. A thumb slides to the chosen option: "2-3" for two options of unequal width, and by default
 * "2" or "3" for two or three equal ones.
 */
export function Seg<T extends string>({
  options,
  value,
  onChange,
  slide,
  label,
  labelledBy,
  style,
}: {
  options: ReadonlyArray<SegOption<T>>;
  value: T;
  onChange?: (value: T) => void;
  slide?: "2-3" | "2" | "3";
  /** Accessible name of the group; use `labelledBy` when a visible label names it. */
  label?: string;
  labelledBy?: string;
  style?: CSSProperties;
}) {
  const at = options.findIndex((option) => option.value === value);
  const layout = slide ?? (options.length === 2 ? "2" : options.length === 3 ? "3" : undefined);
  const stopKey = options.some((option) => option.href !== undefined) ? (label ?? labelledBy ?? "") : null;
  const [stop, setStop] = useState(() => (stopKey === null ? at : (lastStops.get(stopKey) ?? at)));

  useEffect(() => {
    if (stopKey === null) return undefined;
    lastStops.set(stopKey, at);
    // A frame later, so the thumb is drawn where it was before it moves.
    const frame = requestAnimationFrame(() => setStop(at));
    return () => cancelAnimationFrame(frame);
  }, [stopKey, at]);

  const position = stopKey === null ? at : stop;
  // A value outside the options leaves the thumb out rather than placing it under a wrong option.
  const showThumb = layout !== undefined && at >= 0 && position >= 0;
  const className = ["seg", layout && `is-slide is-${layout}`, showThumb && `at-${position}`].filter(Boolean).join(" ");
  return (
    <div className={className} role="group" aria-label={label} aria-labelledby={labelledBy} style={style}>
      {showThumb && <span className="seg-thumb" aria-hidden="true"></span>}
      {options.map((option) => {
        const isOn = option.value === value;
        if (option.href !== undefined) {
          return (
            <Link
              key={option.value}
              className={isOn ? "is-on" : undefined}
              href={option.href}
              aria-current={isOn ? "page" : undefined}
            >
              {option.label}
            </Link>
          );
        }
        return (
          <button
            key={option.value}
            className={isOn ? "is-on" : undefined}
            type="button"
            aria-pressed={isOn}
            onClick={onChange ? () => onChange(option.value) : undefined}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
