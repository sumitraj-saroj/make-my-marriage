import { z } from "zod";
import { isValidCalendarDate, parseYouTubeVideoId } from "@/lib/workspace/helpers";
import { COMMON_TIMEZONES } from "@/lib/workspace/labels";

const validTimeZoneSet = new Set<string>(COMMON_TIMEZONES);

export function isValidTimeZone(tz: string): boolean {
  if (validTimeZoneSet.has(tz)) return true;
  try {
    Intl.DateTimeFormat(undefined, { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

export const weddingLocationInputSchema = z.object({
  formattedAddress: z
    .string()
    .trim()
    .min(2, "Please enter the wedding city or venue location.")
    .max(300, "Location must be 300 characters or fewer."),
  city: z.string().trim().max(120).optional().nullable(),
  state: z.string().trim().max(120).optional().nullable(),
  country: z.string().trim().max(120).optional().nullable(),
  latitude: z.number().min(-90).max(90).optional().nullable(),
  longitude: z.number().min(-180).max(180).optional().nullable(),
  googlePlaceId: z.string().trim().max(200).optional().nullable(),
});

export const updateWeddingSchema = z
  .object({
    brideName: z
      .string()
      .trim()
      .min(1, "Please enter the bride's name.")
      .max(80, "Bride's name must be 80 characters or fewer.")
      .optional(),
    groomName: z
      .string()
      .trim()
      .min(1, "Please enter the groom's name.")
      .max(80, "Groom's name must be 80 characters or fewer.")
      .optional(),
    title: z
      .string()
      .trim()
      .min(1, "Please enter a wedding title.")
      .max(180, "Wedding title must be 180 characters or fewer.")
      .optional(),
    description: z
      .string()
      .trim()
      .max(1000, "Description must be 1000 characters or fewer.")
      .nullable()
      .optional(),
    weddingDate: z
      .string()
      .trim()
      .refine(isValidCalendarDate, "Please select a valid wedding date (YYYY-MM-DD).")
      .optional(),
    timeZone: z
      .string()
      .trim()
      .refine(isValidTimeZone, "Please select a valid timezone.")
      .optional(),
    location: weddingLocationInputSchema.optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Provide at least one field to update.",
  });

export const updateWebsiteSchema = z
  .object({
    theme: z
      .enum(["classic_indian", "minimal_elegant", "modern_celebration"])
      .optional(),
    isPublished: z.boolean().optional(),
    welcomeMessage: z
      .string()
      .trim()
      .max(1000, "Welcome message must be 1000 characters or fewer.")
      .nullable()
      .optional(),
    showGallery: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Provide at least one website field to update.",
  });

export const updateGallerySchema = z
  .object({
    isEnabled: z.boolean().optional(),
    guestUploadEnabled: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Provide at least one gallery field to update.",
  });

export const updateLivestreamSchema = z.object({
  youtubeUrl: z
    .string()
    .trim()
    .max(500, "YouTube URL must be 500 characters or fewer.")
    .nullable()
    .refine(
      (val) => {
        if (val === null || val === "") return true;
        return Boolean(parseYouTubeVideoId(val));
      },
      "Enter a valid YouTube Live URL (youtube.com/watch?v=..., youtu.be/..., or /live/...)."
    ),
});

export type UpdateWeddingInput = z.infer<typeof updateWeddingSchema>;
export type UpdateWebsiteInput = z.infer<typeof updateWebsiteSchema>;
export type UpdateGalleryInput = z.infer<typeof updateGallerySchema>;
export type UpdateLivestreamInput = z.infer<typeof updateLivestreamSchema>;
