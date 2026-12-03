import { notFound, redirect } from "next/navigation";
import { loadDay } from "@/lib/journeys";
import { requireCurrentUser } from "@/lib/server";
import { SessionPrep } from "@/app/components/session-prep";
import { SessionPrepLocked } from "@/app/components/session-prep-locked";

export const dynamic = "force-dynamic";

/** Prep: the first step of a day's session; on Free, the locked day when it opens at midnight. */
export default async function PrepPage({ params }: { params: Promise<{ id: string; n: string }> }) {
  const { id, n } = await params;
  const user = await requireCurrentUser(`/journeys/${id}/day/${n}/prep`);
  const view = await loadDay(user, id, Number(n));
  if (!view) notFound();
  if (!view.day.recordable) {
    // A day that opens at midnight comes right after the day to record now: today's day, or, once a new
    // day was recorded today, the day before it. PrepLocked draws only that case; a day further ahead, or a
    // journey that starts tomorrow, has nothing to send the person to, so the plan shows it as before.
    if (view.day.state !== "midnight" || view.day.day_number === 1) redirect(`/journeys/${id}`);
    return (
      <SessionPrepLocked
        journeyId={view.journey.id}
        dayNumber={view.day.day_number}
        days={view.journey.days}
        title={view.day.title}
        openDayNumber={view.open_day_number ?? view.day.day_number - 1}
      />
    );
  }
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
