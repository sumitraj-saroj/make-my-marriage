import { ApiError, apiError, apiOk } from "@/lib/api/response";
import { connectToDatabase } from "@/lib/db/mongoose";
import { requireWeddingMember } from "@/lib/security/guards";
import { Wedding } from "@/models/Wedding";

export const dynamic = "force-dynamic";

function resolveBaseUrl(): string {
  const configured = process.env.APP_BASE_URL?.trim();
  if (configured) {
    try {
      return new URL(configured).origin;
    } catch {
      // Fall back safely below if malformed
    }
  }
  return "http://localhost:3000";
}

export async function GET() {
  try {
    const ctx = await requireWeddingMember();
    await connectToDatabase();

    const wedding = await Wedding.findOne({
      _id: ctx.wedding.id,
      deletedAt: null,
    })
      .select("gallery")
      .lean();

    if (!wedding) {
      throw new ApiError(404, "NOT_FOUND", "Wedding workspace not found.");
    }

    const baseUrl = resolveBaseUrl();
    const galleryUrl = new URL(`/g/${wedding.gallery.shareToken}`, baseUrl).toString();

    return apiOk({
      galleryUrl,
      isEnabled: wedding.gallery.isEnabled,
      guestUploadEnabled: wedding.gallery.guestUploadEnabled,
    });
  } catch (err) {
    return apiError(err);
  }
}
