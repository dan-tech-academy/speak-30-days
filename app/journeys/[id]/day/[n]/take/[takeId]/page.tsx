import { notFound, redirect } from "next/navigation";
import { loadTake } from "@/lib/journeys";
import { requireCurrentUser } from "@/lib/server";
import { SessionFeedback } from "@/app/components/session-feedback";
import { SessionFreeResult } from "@/app/components/session-free-result";

export const dynamic = "force-dynamic";

/**
 * The last step of a session for one take: the AI feedback while it is written or after it failed
 * (FeedbackProcessing, FeedbackFailed and their large-screen boards), then the feedback itself
 * (Feedback, DeskFeedback); or on Free, once the free analysis went to another take, the self-rating
 * (FreeResult, DeskFreeResult).
 */
export default async function TakePage({ params }: { params: Promise<{ id: string; n: string; takeId: string }> }) {
  const { id, n, takeId } = await params;
  const user = await requireCurrentUser(`/journeys/${id}/day/${n}/take/${takeId}`);
  const view = await loadTake(user, id, takeId);
  if (!view) notFound();
  if (String(view.day.day_number) !== n) redirect(`/journeys/${id}/day/${view.day.day_number}/take/${takeId}`);
  return view.mode === "self_rating"
    ? <SessionFreeResult view={view} />
    : <SessionFeedback key={view.take.id} view={view} />;
}
