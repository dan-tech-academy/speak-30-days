"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, type MouseEvent } from "react";
import { SignOutIcon } from "./ui/icons";
import { Switch } from "./ui/switch";
import { openPolarPortal } from "./pro-billing";
import { PRO_AFTER_PORTAL_FAILURE } from "./pro-view";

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
    if (!(await openPolarPortal())) {
      opening.current = false;
      if (mounted.current) router.push(PRO_AFTER_PORTAL_FAILURE);
    }
  }

  return (
    <Link
      className="btn btn-quiet btn-sm me-act"
      href="/pro"
      onClick={portal ? (event) => void openPortal(event) : undefined}
    >
      Manage
    </Link>
  );
}

/** "Sign out": ends the session, then opens the home page. A full-width button on the phone, its own width on a large screen. */
export function MeSignOut({ className }: { className: string }) {
  const signingOut = useRef(false);

  async function signOut() {
    if (signingOut.current) return;
    signingOut.current = true;
    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });
      if (!response.ok) throw new Error(`The sign-out route answered ${response.status}`);
      window.location.assign("/");
    } catch (error) {
      // Leaving the page would look like a sign-out while the session is still open.
      console.error("Could not sign out", error);
      signingOut.current = false;
    }
  }

  return (
    <button className={className} type="button" onClick={() => void signOut()}>
      <SignOutIcon />
      Sign out
    </button>
  );
}
