import type { NextRequest } from "next/server";
import { apiError, apiOk, assertSameOrigin, parseJsonBody } from "@/lib/api/response";
import { requireWeddingMember } from "@/lib/security/guards";
import { updateGuestSchema } from "@/lib/validation/guests";
import {
  deleteWeddingGuest,
  getWeddingGuest,
  updateWeddingGuest,
} from "@/modules/guest/service";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ guestId: string }> }
) {
  try {
    const ctx = await requireWeddingMember();
    const { guestId } = await context.params;
    const guest = await getWeddingGuest(ctx.wedding.id, guestId);
    return apiOk({ guest });
  } catch (err) {
    return apiError(err);
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ guestId: string }> }
) {
  try {
    assertSameOrigin(request);
    const ctx = await requireWeddingMember();
    const { guestId } = await context.params;
    const input = await parseJsonBody(request, updateGuestSchema);
    const guest = await updateWeddingGuest(ctx.wedding.id, guestId, input);
    return apiOk({ guest });
  } catch (err) {
    return apiError(err);
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ guestId: string }> }
) {
  try {
    assertSameOrigin(request);
    const ctx = await requireWeddingMember();
    const { guestId } = await context.params;
    const result = await deleteWeddingGuest(ctx.wedding.id, guestId);
    return apiOk(result);
  } catch (err) {
    return apiError(err);
  }
}
