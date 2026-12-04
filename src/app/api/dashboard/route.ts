import { apiError, apiOk } from "@/lib/api/response";
import { requireWeddingMember } from "@/lib/security/guards";
import { getDashboardSummary } from "@/modules/wedding/service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const ctx = await requireWeddingMember();
    const dashboard = await getDashboardSummary(ctx.wedding.id);
    return apiOk(dashboard);
  } catch (err) {
    return apiError(err);
  }
}
