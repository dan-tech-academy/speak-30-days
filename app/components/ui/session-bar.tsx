import Link from "next/link";
import type { MouseEventHandler, ReactNode } from "react";
import { ChevronLeftIcon } from "./icons";

/**
 * The bar of a session or a sub-page: a quiet back link on the left, and on the right either a
 * label ("Day 9 of 30", "Day 9, take 1") or other content such as the three-dot button.
 */
export function SessionBar({
  backHref,
  backLabel,
  onBack,
  label,
  children,
}: {
  backHref: string;
  backLabel: string;
  /** Runs before the back link navigates; call `event.preventDefault()` to stay. */
  onBack?: MouseEventHandler<HTMLAnchorElement>;
  label?: string;
  children?: ReactNode;
}) {
  return (
    <header className="sessionbar">
      <Link className="btn btn-quiet btn-sm" href={backHref} onClick={onBack}>
        <ChevronLeftIcon className="is-s" />
        {backLabel}
      </Link>
      {label !== undefined && (
        <span className="label" style={{ paddingRight: "8px" }}>
          {label}
        </span>
      )}
      {children}
    </header>
  );
}
