import { OnbReadyScreen } from "../../../components/onboarding-ready";
import { openReadyStep } from "../../../components/onboarding-steps";

export const dynamic = "force-dynamic";

export default async function NewJourneyReadyPage() {
  return <OnbReadyScreen view={await openReadyStep("new")} />;
}
