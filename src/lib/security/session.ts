import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type mongoose from "mongoose";
import { connectToDatabase } from "@/lib/db/mongoose";
import { signR2KeyOrNull } from "@/lib/storage/r2";
import { Membership } from "@/models/Membership";
import { Session } from "@/models/Session";
import { User } from "@/models/User";
import { Wedding } from "@/models/Wedding";
import type { MemberRole } from "@/types/wedding";
import { generateOpaqueToken, sha256Hex } from "./tokens";

export const SESSION_COOKIE_NAME = "mmm_session";
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days per System Design
const LAST_USED_UPDATE_INTERVAL_MS = 60 * 60 * 1000; // 1 hour

export interface AuthUserSummary {
  id: string;
  name: string;
  email: string;
}

export interface AuthMembershipSummary {
  id: string;
  weddingId: string;
  role: MemberRole;
  joinedAt: string;
}

export interface AuthWeddingSummary {
  id: string;
  brideName: string;
  groomName: string;
  title: string;
  description: string;
  weddingDate: string;
  timeZone: string;
  coverDataUrl: string | null;
  location: {
    formattedAddress: string;
    city: string;
    state: string;
    country: string;
  };
  website: {
    slug: string;
    theme: "classic_indian" | "minimal_elegant" | "modern_celebration";
    isPublished: boolean;
    welcomeMessage: string;
    showGallery: boolean;
  };
  gallery: {
    isEnabled: boolean;
    guestUploadEnabled: boolean;
  };
  livestream: {
    youtubeUrl: string | null;
    videoId: string | null;
  };
}

export interface AuthContext {
  sessionId: string;
  user: AuthUserSummary;
  membership: AuthMembershipSummary | null;
  wedding: AuthWeddingSummary | null;
}

/**
 * Create a server-side session in MongoDB and attach the HttpOnly mmm_session cookie.
 */
export async function createSessionAndSetCookie(
  userId: mongoose.Types.ObjectId,
  rememberMe = true
): Promise<void> {
  const rawToken = generateOpaqueToken(32);
  const tokenHash = sha256Hex(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

  await Session.create({
    tokenHash,
    userId,
    lastUsedAt: new Date(),
    expiresAt,
  });

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    ...(rememberMe ? { maxAge: Math.floor(SESSION_TTL_MS / 1000) } : {}),
  });
}

/**
 * Revoke the active session token in MongoDB (if present) and clear the mmm_session cookie.
 */
export async function revokeCurrentSessionAndClearCookie(): Promise<void> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;

  if (rawToken) {
    try {
      await connectToDatabase();
      await Session.deleteOne({ tokenHash: sha256Hex(rawToken) });
    } catch {
      // Always clear cookie even if DB revocation fails
    }
  }

  cookieStore.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

/**
 * Load the authenticated user, membership, and wedding (without capability tokens) from mmm_session.
 */
export async function getCurrentAuthContext(): Promise<AuthContext | null> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!rawToken) return null;

  await connectToDatabase();
  const now = new Date();
  const tokenHash = sha256Hex(rawToken);

  const session = await Session.findOne({
    tokenHash,
    expiresAt: { $gt: now },
  }).lean();

  if (!session) return null;

  const user = await User.findById(session.userId).lean();
  if (!user) return null;

  if (
    !session.lastUsedAt ||
    now.getTime() - new Date(session.lastUsedAt).getTime() > LAST_USED_UPDATE_INTERVAL_MS
  ) {
    void Session.updateOne({ _id: session._id }, { $set: { lastUsedAt: now } }).catch(() => {});
  }

  const membership = await Membership.findOne({ userId: user._id }).lean();
  let weddingSummary: AuthWeddingSummary | null = null;

  if (membership) {
    const wedding = await Wedding.findOne({
      _id: membership.weddingId,
      deletedAt: null,
    })
      .select("-gallery.shareToken")
      .lean();

    if (wedding) {
      const coverDataUrl = await signR2KeyOrNull(wedding.coverPhotoKey);
      weddingSummary = {
        id: wedding._id.toString(),
        brideName: wedding.brideName,
        groomName: wedding.groomName,
        title: wedding.title,
        description: wedding.description ?? "",
        weddingDate: wedding.weddingDate,
        timeZone: wedding.timeZone,
        coverDataUrl,
        location: {
          formattedAddress: wedding.location.formattedAddress,
          city: wedding.location.city ?? "",
          state: wedding.location.state ?? "",
          country: wedding.location.country ?? "India",
        },
        website: {
          slug: wedding.website.slug,
          theme: wedding.website.theme,
          isPublished: wedding.website.isPublished,
          welcomeMessage: wedding.website.welcomeMessage ?? "",
          showGallery: wedding.website.showGallery,
        },
        gallery: {
          isEnabled: wedding.gallery.isEnabled,
          guestUploadEnabled: wedding.gallery.guestUploadEnabled,
        },
        livestream: {
          youtubeUrl: wedding.livestream?.youtubeUrl ?? null,
          videoId: wedding.livestream?.videoId ?? null,
        },
      };
    }
  }

  return {
    sessionId: session._id.toString(),
    user: {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
    },
    membership: membership
      ? {
          id: membership._id.toString(),
          weddingId: membership.weddingId.toString(),
          role: membership.role as MemberRole,
          joinedAt: membership.createdAt.toISOString(),
        }
      : null,
    wedding: weddingSummary,
  };
}

/**
 * Redirect already-authenticated users on /login or /signup to their workspace or onboarding.
 */
export async function redirectIfAuthenticated(): Promise<void> {
  let auth: AuthContext | null = null;
  try {
    auth = await getCurrentAuthContext();
  } catch {
    auth = null;
  }

  if (auth) {
    redirect(auth.membership ? "/dashboard" : "/create-wedding");
  }
}
