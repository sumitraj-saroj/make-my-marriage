import { z } from "zod";
import { isSafeHttpUrl } from "@/lib/workspace/helpers";

const objectIdRegex = /^[a-fA-F0-9]{24}$/;
export const objectIdStringSchema = z
  .string()
  .trim()
  .regex(objectIdRegex, "Invalid identifier format.");

/**
 * Normalize blank or whitespace-only string inputs to null before Zod validation.
 */
export function blankToNull(val: unknown): unknown {
  return typeof val === "string" && val.trim() === "" ? null : val;
}

export const optionalObjectIdSchema = z.preprocess(
  blankToNull,
  objectIdStringSchema.nullable().optional()
);

export function optionalTrimmedText(max: number, fieldLabel: string) {
  return z.preprocess(
    blankToNull,
    z
      .string()
      .trim()
      .max(max, `${fieldLabel} must be ${max} characters or fewer.`)
      .nullable()
      .optional()
  );
}

export function optionalHttpUrlSchema(fieldLabel = "URL", max = 1000) {
  return z.preprocess(
    blankToNull,
    z
      .string()
      .trim()
      .max(max, `${fieldLabel} must be ${max} characters or fewer.`)
      .refine((val) => isSafeHttpUrl(val), `${fieldLabel} must start with http:// or https://.`)
      .nullable()
      .optional()
  );
}
