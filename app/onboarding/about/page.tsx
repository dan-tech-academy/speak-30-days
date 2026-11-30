import { OnbAboutScreen } from "../../components/onboarding-about";
import { openSetupStep } from "../../components/onboarding-steps";

export const dynamic = "force-dynamic";

export default async function OnboardingAboutPage() {
  const { profile } = await openSetupStep("first", "about");
  return <OnbAboutScreen stored={profile ? { text: profile.text, answers: profile.answers } : null} />;
}
