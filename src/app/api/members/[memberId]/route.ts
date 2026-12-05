import type { NextRequest } from "next/server";
import { apiError, apiOk, assertSameOrigin, parseJsonBody } from "@/lib/api/response";
import { requireAdmin } from "@/lib/security/guards";
import { updateMemberRoleSchema } from "@/lib/validation/members";
import {
  removeWeddingMember,
  updateWeddingMemberRole,
} from "@/modules/membership/service";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ memberId: string }> }
) {
  try {
    assertSameOrigin(request);
    const ctx = await requireAdmin();
    const { memberId } = await context.params;
    const input = await parseJsonBody(request, updateMemberRoleSchema);
    const member = await updateWeddingMemberRole(ctx.wedding.id, memberId, input);
    return apiOk({ member });
  } catch (err) {
    return apiError(err);
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ memberId: string }> }
) {
  try {
    assertSameOrigin(request);
    const ctx = await requireAdmin();
    const { memberId } = await context.params;
    const result = await removeWeddingMember(ctx.wedding.id, memberId);
    return apiOk(result);
  } catch (err) {
    return apiError(err);
  }
}
