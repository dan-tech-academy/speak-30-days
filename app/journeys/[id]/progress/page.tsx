import { notFound } from "next/navigation";
import { requireCurrentUser } from "@/lib/server";
import { loadJourneyScreens } from "../../../components/journeys-data";
import { DeskJourneyScreen } from "../../../components/journeys-desk";
import { JourneyProgressScreen } from "../../../components/journeys-progress";

export const dynamic = "force-dynamic";

/** Progress: the charts of one journey on a phone; the Journeys page with this journey selected on a large screen. */
export default async function JourneyProgressPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireCurrentUser(`/journeys/${encodeURIComponent(id)}/progress`);
  const screens = await loadJourneyScreens(user, id);
  if (!screens) notFound();
  return (
    <>
      <JourneyProgressScreen view={screens.progress} />
      <DeskJourneyScreen list={screens.list} screens={screens} view="/progress" afterDelete="list" />
    </>
  );
}
