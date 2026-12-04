import type { NextRequest } from "next/server";
import { apiError, apiOk, assertSameOrigin, parseJsonBody } from "@/lib/api/response";
import { requireWeddingMember } from "@/lib/security/guards";
import { updateWebsiteSchema } from "@/lib/validation/wedding";
import { updateCurrentWebsite } from "@/modules/wedding/service";

export const dynamic = "force-dynamic";

export async function PATCH(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const ctx = await requireWeddingMember();
    const input = await parseJsonBody(request, updateWebsiteSchema);
    const website = await updateCurrentWebsite(ctx.wedding.id, input);
    return apiOk({ website });
  } catch (err) {
    return apiError(err);
  }
}
