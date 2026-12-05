import type { NextRequest } from "next/server";
import { apiError, apiOk, assertSameOrigin } from "@/lib/api/response";
import { requireAdmin } from "@/lib/security/guards";
import { revokeWeddingMemberInvite } from "@/modules/membership/service";

export const dynamic = "force-dynamic";

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ inviteId: string }> }
) {
  try {
    assertSameOrigin(request);
    const ctx = await requireAdmin();
    const { inviteId } = await context.params;
    const result = await revokeWeddingMemberInvite(ctx.wedding.id, inviteId);
    return apiOk(result);
  } catch (err) {
    return apiError(err);
  }
}
