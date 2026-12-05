import { apiError, apiOk } from "@/lib/api/response";
import { requireWeddingMember } from "@/lib/security/guards";
import { listWeddingMembers } from "@/modules/membership/service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const ctx = await requireWeddingMember();
    const items = await listWeddingMembers(ctx.wedding.id);
    return apiOk({ items });
  } catch (err) {
    return apiError(err);
  }
}
