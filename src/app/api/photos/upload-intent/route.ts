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
import { photoUploadIntentSchema } from "@/lib/validation/photos";
import { createPhotoUploadIntent } from "@/modules/gallery/service";

export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" };

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const ctx = await requireWeddingMember();
    const input = await parseJsonBody(request, photoUploadIntentSchema);

    await connectToDatabase();
    await checkRateLimit({
      route: "photos:upload-intent:member",
      identifier: `${ctx.wedding.id}:${ctx.user.id}`,
      limit: 120,
      windowMs: 15 * 60 * 1000,
    });
    await checkRateLimit({
      route: "photos:upload-intent:wedding",
      identifier: ctx.wedding.id,
      limit: 600,
      windowMs: 15 * 60 * 1000,
    });

    const result = await createPhotoUploadIntent({
      weddingId: ctx.wedding.id,
      uploadedByType: "MEMBER",
      uploadedByUserId: ctx.user.id,
      mimeType: input.mimeType,
      sizeBytes: input.sizeBytes,
      albumEventId: input.albumEventId ?? null,
    });

    return apiOk(result, 201, NO_STORE_HEADERS);
  } catch (err) {
    return apiError(err, NO_STORE_HEADERS);
  }
}
