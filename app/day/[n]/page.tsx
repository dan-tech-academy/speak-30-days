import { DayView } from "../../components/day-view";
import { requireCurrentUser } from "@/lib/server";

export default async function DayPage({ params }: { params: Promise<{ n: string }> }) {
  await requireCurrentUser();
  const { n } = await params;
  return <DayView dayNumber={Number(n)} />;
}
