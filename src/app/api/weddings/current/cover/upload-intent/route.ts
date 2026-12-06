import type { NextRequest } from "next/server";
import {
  apiError,
  apiOk,
  assertSameOrigin,
  parseJsonBody,
} from "@/lib/api/response";
import { connectToDatabase } from "@/lib/db/mongoose";
import { requireWeddingMember } from "@/lib/security/guards";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { coverUploadIntentSchema } from "@/lib/validation/photos";
import { createCoverUploadIntent } from "@/modules/gallery/service";

export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" };

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const ctx = await requireWeddingMember();
    const input = await parseJsonBody(request, coverUploadIntentSchema);

    await connectToDatabase();
    await checkRateLimit({
      route: "photos:cover:upload-intent",
      identifier: ctx.wedding.id,
      limit: 60,
      windowMs: 15 * 60 * 1000,
    });

    const data = await createCoverUploadIntent({
      weddingId: ctx.wedding.id,
      targetType: input.targetType,
      eventId: input.eventId ?? null,
      mimeType: input.mimeType,
      sizeBytes: input.sizeBytes,
    });

    return apiOk(data, 201, NO_STORE_HEADERS);
  } catch (err) {
    return apiError(err, NO_STORE_HEADERS);
  }
}
