"use client";

import Link from "next/link";
import { useSession } from "../app-providers";

/**
 * The Pro chip of the app bar and the top bar, linking to the membership screen. A Free member's bar
 * has no chip (MainFree, DeskTodayFree, MeFree, DeskMeFree).
 */
export function ProChip() {
  const { isPro } = useSession();
  if (!isPro) return null;
  return (
    <Link className="chip chip-ink" href="/pro">
      Pro
    </Link>
  );
}
