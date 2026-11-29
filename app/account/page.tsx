import { coachingStatus, getActivePlan, viewerSummary } from "@/lib/practice-data";
import type { Persona } from "@/lib/persona";
import { appEnv, requireCurrentUser } from "@/lib/server";
import { Account } from "../components/account";

export const dynamic = "force-dynamic";

export default async function AccountPage() {
  const user = await requireCurrentUser("/account");
  const db = appEnv().DB;
  const [plan, personaRow, coaching] = await Promise.all([
    getActivePlan(user.id),
    db.prepare("SELECT raw_text, profile_json FROM personas WHERE user_id = ?").bind(user.id)
      .first<{ raw_text: string; profile_json: string }>(),
    coachingStatus(user),
  ]);
  const progress = plan
    ? await db.prepare(
      "SELECT COUNT(*) AS total, COUNT(completed_local_date) AS completed FROM plan_days WHERE plan_id = ?",
    ).bind(plan.id).first<{ total: number; completed: number }>()
    : null;
  let persona: Persona | null = null;
  try { persona = personaRow ? JSON.parse(personaRow.profile_json) as Persona : null; } catch { persona = null; }
  return (
    <Account
      viewer={viewerSummary(user)}
      coaching={coaching}
      persona={persona}
      rawText={personaRow?.raw_text ?? ""}
      plan={plan ? { language: plan.language, start_date: plan.start_date, completed: progress?.completed ?? 0, total: progress?.total ?? 30 } : null}
    />
  );
}
