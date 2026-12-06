import type { NextRequest } from "next/server";
import { ApiError, apiError, apiOk } from "@/lib/api/response";
import { getPublicWebsiteBySlug } from "@/modules/website/service";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const result = await getPublicWebsiteBySlug(slug);

    if (result.kind !== "READY") {
      throw new ApiError(404, "NOT_FOUND", "Wedding website not found.");
    }

    return apiOk({
      wedding: {
        title: result.wedding.title,
        brideName: result.wedding.brideName,
        groomName: result.wedding.groomName,
        description: result.wedding.description,
        weddingDate: result.wedding.weddingDate,
        timeZone: result.wedding.timeZone,
        coverDataUrl: result.wedding.coverDataUrl,
        location: result.wedding.location,
        website: result.wedding.website,
        livestream: result.wedding.livestream,
        gallery: {
          isEnabled: result.wedding.gallery.isEnabled,
        },
      },
      events: result.events,
      photos: result.photos,
    });
  } catch (err) {
    return apiError(err);
  }
}
