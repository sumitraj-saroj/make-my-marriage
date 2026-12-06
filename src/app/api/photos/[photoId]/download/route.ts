import type { NextRequest } from "next/server";
import { apiError, apiOk } from "@/lib/api/response";
import { requireWeddingMember } from "@/lib/security/guards";
import { getPhotoDownloadUrl } from "@/modules/gallery/service";

export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" };

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ photoId: string }> }
) {
  try {
    const ctx = await requireWeddingMember();
    const { photoId } = await context.params;
    const data = await getPhotoDownloadUrl(ctx.wedding.id, photoId);
    return apiOk(data, 200, NO_STORE_HEADERS);
  } catch (err) {
    return apiError(err, NO_STORE_HEADERS);
  }
}
