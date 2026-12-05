import crypto from "node:crypto";
import type { NextRequest } from "next/server";
import { ApiError, apiError, apiOk } from "@/lib/api/response";
import { sha256Hex } from "@/lib/security/tokens";
import { processDueEmailJobs } from "@/modules/guest/service";

export const dynamic = "force-dynamic";

function isAuthorizedCron(authHeader: string | null, secret: string): boolean {
  if (!authHeader || !secret) return false;
  const expected = `Bearer ${secret}`;
  const providedDigest = Buffer.from(sha256Hex(authHeader), "hex");
  const expectedDigest = Buffer.from(sha256Hex(expected), "hex");
  return crypto.timingSafeEqual(providedDigest, expectedDigest);
}

export async function GET(request: NextRequest) {
  try {
    const cronSecret = process.env.CRON_SECRET?.trim();
    if (!cronSecret) {
      throw new ApiError(503, "INTERNAL_ERROR", "CRON_SECRET is not configured.");
    }

    const authHeader = request.headers.get("authorization");
    if (!isAuthorizedCron(authHeader, cronSecret)) {
      throw new ApiError(401, "UNAUTHENTICATED", "Unauthorized cron invocation.");
    }

    const stats = await processDueEmailJobs(25);
    return apiOk(stats);
  } catch (err) {
    return apiError(err);
  }
}
