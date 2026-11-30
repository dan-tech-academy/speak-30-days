import type { Viewport } from "next";
import { OnbCheckScreen } from "../../components/onboarding-check";
import { openSetupStep } from "../../components/onboarding-steps";

export const dynamic = "force-dynamic";

// The device check is the black room, so the browser's bars are black too.
export const viewport: Viewport = { themeColor: "#000000" };

export default async function OnboardingCheckPage() {
  const { profile } = await openSetupStep("first", "check");
  return <OnbCheckScreen flow="first" profile={profile ? { text: profile.text, name: profile.name } : null} />;
}
