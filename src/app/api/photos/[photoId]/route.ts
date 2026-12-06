import type { NextRequest } from "next/server";
import { apiError, apiOk, assertSameOrigin } from "@/lib/api/response";
import { requireWeddingMember } from "@/lib/security/guards";
import { deleteWeddingPhoto } from "@/modules/gallery/service";

export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" };

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ photoId: string }> }
) {
  try {
    assertSameOrigin(request);
    const ctx = await requireWeddingMember();
    const { photoId } = await context.params;
    const data = await deleteWeddingPhoto(ctx.wedding.id, photoId);
    return apiOk(data, 200, NO_STORE_HEADERS);
  } catch (err) {
    return apiError(err, NO_STORE_HEADERS);
  }
}
