import type { NextRequest } from "next/server";
import { apiError, apiOk, assertSameOrigin, parseJsonBody } from "@/lib/api/response";
import { requireUser } from "@/lib/security/guards";
import { createWeddingSchema } from "@/lib/validation/auth";
import { createWeddingForUser } from "@/modules/wedding/service";

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const ctx = await requireUser();
    const input = await parseJsonBody(request, createWeddingSchema, 32768);
    const data = await createWeddingForUser({
      userId: ctx.user.id,
      hasExistingMembership: Boolean(ctx.membership),
      input,
    });
    return apiOk(data, 201);
  } catch (err) {
    return apiError(err);
  }
}
