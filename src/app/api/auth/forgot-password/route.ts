import type { NextRequest } from "next/server";
import { apiError, apiOk, assertSameOrigin, parseJsonBody } from "@/lib/api/response";
import { getClientIp } from "@/lib/security/rate-limit";
import { forgotPasswordSchema } from "@/lib/validation/auth";
import { requestPasswordReset } from "@/modules/auth/service";

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const input = await parseJsonBody(request, forgotPasswordSchema);
    const data = await requestPasswordReset({ input, ip: getClientIp(request) });
    return apiOk(data);
  } catch (err) {
    return apiError(err);
  }
}
