import { z } from "zod";
import { EVENT_TYPES } from "@/models/Event";
import { optionalHttpUrlSchema, optionalTrimmedText } from "./common";

function isIsoDateTimeString(value: string): boolean {
  const ms = Date.parse(value);
  return !Number.isNaN(ms);
}

const optionalMapUrl = optionalHttpUrlSchema("Map URL", 1000);

export const createEventSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "Please enter an event name.")
      .max(100, "Event name must be 100 characters or fewer."),
    type: z.enum(EVENT_TYPES).optional().default("CUSTOM"),
    startsAt: z
      .string()
      .trim()
      .refine(isIsoDateTimeString, "Please enter a valid start date and time."),
    endsAt: z
      .string()
      .trim()
      .refine(isIsoDateTimeString, "Please enter a valid end date and time.")
      .nullable()
      .optional()
      .default(null),
    venueName: optionalTrimmedText(150, "Venue name"),
    address: optionalTrimmedText(400, "Address"),
    mapUrl: optionalMapUrl,
    description: optionalTrimmedText(1000, "Description"),
    dressCode: optionalTrimmedText(150, "Dress code"),
  })
  .refine(
    (data) => {
      if (!data.endsAt) return true;
      return new Date(data.endsAt).getTime() > new Date(data.startsAt).getTime();
    },
    {
      message: "End time must be after start time.",
      path: ["endsAt"],
    }
  );

export const updateEventSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "Please enter an event name.")
      .max(100, "Event name must be 100 characters or fewer.")
      .optional(),
    type: z.enum(EVENT_TYPES).optional(),
    startsAt: z
      .string()
      .trim()
      .refine(isIsoDateTimeString, "Please enter a valid start date and time.")
      .optional(),
    endsAt: z
      .string()
      .trim()
      .refine(isIsoDateTimeString, "Please enter a valid end date and time.")
      .nullable()
      .optional(),
    venueName: optionalTrimmedText(150, "Venue name"),
    address: optionalTrimmedText(400, "Address"),
    mapUrl: optionalMapUrl,
    description: optionalTrimmedText(1000, "Description"),
    dressCode: optionalTrimmedText(150, "Dress code"),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Provide at least one field to update.",
  });

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
