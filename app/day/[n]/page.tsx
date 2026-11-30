import { redirect } from "next/navigation";
import { currentJourney, requireCurrentUser } from "@/lib/server";

export const dynamic = "force-dynamic";

/** The old day page: the same day of the most recent running journey, or Today when none runs. */
export default async function OldDayPage({ params }: { params: Promise<{ n: string }> }) {
  const { n } = await params;
  const user = await requireCurrentUser(`/day/${n}`);
  const dayNumber = Number(n);
  const journey = await currentJourney(user.id);
  if (!journey || !Number.isInteger(dayNumber) || dayNumber < 1 || dayNumber > journey.days) redirect("/today");
  redirect(`/journeys/${journey.id}/day/${dayNumber}`);
}
