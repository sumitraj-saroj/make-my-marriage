import type { NextRequest } from "next/server";
import {
  apiError,
  apiOk,
  parseJsonBody,
  PUBLIC_INVITE_SECURITY_HEADERS,
} from "@/lib/api/response";
import { connectToDatabase } from "@/lib/db/mongoose";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { sha256Hex } from "@/lib/security/tokens";
import { submitPublicRsvpSchema } from "@/lib/validation/guests";
import { submitPublicGuestRsvp } from "@/modules/guest/service";

export const dynamic = "force-dynamic";

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  try {
    await connectToDatabase();
    const { token } = await context.params;
    const ip = getClientIp(request);

    await checkRateLimit({
      route: "public:invite:rsvp:token",
      identifier: sha256Hex(token.trim()),
      limit: 20,
      windowMs: 15 * 60 * 1000,
    });

    await checkRateLimit({
      route: "public:invite:rsvp:ip",
      identifier: ip,
      limit: 300,
      windowMs: 60 * 1000,
    });

    const input = await parseJsonBody(request, submitPublicRsvpSchema);
    const result = await submitPublicGuestRsvp(token, input);
    return apiOk(result, 200, PUBLIC_INVITE_SECURITY_HEADERS);
  } catch (err) {
    return apiError(err, PUBLIC_INVITE_SECURITY_HEADERS);
  }
}
