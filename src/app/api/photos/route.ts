import type { NextRequest } from "next/server";
import { apiError, apiOk } from "@/lib/api/response";
import { requireWeddingMember } from "@/lib/security/guards";
import { listWeddingPhotos } from "@/modules/gallery/service";

export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" };

export async function GET(request: NextRequest) {
  try {
    const ctx = await requireWeddingMember();
    const { searchParams } = request.nextUrl;
    const albumEventId = searchParams.get("albumEventId");
    const cursor = searchParams.get("cursor");
    const rawLimit = searchParams.get("limit");
    const limit = rawLimit ? Number(rawLimit) : undefined;

    const data = await listWeddingPhotos(ctx.wedding.id, {
      albumEventId,
      cursor,
      limit,
    });
    return apiOk(data, 200, NO_STORE_HEADERS);
  } catch (err) {
    return apiError(err, NO_STORE_HEADERS);
  }
}
