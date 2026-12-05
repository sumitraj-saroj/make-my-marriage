import { z } from "zod";
import { isValidEmail } from "@/lib/workspace/helpers";
import { VENDOR_CATEGORIES } from "@/models/Vendor";
import {
  blankToNull,
  optionalHttpUrlSchema,
  optionalTrimmedText,
} from "./common";
import { objectIdStringSchema } from "./guests";

const optionalVendorEmail = z.preprocess(
  blankToNull,
  z
    .string()
    .trim()
    .max(254, "Email must be 254 characters or fewer.")
    .refine(isValidEmail, "Please enter a valid email address or leave email blank.")
    .nullable()
    .optional()
);

export const createVendorSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Please enter the vendor name.")
    .max(150, "Vendor name must be 150 characters or fewer."),
  category: z.enum(VENDOR_CATEGORIES),
  contactPerson: optionalTrimmedText(120, "Contact person").default(null),
  phone: optionalTrimmedText(40, "Phone number").default(null),
  email: optionalVendorEmail.default(null),
  address: optionalTrimmedText(300, "Address").default(null),
  website: optionalHttpUrlSchema("Website URL").default(null),
  agreedCostPaise: z
    .number()
    .int("Agreed cost must be a whole number of paise.")
    .min(0, "Agreed cost must be 0 or higher.")
    .max(100_000_000_000, "Agreed cost is too large.")
    .nullable()
    .optional()
    .default(null),
  eventIds: z
    .array(objectIdStringSchema)
    .max(100, "Cannot link more than 100 ceremonies.")
    .default([]),
  notes: optionalTrimmedText(1000, "Notes").default(null),
  source: z.enum(["MANUAL", "GOOGLE_PLACES"]).optional().default("MANUAL"),
  externalPlaceId: optionalTrimmedText(200, "External place ID").default(null),
});

export const updateVendorSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "Please enter the vendor name.")
      .max(150, "Vendor name must be 150 characters or fewer.")
      .optional(),
    category: z.enum(VENDOR_CATEGORIES).optional(),
    contactPerson: optionalTrimmedText(120, "Contact person"),
    phone: optionalTrimmedText(40, "Phone number"),
    email: optionalVendorEmail,
    address: optionalTrimmedText(300, "Address"),
    website: optionalHttpUrlSchema("Website URL"),
    agreedCostPaise: z
      .number()
      .int("Agreed cost must be a whole number of paise.")
      .min(0, "Agreed cost must be 0 or higher.")
      .max(100_000_000_000, "Agreed cost is too large.")
      .nullable()
      .optional(),
    eventIds: z
      .array(objectIdStringSchema)
      .max(100, "Cannot link more than 100 ceremonies.")
      .optional(),
    notes: optionalTrimmedText(1000, "Notes"),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: "Provide at least one vendor field to update.",
  });

export type CreateVendorInput = z.infer<typeof createVendorSchema>;
export type UpdateVendorInput = z.infer<typeof updateVendorSchema>;
