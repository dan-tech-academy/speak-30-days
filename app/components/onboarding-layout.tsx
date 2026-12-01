"use client";

import Link from "./ui/link";
import { Fragment, useSyncExternalStore, type ReactNode } from "react";
import type { SetupBar } from "@/lib/onboarding-flow";
import { AppBar, Brand } from "./ui/app-bar";
import { ChevronLeftIcon } from "./ui/icons";
import { Rundown } from "./ui/rundown";
import { SessionBar } from "./ui/session-bar";

/** Where "‹ Today" leads from a later journey's setup. */
const TODAY = "/today";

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
 * The phone bar of journey setup and its steps: the brand and the step label. On a later journey's
 * goal and setup, "‹ Today" takes the brand's place, as Prep's session bar draws it.
 */
export function SetupPhoneTop({ bar }: { bar: SetupBar }) {
  return (
    <>
      {bar.back ? (
        <SessionBar backHref={TODAY} backLabel="Today" label={bar.label ?? undefined} />
      ) : (
        <AppBar>{bar.label ? <span className="label">{bar.label}</span> : null}</AppBar>
      )}
      <Rundown steps={bar.steps} current={bar.current} label={bar.name} />
    </>
  );
}

/**
 * The large-screen bar of journey setup: the brand, the steps and the step label. On a later journey's
 * goal and setup, "‹ Today" takes the brand's place; the device check keeps the label's place empty.
 */
export function SetupTop({ bar }: { bar: SetupBar }) {
  return (
    <header className="ob-top">
      {bar.back ? (
        <Link className="btn btn-quiet btn-sm" href={TODAY}><ChevronLeftIcon className="is-s" />Today</Link>
      ) : (
        <Brand />
      )}
      <Rundown steps={bar.steps} current={bar.current} label={bar.name} />
      {bar.label ? <span className="label ob-step">{bar.label}</span> : <span className="ob-step" aria-hidden="true"></span>}
    </header>
  );
}
