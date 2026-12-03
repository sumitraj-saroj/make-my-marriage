import type { NextRequest } from "next/server";
import { apiError, apiOk, assertSameOrigin, parseJsonBody } from "@/lib/api/response";
import { getClientIp } from "@/lib/security/rate-limit";
import { signupSchema } from "@/lib/validation/auth";
import { signupUser } from "@/modules/auth/service";

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const input = await parseJsonBody(request, signupSchema);
    const data = await signupUser({ input, ip: getClientIp(request) });
    return apiOk(data, 201);
  } catch (err) {
    return apiError(err);
  }
}
