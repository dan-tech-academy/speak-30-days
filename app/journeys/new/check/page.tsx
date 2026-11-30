import { OnbCheckScreen } from "../../../components/onboarding-check";
import { openSetupStep } from "../../../components/onboarding-steps";

export const dynamic = "force-dynamic";

export default async function NewJourneyCheckPage() {
  const { profile } = await openSetupStep("new", "check");
  return <OnbCheckScreen flow="new" profile={profile ? { text: profile.text, name: profile.name } : null} />;
}
