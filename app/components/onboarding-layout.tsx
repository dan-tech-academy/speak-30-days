"use client";

import { Fragment, useSyncExternalStore, type ReactNode } from "react";
import { Brand } from "./ui/app-bar";
import { Rundown, SETUP_STEPS } from "./ui/rundown";

/** Sign-in and journey setup take their large-screen boards from this width, as `only-desk` in app.css. */
const WIDE_QUERY = "(min-width: 900px)";

function subscribeToWidth(onChange: () => void) {
  const query = window.matchMedia(WIDE_QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

/** True on a large screen, false on a phone, null while the server renders (it cannot see the window). */
export function useWideLayout(): boolean | null {
  return useSyncExternalStore(subscribeToWidth, () => window.matchMedia(WIDE_QUERY).matches, () => null);
}

/**
 * A screen drawn for the phone and for large screens. While the width is unknown (the server's markup
 * and hydration) both markups render and CSS shows one (`only-phone`, `only-desk` on their roots); then
 * only the markup shown stays, so its ids, labels, focus and camera belong to one layout. The keys keep
 * that markup, and what was typed in it before the page became interactive.
 *
 * The screen calls `useWideLayout` itself, so it renders again when the layout changes and its callback
 * refs attach to the markup that stays. A ref object shared by both markups would be cleared when the
 * other markup goes; such screens use callback refs or find elements from an event instead.
 */
export function byWidth(wide: boolean | null, phone: ReactNode, desk: ReactNode): ReactNode {
  return [
    <Fragment key="phone">{wide === true ? null : phone}</Fragment>,
    <Fragment key="desk">{wide === false ? null : desk}</Fragment>,
  ];
}

/** `byWidth` for a screen without refs, such as one rendered on the server. */
export function PhoneOrDesk({ phone, desk }: { phone: ReactNode; desk: ReactNode }) {
  return byWidth(useWideLayout(), phone, desk);
}

/**
 * The large-screen bar of journey setup: the brand, the three steps centred between it and the step
 * label. `current` is the step in progress (3 marks them all done); the device check has no label.
 */
export function SetupTop({ current, label, step }: { current: number; label: string; step?: string }) {
  return (
    <header className="ob-top">
      <Brand />
      <Rundown steps={SETUP_STEPS} current={current} label={label} />
      {step ? <span className="label ob-step">{step}</span> : <span className="ob-step" aria-hidden="true"></span>}
    </header>
  );
}
