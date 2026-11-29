import { isPro } from "@/lib/entitlements";
import { coachingStatus, listRecordings } from "@/lib/practice-data";
import { requireCurrentUser } from "@/lib/server";
import { Library } from "../components/library";

export const dynamic = "force-dynamic";

export default async function LibraryPage() {
  const user = await requireCurrentUser("/library");
  const [recordings, coaching] = await Promise.all([listRecordings(user), coachingStatus(user)]);
  return (
    <Library
      recordings={recordings}
      isPro={isPro(user)}
      aiLocked={!coaching.unlimited && coaching.remaining === 0}
      storageUsed={user.storage_used_bytes}
      storageQuota={user.storage_quota_bytes}
    />
  );
}
