import { redirect } from "next/navigation";
import { loadDay } from "@/lib/practice-data";
import { requireCurrentUser } from "@/lib/server";
import { Recorder } from "../components/recorder";

export const dynamic = "force-dynamic";

export default async function RecordPage({ searchParams }: { searchParams: Promise<{ day?: string; kind?: string }> }) {
  const query = await searchParams;
  const dayNumber = Number(query.day);
  const kind = query.kind === "audio" ? "audio" : "video";
  if (!Number.isInteger(dayNumber) || dayNumber < 1 || dayNumber > 30) redirect("/dashboard");
  const user = await requireCurrentUser(`/record?day=${dayNumber}&kind=${kind}`);
  const data = await loadDay(user, dayNumber);
  if (!data) redirect("/dashboard");
  if (data.status === "locked") redirect(`/day/${dayNumber}`);
  return (
    <Recorder
      key={`${dayNumber}-${kind}`}
      dayNumber={dayNumber}
      initialKind={kind}
      initialScript={data.day.script}
      planLanguage={data.plan.language}
      dayTitle={data.day.title}
    />
  );
}
