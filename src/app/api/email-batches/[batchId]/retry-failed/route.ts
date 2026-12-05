import type { NextRequest } from "next/server";
import { apiError, apiOk, assertSameOrigin } from "@/lib/api/response";
import { requireWeddingMember } from "@/lib/security/guards";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { retryFailedEmailBatch } from "@/modules/guest/service";

export const dynamic = "force-dynamic";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ batchId: string }> }
) {
  try {
    assertSameOrigin(request);
    const ctx = await requireWeddingMember();
    await checkRateLimit({
      route: "email-batches:retry-failed",
      identifier: ctx.wedding.id,
      limit: 20,
      windowMs: 60 * 60 * 1000,
    });
    const { batchId } = await context.params;
    const result = await retryFailedEmailBatch(ctx.wedding.id, batchId.trim());
    return apiOk(result);
  } catch (err) {
    return apiError(err);
  }
}
