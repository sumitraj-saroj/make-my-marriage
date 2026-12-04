import type { NextRequest } from "next/server";
import { apiError, apiOk, assertSameOrigin, parseJsonBody } from "@/lib/api/response";
import { requireWeddingMember } from "@/lib/security/guards";
import { updateEventSchema } from "@/lib/validation/events";
import {
  deleteWeddingEvent,
  getWeddingEvent,
  updateWeddingEvent,
} from "@/modules/event/service";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ eventId: string }> }
) {
  try {
    const ctx = await requireWeddingMember();
    const { eventId } = await context.params;
    const event = await getWeddingEvent(ctx.wedding.id, eventId);
    return apiOk({ event });
  } catch (err) {
    return apiError(err);
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ eventId: string }> }
) {
  try {
    assertSameOrigin(request);
    const ctx = await requireWeddingMember();
    const { eventId } = await context.params;
    const input = await parseJsonBody(request, updateEventSchema);
    const event = await updateWeddingEvent(ctx.wedding.id, eventId, input);
    return apiOk({ event });
  } catch (err) {
    return apiError(err);
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ eventId: string }> }
) {
  try {
    assertSameOrigin(request);
    const ctx = await requireWeddingMember();
    const { eventId } = await context.params;
    const result = await deleteWeddingEvent(ctx.wedding.id, eventId);
    return apiOk(result);
  } catch (err) {
    return apiError(err);
  }
}
