import { ApiError } from "@/lib/api/response";
import type { MemberRole } from "@/types/wedding";
import {
  getCurrentAuthContext,
  type AuthContext,
  type AuthMembershipSummary,
  type AuthWeddingSummary,
} from "./session";

export interface AuthenticatedWeddingContext extends AuthContext {
  membership: AuthMembershipSummary;
  wedding: AuthWeddingSummary;
}

/**
 * Require a valid authenticated user session (with or without a wedding membership).
 */
export async function requireUser(): Promise<AuthContext> {
  const ctx = await getCurrentAuthContext();
  if (!ctx) {
    throw new ApiError(401, "UNAUTHENTICATED", "Please log in to continue.");
  }
  return ctx;
}

/**
 * Require an authenticated user who belongs to an active wedding, optionally enforcing ADMIN role.
 */
export async function requireWeddingMember(
  minRole?: MemberRole
): Promise<AuthenticatedWeddingContext> {
  const ctx = await requireUser();
  if (!ctx.membership || !ctx.wedding) {
    throw new ApiError(
      403,
      "FORBIDDEN",
      "Create or join a wedding workspace before accessing this resource."
    );
  }

  if (minRole === "ADMIN" && ctx.membership.role !== "ADMIN") {
    throw new ApiError(
      403,
      "FORBIDDEN",
      "Only Wedding Admins can perform this action."
    );
  }

  return ctx as AuthenticatedWeddingContext;
}

export async function requireAdmin(): Promise<AuthenticatedWeddingContext> {
  return requireWeddingMember("ADMIN");
}
