import { Library } from "../components/library";
import { requireCurrentUser } from "@/lib/server";

export default async function LibraryPage() {
  await requireCurrentUser();
  return <Library />;
}
