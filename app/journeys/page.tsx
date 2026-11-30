import { listJourneys, loadJourney, loadProgress, loadTakes } from "@/lib/journeys";
import { requireCurrentUser } from "@/lib/server";
import { DeskJourneyScreen } from "../components/journeys-desk";
import { JourneysListScreen } from "../components/journeys-list";

export const dynamic = "force-dynamic";

/** Journeys: the list on a phone; on a large screen the Journeys page with the first journey selected. */
export default async function JourneysPage() {
  const user = await requireCurrentUser("/journeys");
  const list = await listJourneys(user);
  const first = list.journeys[0];
  const [plan, progress, takes] = first
    ? await Promise.all([loadJourney(user, first.id), loadProgress(user, first.id), loadTakes(user, first.id)])
    : [null, null, null];
  const screens = plan && progress && takes ? { plan, progress, takes } : null;
  return (
    <>
      <JourneysListScreen view={list} />
      <DeskJourneyScreen list={list} screens={screens} view="" afterDelete="refresh" />
    </>
  );
}
