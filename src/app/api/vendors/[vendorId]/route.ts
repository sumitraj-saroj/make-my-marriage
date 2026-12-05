import type { NextRequest } from "next/server";
import { apiError, apiOk, assertSameOrigin, parseJsonBody } from "@/lib/api/response";
import { requireWeddingMember } from "@/lib/security/guards";
import { updateVendorSchema } from "@/lib/validation/vendors";
import {
  deleteWeddingVendor,
  getWeddingVendor,
  updateWeddingVendor,
} from "@/modules/vendor/service";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ vendorId: string }> }
) {
  try {
    const ctx = await requireWeddingMember();
    const { vendorId } = await context.params;
    const vendor = await getWeddingVendor(ctx.wedding.id, vendorId);
    return apiOk({ vendor });
  } catch (err) {
    return apiError(err);
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ vendorId: string }> }
) {
  try {
    assertSameOrigin(request);
    const ctx = await requireWeddingMember();
    const { vendorId } = await context.params;
    const input = await parseJsonBody(request, updateVendorSchema);
    const vendor = await updateWeddingVendor(ctx.wedding.id, vendorId, input);
    return apiOk({ vendor });
  } catch (err) {
    return apiError(err);
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ vendorId: string }> }
) {
  try {
    assertSameOrigin(request);
    const ctx = await requireWeddingMember();
    const { vendorId } = await context.params;
    const result = await deleteWeddingVendor(ctx.wedding.id, vendorId);
    return apiOk(result);
  } catch (err) {
    return apiError(err);
  }
}
