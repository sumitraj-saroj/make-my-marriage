import { apiError, apiOk } from "@/lib/api/response";
import { requireAdmin } from "@/lib/security/guards";
import { listWeddingMemberInvites } from "@/modules/membership/service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const ctx = await requireAdmin();
    const items = await listWeddingMemberInvites(ctx.wedding.id);
    return apiOk({ items });
  } catch (err) {
    return apiError(err);
  }
}
