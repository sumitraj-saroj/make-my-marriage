import type { NextRequest } from "next/server";
import { apiError, apiOk, PUBLIC_INVITE_SECURITY_HEADERS } from "@/lib/api/response";
import { previewMemberInvite } from "@/modules/membership/service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const token = request.nextUrl.searchParams.get("token") ?? "";
    const preview = await previewMemberInvite(token);
    return apiOk(preview, 200, PUBLIC_INVITE_SECURITY_HEADERS);
  } catch (err) {
    return apiError(err, PUBLIC_INVITE_SECURITY_HEADERS);
  }
}
