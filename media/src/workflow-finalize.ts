export type FinalizedVersion = {
  status: string;
  r2_key: string | null;
  size_bytes: number;
};

export function isFinalizedOutput(version: FinalizedVersion | null, outputKey: string): boolean {
  return version?.status === "ready" && version.r2_key === outputKey;
}
