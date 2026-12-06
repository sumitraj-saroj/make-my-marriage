import type { NextRequest } from "next/server";
import {
  apiError,
  apiOk,
  assertSameOrigin,
  parseJsonBody,
} from "@/lib/api/response";
import { requireWeddingMember } from "@/lib/security/guards";
import { photoConfirmSchema } from "@/lib/validation/photos";
import { confirmPhotoUpload } from "@/modules/gallery/service";

export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" };

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const ctx = await requireWeddingMember();
    const input = await parseJsonBody(request, photoConfirmSchema);

    const result = await confirmPhotoUpload({
      weddingId: ctx.wedding.id,
      photoId: input.photoId,
    });

    return apiOk(result, 200, NO_STORE_HEADERS);
  } catch (err) {
    return apiError(err, NO_STORE_HEADERS);
  }
}
