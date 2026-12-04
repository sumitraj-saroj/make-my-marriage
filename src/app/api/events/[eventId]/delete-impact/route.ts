import type { NextRequest } from "next/server";
import { apiError, apiOk } from "@/lib/api/response";
import { requireWeddingMember } from "@/lib/security/guards";
import { getEventDeleteImpact } from "@/modules/event/service";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ eventId: string }> }
) {
  try {
    const ctx = await requireWeddingMember();
    const { eventId } = await context.params;
    const impact = await getEventDeleteImpact(ctx.wedding.id, eventId);
    return apiOk(impact);
  } catch (err) {
    return apiError(err);
  }
}
