import type { NextRequest } from "next/server";
import { ApiError } from "@/lib/api/response";
import { RateLimit } from "@/models/RateLimit";
import { sha256Hex } from "./tokens";

export function getClientIp(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "local";
}

/**
 * Enforce a MongoDB-backed fixed-window rate limit for serverless Route Handlers.
 */
export async function checkRateLimit(params: {
  route: string;
  identifier: string;
  limit: number;
  windowMs: number;
}): Promise<void> {
  const { route, identifier, limit, windowMs } = params;
  const nowMs = Date.now();
  const windowStart = Math.floor(nowMs / windowMs) * windowMs;
  const expiresAt = new Date(windowStart + windowMs + 60_000);
  const bucketKey = sha256Hex(`${route}:${identifier}:${windowStart}`);

  const doc = await RateLimit.findOneAndUpdate(
    { bucketKey },
    {
      $inc: { count: 1 },
      $setOnInsert: { expiresAt },
    },
    { upsert: true, new: true }
  ).lean();

  if (doc && doc.count > limit) {
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((windowStart + windowMs - nowMs) / 1000)
    );
    throw new ApiError(
      429,
      "RATE_LIMITED",
      "Too many attempts. Please wait a moment and try again.",
      undefined,
      { "Retry-After": String(retryAfterSeconds) }
    );
  }
}
