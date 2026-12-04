import mongoose from "mongoose";
import { ApiError } from "@/lib/api/response";
import { connectToDatabase } from "@/lib/db/mongoose";
import { generateGalleryShareToken } from "@/lib/security/tokens";
import type { CreateWeddingInput } from "@/lib/validation/auth";
import { slugifyWebsiteSlug } from "@/lib/workspace/helpers";
import { Membership } from "@/models/Membership";
import { Wedding } from "@/models/Wedding";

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
