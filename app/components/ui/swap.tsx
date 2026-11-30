import type { CSSProperties, ReactNode } from "react";

/**
 * Two values that swap in place, such as a yearly and a monthly price. Both faces share one grid
 * cell; the face going out slides away (the first up, the second down) and fades, and is hidden
 * from assistive technology.
 */
export function Swap({
  as: Tag = "span",
  className,
  style,
  showFirst,
  first,
  second,
}: {
  as?: "p" | "span";
  /** Classes before "swap", such as "muted" or "display w-price". */
  className?: string;
  style?: CSSProperties;
  showFirst: boolean;
  first: ReactNode;
  second: ReactNode;
}) {
  return (
    <Tag className={className ? `${className} swap` : "swap"} style={style}>
      <span className={showFirst ? undefined : "is-out is-up"} aria-hidden={!showFirst}>
        {first}
      </span>
      <span className={showFirst ? "is-out is-down" : undefined} aria-hidden={showFirst}>
        {second}
      </span>
    </Tag>
  );
}
