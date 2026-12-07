import type { NextRequest } from "next/server";
import {
  ApiError,
  apiError,
  apiOk,
  PUBLIC_INVITE_SECURITY_HEADERS,
} from "@/lib/api/response";
import { connectToDatabase } from "@/lib/db/mongoose";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { getPublicGalleryByToken } from "@/modules/gallery/service";

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const ip = getClientIp(request);
    try {
      await connectToDatabase();
      await checkRateLimit({
        route: "public:gallery:read:ip",
        identifier: ip,
        limit: 120,
        windowMs: 15 * 60 * 1000,
      });
    } catch (rateErr) {
      if (rateErr instanceof ApiError && rateErr.code === "RATE_LIMITED") {
        throw rateErr;
      }
      // Allow static demo fallback if MongoDB is unavailable during offline demo preview
    }

    const { token } = await context.params;
    const { searchParams } = request.nextUrl;
    const albumEventId = searchParams.get("albumEventId");
    const cursor = searchParams.get("cursor");
    const rawLimit = searchParams.get("limit");
    const limit = rawLimit ? Number(rawLimit) : undefined;

    const data = await getPublicGalleryByToken(token, {
      albumEventId,
      cursor,
      limit,
    });

    return apiOk(data, 200, PUBLIC_INVITE_SECURITY_HEADERS);
  } catch (err) {
    return apiError(err, PUBLIC_INVITE_SECURITY_HEADERS);
  }
}
