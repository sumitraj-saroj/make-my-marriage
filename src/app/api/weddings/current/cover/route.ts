import type { NextRequest } from "next/server";
import { apiError, apiOk, assertSameOrigin } from "@/lib/api/response";
import { requireWeddingMember } from "@/lib/security/guards";
import { removeCoverPhoto } from "@/modules/gallery/service";

export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" };

export async function DELETE(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const ctx = await requireWeddingMember();
    const eventId = request.nextUrl.searchParams.get("eventId")?.trim() || null;

    const data = await removeCoverPhoto({
      weddingId: ctx.wedding.id,
      targetType: eventId ? "EVENT" : "WEDDING",
      eventId,
    });

    return apiOk(data, 200, NO_STORE_HEADERS);
  } catch (err) {
    return apiError(err, NO_STORE_HEADERS);
  }
}
