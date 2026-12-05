import type { NextRequest } from "next/server";
import { apiError, apiOk, assertSameOrigin, parseJsonBody } from "@/lib/api/response";
import { requireAdmin } from "@/lib/security/guards";
import { inviteMemberSchema } from "@/lib/validation/members";
import { inviteWeddingMember } from "@/modules/membership/service";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const ctx = await requireAdmin();
    const input = await parseJsonBody(request, inviteMemberSchema);
    const invite = await inviteWeddingMember({
      weddingId: ctx.wedding.id,
      inviterUserId: ctx.user.id,
      inviterName: ctx.user.name,
      input,
    });
    return apiOk({ invite }, 201);
  } catch (err) {
    return apiError(err);
  }
}
