import { z } from "zod";

export const MEMBER_ROLES = ["ADMIN", "MANAGER"] as const;

export const inviteMemberSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address.").max(254),
  role: z.enum(MEMBER_ROLES).default("MANAGER"),
});

export const updateMemberRoleSchema = z.object({
  role: z.enum(MEMBER_ROLES),
});

export const acceptMemberInviteSchema = z.object({
  token: z.string().trim().min(16, "Invalid invitation link.").max(256),
  name: z
    .string()
    .trim()
    .min(2, "Full name must be at least 2 characters.")
    .max(100, "Full name must be 100 characters or fewer.")
    .optional(),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters.")
    .max(128, "Password must be 128 characters or fewer.")
    .optional(),
});

export type InviteMemberInput = z.infer<typeof inviteMemberSchema>;
export type UpdateMemberRoleInput = z.infer<typeof updateMemberRoleSchema>;
export type AcceptMemberInviteInput = z.infer<typeof acceptMemberInviteSchema>;
