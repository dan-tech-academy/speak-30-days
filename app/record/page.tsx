import { Recorder } from "../components/recorder";
import { requireCurrentUser } from "@/lib/server";

export default async function RecordPage() {
  await requireCurrentUser();
  return <Recorder />;
}
