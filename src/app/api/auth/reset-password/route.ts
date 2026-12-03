import type { NextRequest } from "next/server";
import { apiError, apiOk, assertSameOrigin, parseJsonBody } from "@/lib/api/response";
import { getClientIp } from "@/lib/security/rate-limit";
import { resetPasswordSchema } from "@/lib/validation/auth";
import { resetUserPassword } from "@/modules/auth/service";

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const input = await parseJsonBody(request, resetPasswordSchema);
    const data = await resetUserPassword({ input, ip: getClientIp(request) });
    return apiOk(data);
  } catch (err) {
    return apiError(err);
  }
}
