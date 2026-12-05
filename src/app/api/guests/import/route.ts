import type { NextRequest } from "next/server";
import { apiError, apiOk, assertSameOrigin, parseJsonBody } from "@/lib/api/response";
import { requireWeddingMember } from "@/lib/security/guards";
import { importGuestsSchema } from "@/lib/validation/guests";
import { importWeddingGuests } from "@/modules/guest/service";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const ctx = await requireWeddingMember();
    const input = await parseJsonBody(request, importGuestsSchema, 131072);
    const result = await importWeddingGuests(ctx.wedding.id, input);
    return apiOk(result, 201);
  } catch (err) {
    return apiError(err);
  }
}
