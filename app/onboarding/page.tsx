import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

/** The old setup address: the first journey starts at its goal, `?new=1` (a later journey) at the new journey's goal. */
export default async function OnboardingPage({ searchParams }: { searchParams: Promise<{ new?: string }> }) {
  const query = await searchParams;
  redirect(query.new === "1" ? "/journeys/new/goal" : "/onboarding/goal");
}
