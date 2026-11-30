import { notFound, redirect } from "next/navigation";
import { loadDay } from "@/lib/journeys";
import { requireCurrentUser } from "@/lib/server";
import { DayDetailScreen } from "../../../../components/journeys-day";
import { prepHref } from "../../../../components/journeys-text";

export const dynamic = "force-dynamic";

/**
 * DayDetail and DeskDayDetail: the takes of one recorded day, with the clean-up of a take on Pro. A day
 * without takes opens its Prep instead.
 */
export default async function DayDetailPage({ params }: { params: Promise<{ id: string; n: string }> }) {
  const { id, n } = await params;
  const user = await requireCurrentUser(`/journeys/${encodeURIComponent(id)}/day/${encodeURIComponent(n)}`);
  if (!/^\d{1,2}$/.test(n)) notFound();
  const view = await loadDay(user, id, Number(n));
  if (!view) notFound();
  if (view.takes.length === 0) redirect(prepHref(id, view.day.day_number));
  return <DayDetailScreen view={view} />;
}
