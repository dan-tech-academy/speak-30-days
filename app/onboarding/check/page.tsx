import { OnbCheckScreen } from "../../components/onboarding-check";
import { openSetupStep } from "../../components/onboarding-steps";

export const dynamic = "force-dynamic";

export default async function OnboardingCheckPage() {
  const { profile } = await openSetupStep("first", "check");
  return <OnbCheckScreen flow="first" profile={profile ? { text: profile.text, name: profile.name } : null} />;
}
