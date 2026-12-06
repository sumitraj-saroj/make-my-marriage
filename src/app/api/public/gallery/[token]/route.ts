import type { NextRequest } from "next/server";
import {
  apiError,
  apiOk,
  PUBLIC_INVITE_SECURITY_HEADERS,
} from "@/lib/api/response";
import { getPublicGalleryByToken } from "@/modules/gallery/service";

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await context.params;
    const { searchParams } = request.nextUrl;
    const albumEventId = searchParams.get("albumEventId");
    const cursor = searchParams.get("cursor");
    const rawLimit = searchParams.get("limit");
    const limit = rawLimit ? Number(rawLimit) : undefined;

    const data = await getPublicGalleryByToken(token, {
      albumEventId,
      cursor,
      limit,
    });

    return apiOk(data, 200, PUBLIC_INVITE_SECURITY_HEADERS);
  } catch (err) {
    return apiError(err, PUBLIC_INVITE_SECURITY_HEADERS);
  }
}
