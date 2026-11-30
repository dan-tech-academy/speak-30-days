import { notFound, redirect } from "next/navigation";
import { loadDay } from "@/lib/journeys";
import { requireCurrentUser } from "@/lib/server";
import { SessionPrep } from "@/app/components/session-prep";

export const dynamic = "force-dynamic";

/** Prep: the first step of a day's session. */
export default async function PrepPage({ params }: { params: Promise<{ id: string; n: string }> }) {
  const { id, n } = await params;
  const user = await requireCurrentUser(`/journeys/${id}/day/${n}/prep`);
  const view = await loadDay(user, id, Number(n));
  if (!view) notFound();
  // A day that has not opened cannot be prepared; its locked state is not drawn yet, so the plan shows it.
  if (view.day.availability === "locked") redirect(`/journeys/${id}`);
  return (
    <SessionPrep
      key={`${view.journey.id}-${view.day.day_number}`}
      journeyId={view.journey.id}
      dayNumber={view.day.day_number}
      days={view.journey.days}
      takeSeconds={view.journey.take_seconds}
      language={view.journey.language}
      title={view.day.title}
      skill={view.day.skill}
      coachNote={view.coach_note}
      initialScript={view.day.script}
      unit={view.day.script_unit}
      hasTakes={view.takes.length > 0}
    />
  );
}
