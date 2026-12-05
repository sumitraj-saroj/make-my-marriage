import type { NextRequest } from "next/server";
import { apiError, apiOk } from "@/lib/api/response";
import { requireWeddingMember } from "@/lib/security/guards";
import { getEmailBatchStatus } from "@/modules/guest/service";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ batchId: string }> }
) {
  try {
    const ctx = await requireWeddingMember();
    const { batchId } = await context.params;
    const summary = await getEmailBatchStatus(ctx.wedding.id, batchId.trim());
    return apiOk(summary);
  } catch (err) {
    return apiError(err);
  }
}
