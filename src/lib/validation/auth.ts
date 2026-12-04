import { z } from "zod";
import { COMMON_TIMEZONES } from "@/lib/workspace/labels";

function isValidCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

const validTimeZoneSet = new Set<string>(COMMON_TIMEZONES);

function isValidTimeZone(tz: string): boolean {
  if (validTimeZoneSet.has(tz)) return true;
  try {
    Intl.DateTimeFormat(undefined, { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

export const signupSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Full name must be at least 2 characters.")
    .max(100, "Full name must be 100 characters or fewer."),
  email: z.string().trim().email("Please enter a valid email address.").max(254),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters.")
    .max(128, "Password must be 128 characters or fewer."),
});

export const loginSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address.").max(254),
  password: z.string().min(1, "Please enter your password.").max(128),
  rememberMe: z.boolean().optional().default(true),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address.").max(254),
});

export const resetPasswordSchema = z.object({
  token: z.string().trim().min(16, "Invalid or expired reset link.").max(256),
  newPassword: z
    .string()
    .min(8, "Password must be at least 8 characters.")
    .max(128, "Password must be 128 characters or fewer."),
});

export const createWeddingSchema = z.object({
  brideName: z
    .string()
    .trim()
    .min(1, "Please enter the bride's name.")
    .max(80, "Bride's name must be 80 characters or fewer."),
  groomName: z
    .string()
    .trim()
    .min(1, "Please enter the groom's name.")
    .max(80, "Groom's name must be 80 characters or fewer."),
  title: z.preprocess(
    (val) => (typeof val === "string" && val.trim() === "" ? undefined : val),
    z
      .string()
      .trim()
      .min(1)
      .max(180, "Wedding title must be 180 characters or fewer.")
      .optional()
  ),
  description: z
    .string()
    .trim()
    .max(1000, "Description must be 1000 characters or fewer.")
    .optional()
    .nullable(),
  weddingDate: z
    .string()
    .trim()
    .refine(isValidCalendarDate, "Please select a valid wedding date (YYYY-MM-DD)."),
  timeZone: z
    .string()
    .trim()
    .default("Asia/Kolkata")
    .refine(isValidTimeZone, "Please select a valid timezone."),
  location: z.object({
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
  }),
  websiteTheme: z
    .enum(["classic_indian", "minimal_elegant", "modern_celebration"])
    .optional()
    .default("classic_indian"),
  welcomeMessage: z
    .string()
    .trim()
    .max(1000, "Welcome message must be 1000 characters or fewer.")
    .optional()
    .nullable(),
  isPublished: z.boolean().optional().default(false),
});

export type SignupInput = z.infer<typeof signupSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
export type CreateWeddingInput = z.infer<typeof createWeddingSchema>;
