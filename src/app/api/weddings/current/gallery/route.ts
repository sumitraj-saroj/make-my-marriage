import type { NextRequest } from "next/server";
import { apiError, apiOk, assertSameOrigin, parseJsonBody } from "@/lib/api/response";
import { requireWeddingMember } from "@/lib/security/guards";
import { updateGallerySchema } from "@/lib/validation/wedding";
import { updateCurrentGallery } from "@/modules/wedding/service";

export const dynamic = "force-dynamic";

export async function PATCH(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const ctx = await requireWeddingMember();
    const input = await parseJsonBody(request, updateGallerySchema);
    const gallery = await updateCurrentGallery(ctx.wedding.id, input);
    return apiOk({ gallery });
  } catch (err) {
    return apiError(err);
  }
}
