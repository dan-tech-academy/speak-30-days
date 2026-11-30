import type { Metadata } from "next";
import { UnsubscribeScreen } from "../components/unsubscribe-screen";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Turn off reminders" };

type UnsubscribePageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

/** The page the reminder email's "Turn off reminders" link opens, with the account's token in the query. */
export default async function UnsubscribePage({ searchParams }: UnsubscribePageProps) {
  const { token } = await searchParams;
  return <UnsubscribeScreen token={(Array.isArray(token) ? token[0] : token)?.trim() ?? ""} />;
}
