import { Landing } from "./components/landing";
import { getCurrentUser } from "@/lib/server";

// The links depend on the session, so the page is never prerendered.
export const dynamic = "force-dynamic";

export default async function Home() {
  // A signed-in visitor still sees the landing page; its start actions lead to Today.
  const user = await getCurrentUser();
  return <Landing signedIn={user !== null} />;
}
