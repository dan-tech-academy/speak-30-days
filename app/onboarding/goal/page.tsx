import { OnbGoalScreen } from "../../components/onboarding-goal";
import { openSetupStep } from "../../components/onboarding-steps";

export const dynamic = "force-dynamic";

export default async function OnboardingGoalPage() {
  await openSetupStep("first", "goal");
  return <OnbGoalScreen flow="first" />;
}
