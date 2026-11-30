import { redirect } from "next/navigation";
import { currentJourney, requireCurrentUser } from "@/lib/server";
import { journeyHref } from "../components/journeys-text";

export const dynamic = "force-dynamic";

/** The old progress page: the Progress of the most recently started running journey, or Journeys when none runs. */
export default async function ProgressRedirect() {
  const user = await requireCurrentUser("/progress");
  const journey = await currentJourney(user.id);
  redirect(journey ? journeyHref(journey.id, "/progress") : "/journeys");
}
