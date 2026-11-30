"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, type MouseEvent } from "react";
import { SignOutIcon } from "./ui/icons";
import { Switch } from "./ui/switch";
import { openPolarPortal } from "./pro-billing";
import { useReminderSetting } from "./use-reminder-setting";

/** The reminder switch. It turns the daily email on or off at once; a save that fails turns it back. */
export function MeReminderSwitch({ initialOn }: { initialOn: boolean }) {
  const [on, toggle] = useReminderSetting(initialOn);

  return (
    <button
      className="me-switch"
      type="button"
      role="switch"
      aria-checked={on}
      aria-label="Email reminder"
      onClick={() => void toggle()}
    >
      <Switch on={on} />
    </button>
  );
}

/**
 * "Manage". The artboard links it to Pro; an account with a Polar customer opens the Polar customer
 * portal instead, and goes to Pro when the portal cannot be opened.
 */
export function MeManageLink({ portal }: { portal: boolean }) {
  const router = useRouter();
  const opening = useRef(false);

  async function openPortal(event: MouseEvent<HTMLAnchorElement>) {
    // A click that asks for a new tab or window keeps the link's own behaviour.
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (opening.current) return;
    opening.current = true;
    if (!(await openPolarPortal())) {
      opening.current = false;
      router.push("/pro");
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

/** "Sign out": ends the session, then opens the home page. */
export function MeSignOut() {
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
    <button className="btn btn-block me-out" type="button" onClick={() => void signOut()}>
      <SignOutIcon />
      Sign out
    </button>
  );
}
