import type { NextRequest } from "next/server";
import { apiError, apiOk, assertSameOrigin } from "@/lib/api/response";
import { logoutUser } from "@/modules/auth/service";

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const data = await logoutUser();
    return apiOk(data);
  } catch (err) {
    return apiError(err);
  }
}
