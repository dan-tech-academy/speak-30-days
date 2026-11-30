import Link from "next/link";
import type { ReactNode } from "react";

/** The wordmark with the red tally. A link when `href` is given; plain text otherwise, as during onboarding. */
export function Brand({ href }: { href?: string }) {
  if (href === undefined) {
    return (
      <span className="brand">
        <span className="tally"></span>30speaks.app
      </span>
    );
  }
  return (
    <Link className="brand" href={href}>
      <span className="tally"></span>30speaks.app
    </Link>
  );
}

/**
 * The phone app bar: the brand on the left and an optional right side (the Pro chip, a step
 * label, a quiet button), as the artboards draw it.
 */
export function AppBar({ brandHref, children }: { brandHref?: string; children?: ReactNode }) {
  return (
    <header className="appbar">
      <Brand href={brandHref} />
      {children}
    </header>
  );
}
