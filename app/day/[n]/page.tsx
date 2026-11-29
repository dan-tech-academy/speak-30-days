import { notFound, redirect } from "next/navigation";
import { getActivePlan, loadDay } from "@/lib/practice-data";
import { requireCurrentUser } from "@/lib/server";
import { DayView } from "../../components/day-view";

export const dynamic = "force-dynamic";

export default async function DayPage({
  params,
  searchParams,
}: {
  params: Promise<{ n: string }>;
  searchParams: Promise<{ feedback?: string }>;
}) {
  const [{ n }, query] = await Promise.all([params, searchParams]);
  const user = await requireCurrentUser(`/day/${n}`);
  const dayNumber = Number(n);
  if (!Number.isInteger(dayNumber) || dayNumber < 1 || dayNumber > 30) notFound();
  const data = await loadDay(user, dayNumber);
  if (!data) {
    if (!(await getActivePlan(user.id))) redirect("/onboarding");
    notFound();
  }
  const autoFeedbackId = typeof query.feedback === "string" && data.takes.some((take) => take.id === query.feedback)
    ? query.feedback
    : null;
  return <DayView key={dayNumber} data={data} autoFeedbackId={autoFeedbackId} />;
}
