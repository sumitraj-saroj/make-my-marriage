import type { NextRequest } from "next/server";
import { parsePaginationParams } from "@/lib/api/pagination";
import { apiError, apiOk, assertSameOrigin, parseJsonBody } from "@/lib/api/response";
import { requireWeddingMember } from "@/lib/security/guards";
import { createVendorSchema } from "@/lib/validation/vendors";
import { VENDOR_CATEGORIES } from "@/models/Vendor";
import { createWeddingVendor, listWeddingVendors } from "@/modules/vendor/service";
import type { VendorCategory } from "@/types/wedding";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const ctx = await requireWeddingMember();
    const params = request.nextUrl.searchParams;
    const { page, limit } = parsePaginationParams(params, 50);
    const rawCat = params.get("category");
    const category =
      rawCat && VENDOR_CATEGORIES.includes(rawCat as (typeof VENDOR_CATEGORIES)[number])
        ? (rawCat as VendorCategory)
        : undefined;

    const result = await listWeddingVendors(ctx.wedding.id, {
      category,
      eventId: params.get("eventId") ?? undefined,
      search: params.get("search") ?? undefined,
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
    const input = await parseJsonBody(request, createVendorSchema);
    const vendor = await createWeddingVendor(ctx.wedding.id, input);
    return apiOk({ vendor }, 201);
  } catch (err) {
    return apiError(err);
  }
}
