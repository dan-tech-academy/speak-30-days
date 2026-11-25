import { Progress } from "../components/progress";
import { requireCurrentUser } from "@/lib/server";

export default async function ProgressPage() {
  await requireCurrentUser();
  return <Progress />;
}
