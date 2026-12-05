import type { NextRequest } from "next/server";
import {
  ApiError,
  apiError,
  apiOk,
  assertSameOrigin,
  parseJsonBody,
} from "@/lib/api/response";
import { requireWeddingMember } from "@/lib/security/guards";
import { createGuestSchema } from "@/lib/validation/guests";
import { createWeddingGuest, listWeddingGuests } from "@/modules/guest/service";

export const dynamic = "force-dynamic";

function parsePositiveIntParam(raw: string | null, fallback: number, name: string): number {
  if (!raw) return fallback;
  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed < 1) {
    throw new ApiError(400, "VALIDATION_ERROR", `Invalid ${name} parameter.`);
  }
  return parsed;
}

export async function GET(request: NextRequest) {
  try {
    const ctx = await requireWeddingMember();
    const { searchParams } = request.nextUrl;
    const page = parsePositiveIntParam(searchParams.get("page"), 1, "page");
    const limit = Math.min(
      parsePositiveIntParam(searchParams.get("limit"), 100, "limit"),
      100
    );

    const result = await listWeddingGuests(ctx.wedding.id, {
      search: searchParams.get("search") ?? undefined,
      rsvpStatus: searchParams.get("rsvpStatus") ?? undefined,
      eventId: searchParams.get("eventId") ?? undefined,
      invitationSent: searchParams.get("invitationSent") ?? undefined,
      page,
      limit,
    });
    return apiOk(result);
  } catch (err) {
    return apiError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const ctx = await requireWeddingMember();
    const input = await parseJsonBody(request, createGuestSchema);
    const guest = await createWeddingGuest(ctx.wedding.id, input);
    return apiOk({ guest }, 201);
  } catch (err) {
    return apiError(err);
  }
}
