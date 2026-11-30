import { redirect } from "next/navigation";

/** The old home of a signed-in person; Today replaces it. */
export default function DashboardPage() {
  redirect("/today");
}
