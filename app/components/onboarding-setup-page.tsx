import { formatHour } from "@/lib/format";
import type { JourneyFlow } from "@/lib/onboarding-flow";
import { OnbSetupScreen } from "./onboarding-setup";
import { openSetupStep } from "./onboarding-steps";

const HOURS = Array.from({ length: 24 }, (_, hour) => ({ value: hour, label: formatHour(hour) }));

/** The setup step of either flow, with the account's reminder and the hours formatted on the server. */
export async function OnbSetupPage({ flow }: { flow: JourneyFlow }) {
  const { user, profile } = await openSetupStep(flow, "setup");
  return (
    <OnbSetupScreen
      flow={flow}
      reminder={{ enabled: Boolean(user.reminder_enabled), hour: user.reminder_hour }}
      hours={HOURS}
      hasProfile={profile !== null}
    />
  );
}
