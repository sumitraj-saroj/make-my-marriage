import type { NextRequest } from "next/server";
import {
  ApiError,
  apiError,
  apiOk,
  parseJsonBody,
  PUBLIC_INVITE_SECURITY_HEADERS,
} from "@/lib/api/response";
import { connectToDatabase } from "@/lib/db/mongoose";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { photoUploadIntentSchema } from "@/lib/validation/photos";
import {
  createPhotoUploadIntent,
  resolvePublicGalleryWedding,
} from "@/modules/gallery/service";

export const dynamic = "force-dynamic";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await context.params;
    const input = await parseJsonBody(request, photoUploadIntentSchema);

    await connectToDatabase();
    const ip = getClientIp(request);
    await checkRateLimit({
      route: "public:gallery:upload-intent:ip",
      identifier: ip,
      limit: 20,
      windowMs: 60 * 60 * 1000,
    });

    const wedding = await resolvePublicGalleryWedding(token);
    if (!wedding.gallery.guestUploadEnabled) {
      throw new ApiError(
        403,
        "FORBIDDEN",
        "Guest photo uploads are currently closed by the couple."
      );
    }

    await checkRateLimit({
      route: "public:gallery:upload-intent:gallery",
      identifier: wedding._id.toString(),
      limit: 120,
      windowMs: 60 * 60 * 1000,
    });

    const intent = await createPhotoUploadIntent({
      weddingId: wedding._id.toString(),
      uploadedByType: "GUEST",
      uploadedByUserId: null,
      mimeType: input.mimeType,
      sizeBytes: input.sizeBytes,
      albumEventId: input.albumEventId ?? null,
    });

    return apiOk(intent, 201, PUBLIC_INVITE_SECURITY_HEADERS);
  } catch (err) {
    return apiError(err, PUBLIC_INVITE_SECURITY_HEADERS);
  }
}
