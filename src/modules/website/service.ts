import { connectToDatabase } from "@/lib/db/mongoose";
import { createInitialWorkspaceState } from "@/lib/workspace/seed";
import { Event, type EventDoc } from "@/models/Event";
import { Wedding } from "@/models/Wedding";
import {
  serializeEventDto,
  serializeEventsWithSignedCovers,
} from "@/modules/event/service";
import { signR2KeyOrNull } from "@/lib/storage/r2";
import { listSignedGalleryPreviewPhotos } from "@/modules/gallery/service";
import type { WeddingEvent, WeddingPhoto, WeddingProfile } from "@/types/wedding";

export type PublicWebsiteLookupResult =
  | {
      kind: "READY";
      isDemo: boolean;
      isDraftPreview: boolean;
      wedding: WeddingProfile;
      events: WeddingEvent[];
      photos: WeddingPhoto[];
    }
  | {
      kind: "NOT_FOUND";
    };

export async function getPublicWebsiteBySlug(
  rawSlug: string,
  options?: { allowDraftForWeddingId?: string | null }
): Promise<PublicWebsiteLookupResult> {
  const normalizedSlug = rawSlug.trim().toLowerCase();
  if (!normalizedSlug) {
    return { kind: "NOT_FOUND" };
  }

  try {
    await connectToDatabase();
    const wedding = await Wedding.findOne({
      "website.slug": normalizedSlug,
      deletedAt: null,
    })
      .select("-gallery.shareToken")
      .lean();

    if (wedding) {
      const canViewDraft = Boolean(
        options?.allowDraftForWeddingId &&
          options.allowDraftForWeddingId === wedding._id.toString()
      );

      if (!wedding.website.isPublished && !canViewDraft) {
        return { kind: "NOT_FOUND" };
      }

      const eventDocs = await Event.find({ weddingId: wedding._id })
        .sort({ startsAt: 1, _id: 1 })
        .lean();

      const profile: WeddingProfile = {
        id: wedding._id.toString(),
        brideName: wedding.brideName,
        groomName: wedding.groomName,
        title: wedding.title,
        description: wedding.description ?? "",
        weddingDate: wedding.weddingDate,
        timeZone: wedding.timeZone,
        coverLabel: `${wedding.groomName} & ${wedding.brideName}`,
        coverDataUrl: null,
        location: {
          formattedAddress: wedding.location.formattedAddress,
          city: wedding.location.city ?? "",
          state: wedding.location.state ?? "",
          country: wedding.location.country ?? "India",
        },
        website: {
          slug: wedding.website.slug,
          theme: wedding.website.theme,
          isPublished: wedding.website.isPublished,
          welcomeMessage: wedding.website.welcomeMessage ?? "",
          showGallery: wedding.website.showGallery,
        },
        gallery: {
          shareToken: "",
          isEnabled: wedding.gallery.isEnabled,
          guestUploadEnabled: wedding.gallery.guestUploadEnabled,
        },
        livestream: {
          youtubeUrl: wedding.livestream?.youtubeUrl ?? null,
          videoId: wedding.livestream?.videoId ?? null,
        },
      };

      const [signedWeddingCover, signedEvents, previewPhotos] = await Promise.all([
        signR2KeyOrNull(wedding.coverPhotoKey),
        serializeEventsWithSignedCovers(eventDocs as EventDoc[]),
        wedding.website.showGallery && wedding.gallery.isEnabled
          ? listSignedGalleryPreviewPhotos(wedding._id.toString(), 6)
          : Promise.resolve([]),
      ]);

      return {
        kind: "READY",
        isDemo: false,
        isDraftPreview: !wedding.website.isPublished,
        wedding: {
          ...profile,
          coverDataUrl: signedWeddingCover,
        },
        events: signedEvents,
        photos: previewPhotos,
      };
    }
  } catch {
    // Allow demo fallback even if MongoDB is unavailable during static/offline preview
  }

  const demoSeed = createInitialWorkspaceState();
  if (normalizedSlug === demoSeed.wedding.website.slug) {
    return {
      kind: "READY",
      isDemo: true,
      isDraftPreview: false,
      wedding: demoSeed.wedding,
      events: demoSeed.events,
      photos: demoSeed.photos,
    };
  }

  return { kind: "NOT_FOUND" };
}
