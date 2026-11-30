import { OnbGoalScreen } from "../../../components/onboarding-goal";
import { openSetupStep } from "../../../components/onboarding-steps";

export const dynamic = "force-dynamic";

export default async function NewJourneyGoalPage() {
  await openSetupStep("new", "goal");
  return <OnbGoalScreen flow="new" />;
}
