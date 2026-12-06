import type { NextRequest } from "next/server";
import {
  apiError,
  apiOk,
  assertSameOrigin,
  parseJsonBody,
} from "@/lib/api/response";
import { requireWeddingMember } from "@/lib/security/guards";
import { coverConfirmSchema } from "@/lib/validation/photos";
import { confirmCoverUpload } from "@/modules/gallery/service";

export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" };

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const ctx = await requireWeddingMember();
    const input = await parseJsonBody(request, coverConfirmSchema);

    const data = await confirmCoverUpload({
      weddingId: ctx.wedding.id,
      targetType: input.targetType,
      eventId: input.eventId ?? null,
      uploadKey: input.uploadKey,
      mimeType: input.mimeType,
      sizeBytes: input.sizeBytes,
    });

    return apiOk(data, 200, NO_STORE_HEADERS);
  } catch (err) {
    return apiError(err, NO_STORE_HEADERS);
  }
}
