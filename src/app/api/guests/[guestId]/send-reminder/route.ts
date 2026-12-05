import type { NextRequest } from "next/server";
import { apiError, apiOk, assertSameOrigin } from "@/lib/api/response";
import { requireWeddingMember } from "@/lib/security/guards";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { sendSingleGuestReminder } from "@/modules/guest/service";

export const dynamic = "force-dynamic";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ guestId: string }> }
) {
  try {
    assertSameOrigin(request);
    const ctx = await requireWeddingMember();
    await checkRateLimit({
      route: "guests:send-reminder",
      identifier: ctx.wedding.id,
      limit: 60,
      windowMs: 60 * 60 * 1000,
    });
    const { guestId } = await context.params;
    const result = await sendSingleGuestReminder(ctx.wedding.id, guestId);
    return apiOk(result);
  } catch (err) {
    return apiError(err);
  }
}
