import type { Metadata } from "next";
import { loadMe } from "@/lib/journeys";
import { requireCurrentUser } from "@/lib/server";
import { MeScreen } from "../components/me-screen";
import { meScreenView } from "../components/me-view";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Me" };

export default async function MePage() {
  const user = await requireCurrentUser("/me");
  return <MeScreen view={meScreenView(await loadMe(user))} />;
}
