import type { NextRequest } from "next/server";
import {
  apiError,
  apiOk,
  parseJsonBody,
  PUBLIC_INVITE_SECURITY_HEADERS,
} from "@/lib/api/response";
import { connectToDatabase } from "@/lib/db/mongoose";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { photoConfirmSchema } from "@/lib/validation/photos";
import { confirmPublicGalleryUpload } from "@/modules/gallery/service";

export const dynamic = "force-dynamic";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await context.params;
    const input = await parseJsonBody(request, photoConfirmSchema);

    await connectToDatabase();
    const ip = getClientIp(request);
    await checkRateLimit({
      route: "public:gallery:confirm:ip",
      identifier: ip,
      limit: 30,
      windowMs: 60 * 60 * 1000,
    });

    const data = await confirmPublicGalleryUpload({
      token,
      photoId: input.photoId,
    });

    return apiOk(data, 200, PUBLIC_INVITE_SECURITY_HEADERS);
  } catch (err) {
    return apiError(err, PUBLIC_INVITE_SECURITY_HEADERS);
  }
}
