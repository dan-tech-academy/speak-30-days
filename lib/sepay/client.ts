import { timingSafeEqual } from "node:crypto";

function constantTimeEqual(left: string, right: string): boolean {
  const leftBytes = Buffer.from(left, "utf8");
  const rightBytes = Buffer.from(right, "utf8");
  if (leftBytes.length !== rightBytes.length) return false;
  return timingSafeEqual(leftBytes, rightBytes);
}

export function verifySepayWebhook(authHeader: string | null, expectedApiKey: string): boolean {
  if (!authHeader || !expectedApiKey) return false;
  const parts = authHeader.trim().split(/\s+/);
  if (parts.length !== 2) return false;
  const [type, key] = parts;
  if (type.toLowerCase() !== "apikey" && type.toLowerCase() !== "bearer") return false;
  return constantTimeEqual(key, expectedApiKey);
}
