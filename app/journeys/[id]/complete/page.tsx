import { notFound, redirect } from "next/navigation";
import { listJourneys, loadComplete } from "@/lib/journeys";
import { findJourney, requireCurrentUser } from "@/lib/server";
import { CompleteScreen, DeskCompleteScreen, type ShareSheetProps } from "../../../components/journeys-complete";
import { Celebrate } from "../../../components/celebrate";
import { shareCardDescription, shareCardFileName, shareCardOf } from "../../../components/journeys-share";
import { ShareCardScreen } from "../../../components/journeys-share-card";
import { journeyHref, newJourneyHref } from "../../../components/journeys-text";

export const dynamic = "force-dynamic";

/**
 * Complete: a finished journey, on the phone (Complete) and from 900px (DeskComplete). "Make a share
 * card" opens the card's sheet over it. A journey still running opens its plan instead.
 */
export default async function CompletePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireCurrentUser(`/journeys/${encodeURIComponent(id)}/complete`);
  const [view, list] = await Promise.all([loadComplete(user, id), listJourneys(user)]);
  if (!view) {
    if (await findJourney(user.id, id)) redirect(journeyHref(id));
    notFound();
  }
  const card = shareCardOf(view);
  const share: ShareSheetProps = {
    card: <ShareCardScreen view={card} />,
    description: shareCardDescription(card),
    fileName: shareCardFileName(view.journey.name),
  };
  const newHref = newJourneyHref(list.can_start_journey);
  return (
    <>
      <CompleteScreen view={view} newHref={newHref} share={share} />
      <DeskCompleteScreen view={view} newHref={newHref} share={share} />
      {/* The journey is finished: one short burst, bigger than a day's, over whichever layout the window shows. */}
      <Celebrate pieces={90} />
    </>
  );
}
