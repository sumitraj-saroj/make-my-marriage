import type { NextRequest } from "next/server";
import { apiError, apiOk, assertSameOrigin, parseJsonBody } from "@/lib/api/response";
import { requireWeddingMember } from "@/lib/security/guards";
import { createEventSchema } from "@/lib/validation/events";
import { createWeddingEvent, listWeddingEvents } from "@/modules/event/service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const ctx = await requireWeddingMember();
    const items = await listWeddingEvents(ctx.wedding.id);
    return apiOk({ items });
  } catch (err) {
    return apiError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const ctx = await requireWeddingMember();
    const input = await parseJsonBody(request, createEventSchema);
    const event = await createWeddingEvent(ctx.wedding.id, input);
    return apiOk({ event }, 201);
  } catch (err) {
    return apiError(err);
  }
}
