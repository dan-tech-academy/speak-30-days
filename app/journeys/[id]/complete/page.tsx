import { notFound, redirect } from "next/navigation";
import { listJourneys, loadComplete } from "@/lib/journeys";
import { findJourney, requireCurrentUser } from "@/lib/server";
import { CompleteScreen } from "../../../components/journeys-complete";
import { journeyHref, newJourneyHref } from "../../../components/journeys-text";

export const dynamic = "force-dynamic";

/** Complete: a finished journey. A journey still running opens its plan instead. */
export default async function CompletePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireCurrentUser(`/journeys/${encodeURIComponent(id)}/complete`);
  const [view, list] = await Promise.all([loadComplete(user, id), listJourneys(user)]);
  if (!view) {
    if (await findJourney(user.id, id)) redirect(journeyHref(id));
    notFound();
  }
  return <CompleteScreen view={view} newHref={newJourneyHref(list.can_start_journey)} shareHref={`${journeyHref(id)}/share-card`} />;
}
