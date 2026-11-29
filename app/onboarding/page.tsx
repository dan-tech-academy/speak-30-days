import { redirect } from "next/navigation";
import { getActivePlan } from "@/lib/practice-data";
import type { Persona } from "@/lib/persona";
import { appEnv, requireCurrentUser } from "@/lib/server";
import { Onboarding } from "../components/onboarding";

export const dynamic = "force-dynamic";

export default async function OnboardingPage({ searchParams }: { searchParams: Promise<{ new?: string }> }) {
  const [user, query] = await Promise.all([requireCurrentUser("/onboarding"), searchParams]);
  const [plan, personaRow] = await Promise.all([
    getActivePlan(user.id),
    appEnv().DB.prepare("SELECT raw_text, profile_json FROM personas WHERE user_id = ?")
      .bind(user.id).first<{ raw_text: string; profile_json: string }>(),
  ]);
  if (plan && query.new !== "1") redirect("/dashboard");
  let persona: Persona | null = null;
  try { persona = personaRow ? JSON.parse(personaRow.profile_json) as Persona : null; } catch { persona = null; }
  return (
    <Onboarding
      hasPlan={Boolean(plan)}
      initialPersona={persona}
      initialRawText={personaRow?.raw_text ?? ""}
      reminderHour={user.reminder_hour}
      reminderEnabled={Boolean(user.reminder_enabled)}
    />
  );
}
