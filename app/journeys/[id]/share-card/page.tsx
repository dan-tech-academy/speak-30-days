import { notFound, redirect } from "next/navigation";
import { loadShareCard } from "@/lib/journeys";
import { findJourney, requireCurrentUser } from "@/lib/server";
import { ShareCardScreen } from "../../../components/journeys-share-card";
import { journeyHref } from "../../../components/journeys-text";

export const dynamic = "force-dynamic";

/** ShareCard: the card of a finished journey. A journey still running opens its plan instead. */
export default async function ShareCardPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireCurrentUser(`/journeys/${encodeURIComponent(id)}/share-card`);
  const view = await loadShareCard(user, id);
  if (!view) {
    if (await findJourney(user.id, id)) redirect(journeyHref(id));
    notFound();
  }
  return <ShareCardScreen view={view} />;
}
