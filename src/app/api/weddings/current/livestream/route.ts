import type { NextRequest } from "next/server";
import { apiError, apiOk, assertSameOrigin, parseJsonBody } from "@/lib/api/response";
import { requireWeddingMember } from "@/lib/security/guards";
import { updateLivestreamSchema } from "@/lib/validation/wedding";
import { updateCurrentLivestream } from "@/modules/wedding/service";

export const dynamic = "force-dynamic";

export async function PATCH(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const ctx = await requireWeddingMember();
    const input = await parseJsonBody(request, updateLivestreamSchema);
    const livestream = await updateCurrentLivestream(ctx.wedding.id, input);
    return apiOk(livestream);
  } catch (err) {
    return apiError(err);
  }
}
