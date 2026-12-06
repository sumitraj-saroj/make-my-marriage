import { z } from "zod";
import { optionalObjectIdSchema } from "@/lib/validation/common";
import { MAX_PHOTO_SIZE_BYTES } from "@/lib/workspace/helpers";

export const allowedImageMimeSchema = z.enum([
  "image/jpeg",
  "image/png",
  "image/heic",
  "image/heif",
  "image/webp",
]);

export const photoSizeBytesSchema = z
  .number()
  .int()
  .min(1, "Photo file cannot be empty.")
  .max(MAX_PHOTO_SIZE_BYTES, "Photos must be 15 MB or smaller.");

export const photoUploadIntentSchema = z.object({
  mimeType: allowedImageMimeSchema,
  sizeBytes: photoSizeBytesSchema,
  albumEventId: optionalObjectIdSchema,
});

export const photoConfirmSchema = z.object({
  photoId: z.string().trim().min(1, "Photo ID is required."),
});

const targetEnum = z.enum(["WEDDING", "EVENT"]);

export const coverUploadIntentSchema = z
  .object({
    target: targetEnum.optional(),
    targetType: targetEnum.optional(),
    eventId: optionalObjectIdSchema,
    mimeType: allowedImageMimeSchema,
    sizeBytes: photoSizeBytesSchema,
  })
  .transform((data) => ({
    targetType: data.target ?? data.targetType ?? "WEDDING",
    eventId: data.eventId,
    mimeType: data.mimeType,
    sizeBytes: data.sizeBytes,
  }));

export const coverConfirmSchema = z
  .object({
    target: targetEnum.optional(),
    targetType: targetEnum.optional(),
    eventId: optionalObjectIdSchema,
    uploadKey: z.string().trim().min(1).max(300),
    mimeType: allowedImageMimeSchema,
    sizeBytes: photoSizeBytesSchema,
  })
  .transform((data) => ({
    targetType: data.target ?? data.targetType ?? "WEDDING",
    eventId: data.eventId,
    uploadKey: data.uploadKey,
    mimeType: data.mimeType,
    sizeBytes: data.sizeBytes,
  }));

export type PhotoUploadIntentInput = z.infer<typeof photoUploadIntentSchema>;
export type PhotoConfirmInput = z.infer<typeof photoConfirmSchema>;
export type CoverUploadIntentInput = z.infer<typeof coverUploadIntentSchema>;
export type CoverConfirmInput = z.infer<typeof coverConfirmSchema>;
