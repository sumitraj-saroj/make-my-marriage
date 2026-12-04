import type { NextRequest } from "next/server";
import { apiError, apiOk, assertSameOrigin, parseJsonBody } from "@/lib/api/response";
import { requireWeddingMember } from "@/lib/security/guards";
import { updateWeddingSchema } from "@/lib/validation/wedding";
import { getCurrentWedding, updateCurrentWedding } from "@/modules/wedding/service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const ctx = await requireWeddingMember();
    const wedding = await getCurrentWedding(ctx.wedding.id);
    return apiOk({ wedding });
  } catch (err) {
    return apiError(err);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const ctx = await requireWeddingMember();
    const input = await parseJsonBody(request, updateWeddingSchema);
    const wedding = await updateCurrentWedding(ctx.wedding.id, input);
    return apiOk({ wedding });
  } catch (err) {
    return apiError(err);
  }
}
