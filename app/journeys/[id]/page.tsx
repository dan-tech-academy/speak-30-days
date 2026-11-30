import { notFound } from "next/navigation";
import { requireCurrentUser } from "@/lib/server";
import { loadJourneyScreens } from "../../components/journeys-data";
import { DeskJourneyScreen } from "../../components/journeys-desk";
import { JourneyPlanScreen } from "../../components/journeys-plan";

export const dynamic = "force-dynamic";

/** Journey: the plan of one journey on a phone; the Journeys page with this journey selected on a large screen. */
export default async function JourneyPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireCurrentUser(`/journeys/${encodeURIComponent(id)}`);
  const screens = await loadJourneyScreens(user, id);
  if (!screens) notFound();
  return (
    <>
      <JourneyPlanScreen view={screens.plan} />
      <DeskJourneyScreen list={screens.list} screens={screens} view="" afterDelete="list" />
    </>
  );
}
