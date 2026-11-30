import { redirect } from "next/navigation";
import { currentJourney, requireCurrentUser } from "@/lib/server";

export const dynamic = "force-dynamic";

/** The old recorder (`/record?day=9&kind=video`): the same day of the most recent running journey, or Today. */
export default async function OldRecordPage({ searchParams }: { searchParams: Promise<{ day?: string; kind?: string }> }) {
  const query = await searchParams;
  const dayNumber = Number(query.day);
  const kind = query.kind === "audio" ? "audio" : "video";
  const user = await requireCurrentUser(`/record?day=${encodeURIComponent(query.day ?? "")}&kind=${kind}`);
  const journey = await currentJourney(user.id);
  if (!journey || !Number.isInteger(dayNumber) || dayNumber < 1 || dayNumber > journey.days) redirect("/today");
  redirect(`/journeys/${journey.id}/day/${dayNumber}/record?kind=${kind}`);
}
