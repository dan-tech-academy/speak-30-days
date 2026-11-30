import { redirect } from "next/navigation";
import { loadToday } from "@/lib/journeys";
import { findJourney, requireCurrentUser } from "@/lib/server";
import { Today } from "../components/today";

export const dynamic = "force-dynamic";

export default async function TodayPage({ searchParams }: { searchParams: Promise<{ done?: string | string[] }> }) {
  const [user, query] = await Promise.all([requireCurrentUser("/today"), searchParams]);
  const view = await loadToday(user);
  // Someone who left onboarding before it wrote their profile and first journey continues it.
  if (view.name === null && view.journeys.length === 0) redirect("/onboarding/goal");
  const done = Array.isArray(query.done) ? query.done[0] : query.done;
  if (done && !view.journeys.some((journey) => journey.id === done)) {
    // The take of the last day finished the journey: it has left Today, and its own screen celebrates it.
    const journey = await findJourney(user.id, done);
    if (journey?.status === "finished") redirect(`/journeys/${encodeURIComponent(journey.id)}/complete`);
  }
  return <Today view={view} doneJourneyId={done} />;
}
