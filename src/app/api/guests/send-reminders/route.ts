import type { NextRequest } from "next/server";
import { apiError, apiOk, assertSameOrigin, parseJsonBody } from "@/lib/api/response";
import { requireWeddingMember } from "@/lib/security/guards";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { sendBulkRemindersSchema } from "@/lib/validation/guests";
import { enqueueBulkReminders } from "@/modules/guest/service";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const ctx = await requireWeddingMember();
    await checkRateLimit({
      route: "guests:send-reminders",
      identifier: ctx.wedding.id,
      limit: 10,
      windowMs: 60 * 60 * 1000,
    });
    const input = await parseJsonBody(request, sendBulkRemindersSchema, 32768);
    const result = await enqueueBulkReminders(ctx.wedding.id, input);
    return apiOk(result, 202);
  } catch (err) {
    return apiError(err);
  }
}
