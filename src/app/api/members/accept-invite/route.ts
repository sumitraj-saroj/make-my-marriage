import type { NextRequest } from "next/server";
import {
  apiError,
  apiOk,
  assertSameOrigin,
  parseJsonBody,
  PUBLIC_INVITE_SECURITY_HEADERS,
} from "@/lib/api/response";
import { getClientIp } from "@/lib/security/rate-limit";
import { getCurrentAuthContext } from "@/lib/security/session";
import { acceptMemberInviteSchema } from "@/lib/validation/members";
import { acceptMemberInvite } from "@/modules/membership/service";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const input = await parseJsonBody(request, acceptMemberInviteSchema);
    let currentAuth = null;
    try {
      currentAuth = await getCurrentAuthContext();
    } catch {
      currentAuth = null;
    }

    const data = await acceptMemberInvite({
      input,
      currentAuth,
      ip: getClientIp(request),
    });
    return apiOk(data, 200, PUBLIC_INVITE_SECURITY_HEADERS);
  } catch (err) {
    return apiError(err, PUBLIC_INVITE_SECURITY_HEADERS);
  }
}
