import { OnbReadyScreen } from "../../../components/onboarding-ready";
import { openReadyStep } from "../../../components/onboarding-steps";

export const dynamic = "force-dynamic";

export default async function NewJourneyReadyPage() {
  return <OnbReadyScreen flow="new" view={await openReadyStep("new")} />;
}
