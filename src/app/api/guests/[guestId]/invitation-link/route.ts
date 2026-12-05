import type { NextRequest } from "next/server";
import { apiError, apiOk } from "@/lib/api/response";
import { requireWeddingMember } from "@/lib/security/guards";
import { getGuestInvitationLink } from "@/modules/guest/service";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ guestId: string }> }
) {
  try {
    const ctx = await requireWeddingMember();
    const { guestId } = await context.params;
    const linkData = await getGuestInvitationLink(ctx.wedding.id, guestId);
    return apiOk(linkData, 200, {
      "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer",
    });
  } catch (err) {
    return apiError(err);
  }
}
