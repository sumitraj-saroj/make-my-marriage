import { apiError, apiOk } from "@/lib/api/response";
import { requireWeddingMember } from "@/lib/security/guards";
import { getExpenseSummary } from "@/modules/expense/service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const ctx = await requireWeddingMember();
    const summary = await getExpenseSummary(ctx.wedding.id);
    return apiOk(summary);
  } catch (err) {
    return apiError(err);
  }
}
