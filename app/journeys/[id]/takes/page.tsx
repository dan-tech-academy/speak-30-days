import { notFound } from "next/navigation";
import { requireCurrentUser } from "@/lib/server";
import { loadJourneyScreens } from "../../../components/journeys-data";
import { DeskJourneyScreen } from "../../../components/journeys-desk";
import { JourneyTakesScreen } from "../../../components/journeys-takes";

export const dynamic = "force-dynamic";

/** Takes: every take of one journey on a phone; the Journeys page with this journey selected on a large screen. */
export default async function JourneyTakesPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireCurrentUser(`/journeys/${encodeURIComponent(id)}/takes`);
  const screens = await loadJourneyScreens(user, id);
  if (!screens) notFound();
  return (
    <>
      <JourneyTakesScreen view={screens.takes} takes={screens.plan.takes} />
      <DeskJourneyScreen list={screens.list} screens={screens} view="/takes" afterDelete="list" />
    </>
  );
}
