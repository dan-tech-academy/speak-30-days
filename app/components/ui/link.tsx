"use client";

import NextLink, { useLinkStatus } from "next/link";
import { useEffect, useRef, type ComponentProps, type RefObject } from "react";

/**
 * The app's link: next/link that marks its anchor `data-pending` while the page it opens is on its way.
 * The motion layer keeps the press visible on a tile, a row or a tab, and shows the activity indicator on
 * a button, until the next screen is in, so a tap on a server-rendered page never looks ignored.
 */
export default function Link({ children, ...props }: ComponentProps<typeof NextLink>) {
  const anchor = useRef<HTMLAnchorElement>(null);
  return (
    <NextLink ref={anchor} {...props}>
      <PendingMark anchor={anchor} />
      {children}
    </NextLink>
  );
}

/** Reads the enclosing link's navigation state and mirrors it on the anchor; draws nothing. */
function PendingMark({ anchor }: { anchor: RefObject<HTMLAnchorElement | null> }) {
  const { pending } = useLinkStatus();
  useEffect(() => {
    anchor.current?.toggleAttribute("data-pending", pending);
  }, [anchor, pending]);
  return null;
}
