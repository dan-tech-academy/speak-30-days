import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";

export type ChipTone = "ink" | "accent" | "signal" | "over";

/** A chip: tonal by default, or ink, accent, signal (recording) or over (on the camera). A link when it has an `href`. */
export function Chip({
  tone,
  href,
  className,
  style,
  children,
}: {
  tone?: ChipTone;
  href?: string;
  /** Classes after the chip classes, such as "over" or a screen's own class. */
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
}) {
  const classes = ["chip", tone && `chip-${tone}`, className].filter(Boolean).join(" ");
  if (href !== undefined) {
    return (
      <Link className={classes} href={href} style={style}>
        {children}
      </Link>
    );
  }
  return (
    <span className={classes} style={style}>
      {children}
    </span>
  );
}

export { ProChip } from "./pro-chip";
