import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

/** The Library's screen is removed (owner, 2026-11-30); every take of a journey is under Journeys. */
export default function LibraryRedirect() {
  redirect("/journeys");
}
