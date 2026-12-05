import type { NextRequest } from "next/server";
import {
  ApiError,
  apiError,
  apiOk,
  PUBLIC_INVITE_SECURITY_HEADERS,
} from "@/lib/api/response";
import { connectToDatabase } from "@/lib/db/mongoose";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { getPublicGuestInviteByToken } from "@/modules/guest/service";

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
        route: "public:invite:read:ip",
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
    const payload = await getPublicGuestInviteByToken(token, { markOpened: true });
    if (!payload) {
      throw new ApiError(404, "NOT_FOUND", "Invitation link not found.");
    }
    return apiOk(payload, 200, PUBLIC_INVITE_SECURITY_HEADERS);
  } catch (err) {
    return apiError(err, PUBLIC_INVITE_SECURITY_HEADERS);
  }
}
