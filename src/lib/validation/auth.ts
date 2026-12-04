import { z } from "zod";
import { isValidCalendarDate } from "@/lib/workspace/helpers";
import { createEventSchema } from "./events";
import { isValidTimeZone, weddingLocationInputSchema } from "./wedding";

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
  location: weddingLocationInputSchema,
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
  starterEvents: z
    .array(createEventSchema)
    .max(12, "You can include up to 12 starter ceremonies during onboarding.")
    .optional()
    .default([]),
});

export type SignupInput = z.infer<typeof signupSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
export type CreateWeddingInput = z.infer<typeof createWeddingSchema>;
