import { requireCurrentUser } from "@/lib/server";
import { Dashboard } from "../components/dashboard";

export default async function DashboardPage() {
  await requireCurrentUser();
  return <Dashboard />;
}
