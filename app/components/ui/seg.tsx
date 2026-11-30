import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";

export type SegOption<T extends string> = {
  value: T;
  label: ReactNode;
  /** Makes the option a link that marks itself `aria-current="page"` when chosen, as the journey views do. */
  href?: string;
};

/**
 * The segmented switch. Options are buttons with `aria-pressed`, or links when they carry an
 * `href`. With `slide`, a thumb slides to the chosen option: "2-3" for two options of unequal
 * width, "3" for three equal ones.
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
  slide?: "2-3" | "3";
  /** Accessible name of the group; use `labelledBy` when a visible label names it. */
  label?: string;
  labelledBy?: string;
  style?: CSSProperties;
}) {
  const at = options.findIndex((option) => option.value === value);
  // A value outside the options leaves the thumb out rather than placing it under a wrong option.
  const showThumb = slide !== undefined && at >= 0;
  const className = ["seg", slide && `is-slide is-${slide}`, showThumb && `at-${at}`].filter(Boolean).join(" ");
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
