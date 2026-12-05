import { z } from "zod";
import { isValidEmail } from "@/lib/workspace/helpers";

const objectIdRegex = /^[a-fA-F0-9]{24}$/;
export const objectIdStringSchema = z
  .string()
  .trim()
  .regex(objectIdRegex, "Invalid identifier format.");

const optionalGuestEmail = z
  .string()
  .trim()
  .max(254, "Email must be 254 characters or fewer.")
  .refine((val) => val === "" || isValidEmail(val), {
    message: "Please enter a valid email address or leave email blank.",
  })
  .nullable()
  .optional()
  .transform((val) => (val && val.trim() ? val.trim() : null));

const optionalGuestPhone = z
  .string()
  .trim()
  .max(40, "Phone number must be 40 characters or fewer.")
  .nullable()
  .optional()
  .transform((val) => (val && val.trim() ? val.trim() : null));

const optionalGuestNotes = z
  .string()
  .trim()
  .max(500, "Notes must be 500 characters or fewer.")
  .nullable()
  .optional()
  .transform((val) => (val && val.trim() ? val.trim() : null));

export const createGuestSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Please enter the guest or family name.")
    .max(120, "Guest name must be 120 characters or fewer."),
  email: optionalGuestEmail,
  phone: optionalGuestPhone,
  maxGuests: z
    .number()
    .int("Maximum guests must be a whole number.")
    .min(1, "Maximum guests must be at least 1.")
    .max(10000, "Maximum guests must be 10,000 or fewer.")
    .default(1),
  invitedEventIds: z
    .array(objectIdStringSchema)
    .max(100, "Cannot invite to more than 100 events.")
    .default([]),
  notes: optionalGuestNotes,
});

export const updateGuestSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "Please enter the guest or family name.")
      .max(120, "Guest name must be 120 characters or fewer.")
      .optional(),
    email: optionalGuestEmail,
    phone: optionalGuestPhone,
    maxGuests: z
      .number()
      .int("Maximum guests must be a whole number.")
      .min(1, "Maximum guests must be at least 1.")
      .max(10000, "Maximum guests must be 10,000 or fewer.")
      .optional(),
    invitedEventIds: z
      .array(objectIdStringSchema)
      .max(100, "Cannot invite to more than 100 events.")
      .optional(),
    notes: optionalGuestNotes,
    version: z.number().int().min(0).optional(),
  })
  .refine(
    (data) =>
      Object.keys(data).some((k) => k !== "version" && data[k as keyof typeof data] !== undefined),
    { message: "Provide at least one guest field to update." }
  );

export const importGuestsSchema = z.object({
  rows: z
    .array(
      z.object({
        name: z.string().trim().max(120),
        email: z.string().trim().max(254).nullable().optional(),
        phone: z.string().trim().max(40).nullable().optional(),
        maxGuests: z.number().optional(),
        notes: z.string().trim().max(500).nullable().optional(),
      })
    )
    .min(1, "Provide at least one guest row to import.")
    .max(500, "You can import up to 500 guests per batch."),
  defaultEventIds: z
    .array(objectIdStringSchema)
    .max(100)
    .default([]),
});

export const sendBulkInvitesSchema = z
  .object({
    scope: z.enum(["ALL_UNSENT", "SELECTED"]).default("ALL_UNSENT"),
    guestIds: z.array(objectIdStringSchema).max(500).optional(),
  })
  .refine(
    (data) => data.scope !== "SELECTED" || (data.guestIds && data.guestIds.length > 0),
    { message: "Select at least one guest when scope is SELECTED." }
  );

export const sendBulkRemindersSchema = z
  .object({
    scope: z.enum(["ALL_PENDING_RSVP", "SELECTED"]).default("ALL_PENDING_RSVP"),
    guestIds: z.array(objectIdStringSchema).max(500).optional(),
  })
  .refine(
    (data) => data.scope !== "SELECTED" || (data.guestIds && data.guestIds.length > 0),
    { message: "Select at least one guest when scope is SELECTED." }
  );

export const submitPublicRsvpSchema = z
  .object({
    status: z.enum(["ATTENDING", "NOT_ATTENDING"]),
    attendingCount: z.number().int().min(0).max(10000),
    version: z.number().int().min(0),
  })
  .refine(
    (data) =>
      data.status === "NOT_ATTENDING"
        ? data.attendingCount === 0
        : data.attendingCount >= 1,
    {
      message: "Attending count must be at least 1 when attending, or 0 when not attending.",
    }
  );

export type CreateGuestInput = z.infer<typeof createGuestSchema>;
export type UpdateGuestInput = z.infer<typeof updateGuestSchema>;
export type ImportGuestsInput = z.infer<typeof importGuestsSchema>;
export type SendBulkInvitesInput = z.infer<typeof sendBulkInvitesSchema>;
export type SendBulkRemindersInput = z.infer<typeof sendBulkRemindersSchema>;
export type SubmitPublicRsvpInput = z.infer<typeof submitPublicRsvpSchema>;
