"use client";

import Link from "./ui/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type MouseEvent } from "react";
import { ErrorLine } from "./ui/error-line";
import { SignOutIcon } from "./ui/icons";
import { Switch } from "./ui/switch";
import { openPolarPortal } from "./pro-billing";
import { PRO_AFTER_PORTAL_FAILURE } from "./pro-view";
import { clearAllKept, deviceStorage } from "./session-prep-draft";

// The line above "Sign out" when the session could not be ended; the no-break space keeps "Please retry." on one line.
const NOT_SIGNED_OUT = "Couldn’t sign out. Please retry.";

/** The reminder switch. The screen holds the setting, so both sizes of Me show the same position. */
export function MeReminderSwitch({ on, onToggle }: { on: boolean; onToggle: () => void }) {
  return (
    <button className="me-switch" type="button" role="switch" aria-checked={on} aria-label="Email reminder" onClick={onToggle}>
      <Switch on={on} />
    </button>
  );
}

/**
 * "Manage". The artboard links it to Pro; an account with a Polar customer opens the Polar customer
 * portal instead. When the portal cannot be opened, Pro opens with ProError's line, once.
 */
export function MeManageLink({ portal }: { portal: boolean }) {
  const router = useRouter();
  const opening = useRef(false);
  // Shown from the tap until the next page is in: the portal, or Pro when the portal could not open.
  const [busy, setBusy] = useState(false);
  // A portal that fails after the person has left Me must not pull them to Pro.
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  async function openPortal(event: MouseEvent<HTMLAnchorElement>) {
    // A click that asks for a new tab or window keeps the link's own behaviour.
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (opening.current) return;
    opening.current = true;
    setBusy(true);
    if (!(await openPolarPortal())) {
      opening.current = false;
      if (mounted.current) router.push(PRO_AFTER_PORTAL_FAILURE);
    }
  }

  return (
    <Link
      className="btn btn-quiet btn-sm me-act"
      href="/pro"
      aria-busy={busy || undefined}
      onClick={portal ? (event) => void openPortal(event) : undefined}
    >
      Manage
    </Link>
  );
}

/**
 * "Sign out": ends the session, then opens the home page. A full-width button on the phone, its own width
 * on a large screen. When the session could not be ended, the app's error line shows right above it until
 * the next try.
 */
export function MeSignOut({ className }: { className: string }) {
  const signingOut = useRef(false);
  // Shown from the tap until the home page is in, or until the try fails.
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function signOut() {
    if (signingOut.current) return;
    signingOut.current = true;
    setBusy(true);
    setFailed(false);
    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });
      if (!response.ok) throw new Error(`The sign-out route answered ${response.status}`);
      // Drafts and proposals kept for Prep stay only while signed in, so a shared device keeps no script.
      clearAllKept(deviceStorage());
      window.location.assign("/");
    } catch (error) {
      // Leaving the page would look like a sign-out while the session is still open.
      console.error("Could not sign out", error);
      signingOut.current = false;
      setBusy(false);
      setFailed(true);
    }
  }

  return (
    <>
      {failed && <ErrorLine>{NOT_SIGNED_OUT}</ErrorLine>}
      <button className={className} type="button" aria-busy={busy || undefined} onClick={() => void signOut()}>
        <SignOutIcon />
        Sign out
      </button>
    </>
  );
}
