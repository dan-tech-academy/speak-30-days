import { notFound } from "next/navigation";
import { loadDay } from "@/lib/journeys";
import { requireCurrentUser } from "@/lib/server";
import { SessionPrep } from "@/app/components/session-prep";

export const dynamic = "force-dynamic";

/**
 * Prep: the first step of a day's session. Every day's script can be read and edited; on Free, Record on a
 * day that is not open yet asks to go Pro.
 */
export default async function PrepPage({ params }: { params: Promise<{ id: string; n: string }> }) {
  const { id, n } = await params;
  const user = await requireCurrentUser(`/journeys/${id}/day/${n}/prep`);
  const view = await loadDay(user, id, Number(n));
  if (!view) notFound();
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
      isPro={view.is_pro}
      recordable={view.day.recordable}
      dayState={view.day.state}
      openDayNumber={view.open_day_number}
      opensInMs={view.opens_in_ms}
      takeCount={view.takes.length}
    />
  );
}
