import type { NextRequest } from "next/server";
import { apiError, apiOk, assertSameOrigin, parseJsonBody } from "@/lib/api/response";
import { getClientIp } from "@/lib/security/rate-limit";
import { loginSchema } from "@/lib/validation/auth";
import { loginUser } from "@/modules/auth/service";

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const input = await parseJsonBody(request, loginSchema);
    const data = await loginUser({ input, ip: getClientIp(request) });
    return apiOk(data);
  } catch (err) {
    return apiError(err);
  }
}
