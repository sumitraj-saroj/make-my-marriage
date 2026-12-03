import { apiError, apiOk } from "@/lib/api/response";
import { requireUser } from "@/lib/security/guards";

export async function GET() {
  try {
    const ctx = await requireUser();
    return apiOk({
      user: ctx.user,
      membership: ctx.membership,
      wedding: ctx.wedding,
    });
  } catch (err) {
    return apiError(err);
  }
}
