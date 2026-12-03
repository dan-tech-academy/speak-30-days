import { notFound, redirect } from "next/navigation";
import { loadDay } from "@/lib/journeys";
import { requireCurrentUser } from "@/lib/server";
import { Recorder } from "@/app/components/recorder";

export const dynamic = "force-dynamic";

/** Record (Studio or DeskStudio) and Review (Review or DeskReview): one take of a day of a journey. */
export default async function RecordPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; n: string }>;
  searchParams: Promise<{ kind?: string }>;
}) {
  const [{ id, n }, query] = await Promise.all([params, searchParams]);
  const kind = query.kind === "audio" ? "audio" : "video";
  const user = await requireCurrentUser(`/journeys/${id}/day/${n}/record?kind=${kind}`);
  const dayNumber = Number(n);
  const view = await loadDay(user, id, dayNumber);
  if (!view) notFound();
  // On Free, a day that has not opened cannot be recorded; its Prep says when it opens. Pro records any day.
  if (!view.day.recordable) redirect(`/journeys/${id}/day/${view.day.day_number}/prep`);
  return (
    <Recorder
      key={`${id}-${dayNumber}-${kind}`}
      journeyId={view.journey.id}
      dayNumber={view.day.day_number}
      takeNumber={view.takes.length + 1}
      takeSeconds={view.journey.take_seconds}
      language={view.journey.language}
      initialScript={view.day.script}
      kind={kind}
      isPro={view.is_pro}
    />
  );
}
