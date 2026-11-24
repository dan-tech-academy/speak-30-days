import { Onboarding } from "../components/onboarding";
import { requireCurrentUser } from "@/lib/server";

export default async function OnboardingPage() {
  await requireCurrentUser();
  return <Onboarding />;
}
