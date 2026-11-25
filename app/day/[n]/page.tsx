import { DayView } from "../../components/day-view";
import { requireCurrentUser } from "@/lib/server";

export default async function DayPage({ params }: { params: Promise<{ n: string }> }) {
  const { n } = await params;
  await requireCurrentUser(`/day/${n}`);
  return <DayView dayNumber={Number(n)} />;
}
