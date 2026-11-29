import { redirect } from "next/navigation";
import { loadDashboard } from "@/lib/practice-data";
import { requireCurrentUser } from "@/lib/server";
import { Dashboard } from "../components/dashboard";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const user = await requireCurrentUser("/dashboard");
  const data = await loadDashboard(user);
  if (!data) redirect("/onboarding");
  return <Dashboard data={data} />;
}
