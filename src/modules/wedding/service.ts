import mongoose from "mongoose";
import { ApiError } from "@/lib/api/response";
import { connectToDatabase } from "@/lib/db/mongoose";
import { getWeddingCountdown } from "@/lib/format/countdown";
import { generateGalleryShareToken } from "@/lib/security/tokens";
import type { CreateWeddingInput } from "@/lib/validation/auth";
import type {
  UpdateGalleryInput,
  UpdateLivestreamInput,
  UpdateWeddingInput,
  UpdateWebsiteInput,
} from "@/lib/validation/wedding";
import { parseYouTubeVideoId, slugifyWebsiteSlug } from "@/lib/workspace/helpers";
import { signR2KeyOrNull } from "@/lib/storage/r2";
import { zonedDateTimeToIso } from "@/lib/workspace/labels";
import { Event } from "@/models/Event";
import { Expense } from "@/models/Expense";
import { Guest } from "@/models/Guest";
import { Membership } from "@/models/Membership";
import { Task } from "@/models/Task";
import { Vendor } from "@/models/Vendor";
import { Wedding, type WeddingDoc } from "@/models/Wedding";

async function resolveUniqueWeddingSlug(
  brideName: string,
  groomName: string,
  weddingDate: string,
  session: mongoose.ClientSession
): Promise<string> {
  const datePart = weddingDate.replace(/-/g, "");
  const bridePart = slugifyWebsiteSlug(brideName) || "bride";
  const groomPart = slugifyWebsiteSlug(groomName) || "groom";
  const baseSlug = `${bridePart}-${groomPart}-${datePart}`;

  let candidate = baseSlug;
  let suffix = 2;
  while (await Wedding.exists({ "website.slug": candidate }).session(session)) {
    candidate = `${baseSlug}-${suffix}`;
    suffix += 1;
  }
  return candidate;
}

function classifyDuplicateKeyError(
  err: unknown
): "USER_MEMBERSHIP" | "SLUG_OR_TOKEN" | null {
  const mongoErr = err as {
    code?: number;
    keyPattern?: Record<string, number>;
    message?: string;
  };
  if (mongoErr?.code !== 11000) return null;

  const keys = Object.keys(mongoErr.keyPattern ?? {});
  const msg = mongoErr.message ?? "";
  if (keys.includes("userId") || msg.includes("userId_1")) {
    return "USER_MEMBERSHIP";
  }
  return "SLUG_OR_TOKEN";
}

export function serializeWeddingDto(
  wedding: WeddingDoc,
  coverDataUrl: string | null = null
) {
  return {
    id: wedding._id.toString(),
    brideName: wedding.brideName,
    groomName: wedding.groomName,
    title: wedding.title,
    description: wedding.description ?? "",
    weddingDate: wedding.weddingDate,
    timeZone: wedding.timeZone,
    coverDataUrl,
    location: {
      formattedAddress: wedding.location.formattedAddress,
      city: wedding.location.city ?? "",
      state: wedding.location.state ?? "",
      country: wedding.location.country ?? "India",
      latitude: wedding.location.latitude ?? null,
      longitude: wedding.location.longitude ?? null,
      googlePlaceId: wedding.location.googlePlaceId ?? null,
    },
    website: {
      slug: wedding.website.slug,
      theme: wedding.website.theme,
      isPublished: wedding.website.isPublished,
      welcomeMessage: wedding.website.welcomeMessage ?? "",
      showGallery: wedding.website.showGallery,
    },
    gallery: {
      isEnabled: wedding.gallery.isEnabled,
      guestUploadEnabled: wedding.gallery.guestUploadEnabled,
    },
    livestream: {
      youtubeUrl: wedding.livestream?.youtubeUrl ?? null,
      videoId: wedding.livestream?.videoId ?? null,
    },
  };
}

export async function serializeWeddingDtoWithSignedCover(wedding: WeddingDoc) {
  const coverDataUrl = await signR2KeyOrNull(wedding.coverPhotoKey);
  return serializeWeddingDto(wedding, coverDataUrl);
}

export async function createWeddingForUser(params: {
  userId: string;
  hasExistingMembership: boolean;
  input: CreateWeddingInput;
}) {
  const { userId: rawUserId, hasExistingMembership, input } = params;

  if (hasExistingMembership) {
    throw new ApiError(
      409,
      "CONFLICT",
      "Your account already belongs to a wedding workspace.",
      { subCode: "ALREADY_HAS_WEDDING" }
    );
  }

  await connectToDatabase();
  const userId = new mongoose.Types.ObjectId(rawUserId);
  const title = input.title?.trim() || `${input.groomName} & ${input.brideName}`;

  const maxAttempts = 3;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const dbSession = await mongoose.startSession();
    try {
      let createdWeddingId = "";
      let createdMembershipId = "";
      let createdSlug = "";

      await dbSession.withTransaction(async () => {
        const existingMembership = await Membership.exists({ userId }).session(dbSession);
        if (existingMembership) {
          throw new ApiError(
            409,
            "CONFLICT",
            "Your account already belongs to a wedding workspace.",
            { subCode: "ALREADY_HAS_WEDDING" }
          );
        }

        const slug = await resolveUniqueWeddingSlug(
          input.brideName,
          input.groomName,
          input.weddingDate,
          dbSession
        );
        const shareToken = generateGalleryShareToken();

        const [wedding] = await Wedding.create(
          [
            {
              brideName: input.brideName,
              groomName: input.groomName,
              title,
              description: input.description?.trim() || null,
              weddingDate: input.weddingDate,
              timeZone: input.timeZone,
              coverPhotoKey: null,
              location: {
                formattedAddress: input.location.formattedAddress,
                city: input.location.city?.trim() || null,
                state: input.location.state?.trim() || null,
                country: input.location.country?.trim() || "India",
                latitude: input.location.latitude ?? null,
                longitude: input.location.longitude ?? null,
                googlePlaceId: input.location.googlePlaceId ?? null,
              },
              website: {
                slug,
                theme: input.websiteTheme ?? "classic_indian",
                isPublished: input.isPublished ?? false,
                welcomeMessage: input.welcomeMessage?.trim() || null,
                showGallery: false,
              },
              gallery: {
                shareToken,
                isEnabled: true,
                guestUploadEnabled: true,
              },
              livestream: {
                youtubeUrl: null,
                videoId: null,
              },
              createdBy: userId,
              deletedAt: null,
            },
          ],
          { session: dbSession }
        );

        const [membership] = await Membership.create(
          [
            {
              weddingId: wedding._id,
              userId,
              role: "ADMIN",
            },
          ],
          { session: dbSession }
        );

        if (input.starterEvents && input.starterEvents.length > 0) {
          await Event.insertMany(
            input.starterEvents.map((ev) => ({
              weddingId: wedding._id,
              name: ev.name,
              type: ev.type,
              startsAt: new Date(ev.startsAt),
              endsAt: ev.endsAt ? new Date(ev.endsAt) : null,
              venueName: ev.venueName ?? null,
              address: ev.address ?? input.location.formattedAddress,
              mapUrl: ev.mapUrl ?? null,
              description: ev.description ?? null,
              dressCode: ev.dressCode ?? null,
              coverPhotoKey: null,
            })),
            { session: dbSession }
          );
        }

        createdWeddingId = wedding._id.toString();
        createdMembershipId = membership._id.toString();
        createdSlug = slug;
      });

      return {
        wedding: {
          id: createdWeddingId,
          brideName: input.brideName,
          groomName: input.groomName,
          title,
          weddingDate: input.weddingDate,
          timeZone: input.timeZone,
          location: {
            formattedAddress: input.location.formattedAddress,
            city: input.location.city?.trim() || null,
            state: input.location.state?.trim() || null,
            country: input.location.country?.trim() || "India",
          },
          website: {
            slug: createdSlug,
            theme: input.websiteTheme ?? ("classic_indian" as const),
            isPublished: input.isPublished ?? false,
            welcomeMessage: input.welcomeMessage?.trim() || null,
            showGallery: false,
          },
        },
        membership: {
          id: createdMembershipId,
          weddingId: createdWeddingId,
          role: "ADMIN" as const,
        },
      };
    } catch (err: unknown) {
      const dupKind = classifyDuplicateKeyError(err);
      if (dupKind === "USER_MEMBERSHIP") {
        throw new ApiError(
          409,
          "CONFLICT",
          "Your account already belongs to a wedding workspace.",
          { subCode: "ALREADY_HAS_WEDDING" }
        );
      }
      if (dupKind === "SLUG_OR_TOKEN" && attempt < maxAttempts) {
        continue;
      }
      if (dupKind === "SLUG_OR_TOKEN") {
        throw new ApiError(
          409,
          "CONFLICT",
          "Could not allocate a unique wedding URL. Please try again."
        );
      }
      throw err;
    } finally {
      await dbSession.endSession();
    }
  }

  throw new ApiError(500, "INTERNAL_ERROR", "Unable to create wedding workspace.");
}

export async function getCurrentWedding(weddingId: string) {
  await connectToDatabase();
  const wedding = await Wedding.findOne({
    _id: new mongoose.Types.ObjectId(weddingId),
    deletedAt: null,
  })
    .select("-gallery.shareToken")
    .lean();

  if (!wedding) {
    throw new ApiError(404, "NOT_FOUND", "Wedding workspace not found.");
  }

  return serializeWeddingDtoWithSignedCover(wedding as WeddingDoc);
}

export async function updateCurrentWedding(weddingId: string, input: UpdateWeddingInput) {
  await connectToDatabase();
  const updateSet: Record<string, unknown> = {};

  if (input.brideName !== undefined) updateSet.brideName = input.brideName;
  if (input.groomName !== undefined) updateSet.groomName = input.groomName;
  if (input.title !== undefined) updateSet.title = input.title;
  if (input.description !== undefined) {
    updateSet.description = input.description?.trim() || null;
  }
  if (input.weddingDate !== undefined) updateSet.weddingDate = input.weddingDate;
  if (input.timeZone !== undefined) updateSet.timeZone = input.timeZone;
  if (input.location !== undefined) {
    updateSet["location.formattedAddress"] = input.location.formattedAddress;
    updateSet["location.city"] = input.location.city?.trim() || null;
    updateSet["location.state"] = input.location.state?.trim() || null;
    updateSet["location.country"] = input.location.country?.trim() || "India";
    if (input.location.latitude !== undefined) {
      updateSet["location.latitude"] = input.location.latitude;
    }
    if (input.location.longitude !== undefined) {
      updateSet["location.longitude"] = input.location.longitude;
    }
    if (input.location.googlePlaceId !== undefined) {
      updateSet["location.googlePlaceId"] = input.location.googlePlaceId;
    }
  }

  const wedding = await Wedding.findOneAndUpdate(
    { _id: new mongoose.Types.ObjectId(weddingId), deletedAt: null },
    { $set: updateSet },
    { returnDocument: "after", runValidators: true }
  )
    .select("-gallery.shareToken")
    .lean();

  if (!wedding) {
    throw new ApiError(404, "NOT_FOUND", "Wedding workspace not found.");
  }

  return serializeWeddingDtoWithSignedCover(wedding as WeddingDoc);
}

export async function updateCurrentWebsite(weddingId: string, input: UpdateWebsiteInput) {
  await connectToDatabase();
  const updateSet: Record<string, unknown> = {};

  if (input.theme !== undefined) updateSet["website.theme"] = input.theme;
  if (input.isPublished !== undefined) updateSet["website.isPublished"] = input.isPublished;
  if (input.welcomeMessage !== undefined) {
    updateSet["website.welcomeMessage"] = input.welcomeMessage?.trim() || null;
  }
  if (input.showGallery !== undefined) updateSet["website.showGallery"] = input.showGallery;

  const wedding = await Wedding.findOneAndUpdate(
    { _id: new mongoose.Types.ObjectId(weddingId), deletedAt: null },
    { $set: updateSet },
    { returnDocument: "after", runValidators: true }
  )
    .select("website")
    .lean();

  if (!wedding) {
    throw new ApiError(404, "NOT_FOUND", "Wedding workspace not found.");
  }

  return {
    slug: wedding.website.slug,
    theme: wedding.website.theme,
    isPublished: wedding.website.isPublished,
    welcomeMessage: wedding.website.welcomeMessage ?? "",
    showGallery: wedding.website.showGallery,
  };
}

export async function updateCurrentGallery(weddingId: string, input: UpdateGalleryInput) {
  await connectToDatabase();
  const updateSet: Record<string, unknown> = {};

  if (input.isEnabled !== undefined) updateSet["gallery.isEnabled"] = input.isEnabled;
  if (input.guestUploadEnabled !== undefined) {
    updateSet["gallery.guestUploadEnabled"] = input.guestUploadEnabled;
  }

  const wedding = await Wedding.findOneAndUpdate(
    { _id: new mongoose.Types.ObjectId(weddingId), deletedAt: null },
    { $set: updateSet },
    { returnDocument: "after", runValidators: true }
  )
    .select("gallery.isEnabled gallery.guestUploadEnabled")
    .lean();

  if (!wedding) {
    throw new ApiError(404, "NOT_FOUND", "Wedding workspace not found.");
  }

  return {
    isEnabled: wedding.gallery.isEnabled,
    guestUploadEnabled: wedding.gallery.guestUploadEnabled,
  };
}

export async function updateCurrentLivestream(
  weddingId: string,
  input: UpdateLivestreamInput
) {
  await connectToDatabase();
  const rawUrl = input.youtubeUrl?.trim() || null;
  let videoId: string | null = null;

  if (rawUrl) {
    videoId = parseYouTubeVideoId(rawUrl);
    if (!videoId) {
      throw new ApiError(
        400,
        "VALIDATION_ERROR",
        "Enter a valid YouTube Live URL (youtube.com/watch?v=..., youtu.be/..., or /live/...).",
        { fieldErrors: { youtubeUrl: ["Invalid YouTube URL."] } }
      );
    }
  }

  const wedding = await Wedding.findOneAndUpdate(
    { _id: new mongoose.Types.ObjectId(weddingId), deletedAt: null },
    {
      $set: {
        "livestream.youtubeUrl": rawUrl,
        "livestream.videoId": videoId,
      },
    },
    { returnDocument: "after", runValidators: true }
  )
    .select("livestream")
    .lean();

  if (!wedding) {
    throw new ApiError(404, "NOT_FOUND", "Wedding workspace not found.");
  }

  return {
    youtubeUrl: wedding.livestream?.youtubeUrl ?? null,
    videoId: wedding.livestream?.videoId ?? null,
  };
}

export async function getDashboardSummary(weddingId: string) {
  await connectToDatabase();
  const wId = new mongoose.Types.ObjectId(weddingId);

  const wedding = await Wedding.findOne({ _id: wId, deletedAt: null })
    .select("title weddingDate timeZone")
    .lean();

  if (!wedding) {
    throw new ApiError(404, "NOT_FOUND", "Wedding workspace not found.");
  }

  const timeZone = wedding.timeZone || "Asia/Kolkata";
  const todayInTz = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  const startOfToday = new Date(zonedDateTimeToIso(todayInTz, "00:00", timeZone));

  const [
    eventsCount,
    tasksTotal,
    tasksCompleted,
    guestInvitations,
    rsvpResponded,
    attendingAgg,
    expenseAgg,
    vendorsCount,
    upcomingEvents,
    upcomingTasks,
  ] = await Promise.all([
    Event.countDocuments({ weddingId: wId }),
    Task.countDocuments({ weddingId: wId }),
    Task.countDocuments({ weddingId: wId, status: "COMPLETED" }),
    Guest.countDocuments({ weddingId: wId }),
    Guest.countDocuments({ weddingId: wId, "rsvp.status": { $ne: "PENDING" } }),
    Guest.aggregate<{ total: number }>([
      { $match: { weddingId: wId } },
      { $group: { _id: null, total: { $sum: "$rsvp.attendingCount" } } },
    ]),
    Expense.aggregate<{ total: number }>([
      { $match: { weddingId: wId } },
      { $group: { _id: null, total: { $sum: "$amountPaise" } } },
    ]),
    Vendor.countDocuments({ weddingId: wId }),
    Event.find({ weddingId: wId, startsAt: { $gte: startOfToday } })
      .sort({ startsAt: 1, _id: 1 })
      .limit(5)
      .lean(),
    Task.find({ weddingId: wId, status: { $ne: "COMPLETED" }, dueDate: { $ne: null } })
      .sort({ dueDate: 1, createdAt: 1 })
      .limit(5)
      .lean(),
  ]);

  const countdown = getWeddingCountdown(wedding.weddingDate, wedding.timeZone);
  const phase =
    countdown.daysRemaining > 0
      ? "UPCOMING"
      : countdown.daysRemaining === 0
        ? "WEDDING_DAY"
        : "COMPLETED";

  return {
    wedding: {
      title: wedding.title,
      weddingDate: wedding.weddingDate,
      timeZone: wedding.timeZone,
    },
    countdown: {
      daysRemaining: countdown.daysRemaining,
      phase,
    },
    counts: {
      events: eventsCount,
      tasksTotal,
      tasksCompleted,
      guestInvitations,
      rsvpResponded,
      attendingPeople: attendingAgg[0]?.total ?? 0,
      totalExpensesPaise: expenseAgg[0]?.total ?? 0,
      vendors: vendorsCount,
    },
    upcomingEvents: upcomingEvents.map((ev) => ({
      id: ev._id.toString(),
      name: ev.name,
      type: ev.type,
      startsAt: ev.startsAt.toISOString(),
      endsAt: ev.endsAt ? ev.endsAt.toISOString() : null,
      venueName: ev.venueName ?? "",
      dressCode: ev.dressCode ?? "",
    })),
    upcomingTasks: upcomingTasks.map((t) => ({
      id: t._id.toString(),
      title: t.title,
      priority: t.priority,
      status: t.status,
      dueDate: t.dueDate ? t.dueDate.toISOString().slice(0, 10) : null,
    })),
  };
}
