import { redirect } from "next/navigation";
import { coachingStatus, loadProgress } from "@/lib/practice-data";
import { requireCurrentUser } from "@/lib/server";
import { Progress } from "../components/progress";

export const dynamic = "force-dynamic";

export default async function ProgressPage() {
  const user = await requireCurrentUser("/progress");
  const [data, coaching] = await Promise.all([loadProgress(user), coachingStatus(user)]);
  if (!data.plan) redirect("/onboarding");
  return <Progress data={data} aiLocked={!coaching.unlimited && coaching.remaining === 0} />;
}
