import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

/** A new journey starts at its goal. */
export default function NewJourneyPage() {
  redirect("/journeys/new/goal");
}
