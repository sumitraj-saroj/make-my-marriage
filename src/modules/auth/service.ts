import { ApiError, normalizeEmail } from "@/lib/api/response";
import { connectToDatabase } from "@/lib/db/mongoose";
import { checkRateLimit } from "@/lib/security/rate-limit";
import {
  createSessionAndSetCookie,
  revokeCurrentSessionAndClearCookie,
} from "@/lib/security/session";
import { generateOpaqueToken, hashPassword, sha256Hex, verifyPassword } from "@/lib/security/tokens";
import type {
  ForgotPasswordInput,
  LoginInput,
  ResetPasswordInput,
  SignupInput,
} from "@/lib/validation/auth";
import { Membership } from "@/models/Membership";
import { PasswordReset } from "@/models/PasswordReset";
import { Session } from "@/models/Session";
import { User } from "@/models/User";
import {
  buildPasswordResetEmail,
  getEmailConfigStatus,
  sendEmailViaResend,
} from "@/modules/email/resend";

const FIFTEEN_MINUTES_MS = 15 * 60 * 1000;
const RESET_TTL_MS = 60 * 60 * 1000;

export async function signupUser(params: { input: SignupInput; ip: string }) {
  const { input, ip } = params;
  await connectToDatabase();

  await checkRateLimit({
    route: "auth:signup",
    identifier: ip,
    limit: 10,
    windowMs: FIFTEEN_MINUTES_MS,
  });

  const emailNormalized = normalizeEmail(input.email);
  const existing = await User.exists({ emailNormalized });
  if (existing) {
    throw new ApiError(
      409,
      "CONFLICT",
      "An account with this email already exists. Try logging in instead.",
      { subCode: "EMAIL_ALREADY_EXISTS" }
    );
  }

  const passwordHash = await hashPassword(input.password);

  let user;
  try {
    user = await User.create({
      name: input.name,
      email: input.email.trim(),
      emailNormalized,
      passwordHash,
    });
  } catch (err: unknown) {
    const mongoErr = err as { code?: number };
    if (mongoErr?.code === 11000) {
      throw new ApiError(
        409,
        "CONFLICT",
        "An account with this email already exists. Try logging in instead.",
        { subCode: "EMAIL_ALREADY_EXISTS" }
      );
    }
    throw err;
  }

  await createSessionAndSetCookie(user._id, true);

  return {
    user: {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
    },
    hasWedding: false,
  };
}

export async function loginUser(params: { input: LoginInput; ip: string }) {
  const { input, ip } = params;
  await connectToDatabase();

  const emailNormalized = normalizeEmail(input.email);

  await checkRateLimit({
    route: "auth:login",
    identifier: `${ip}:${emailNormalized}`,
    limit: 10,
    windowMs: FIFTEEN_MINUTES_MS,
  });

  const user = await User.findOne({ emailNormalized }).select("+passwordHash");
  if (!user) {
    throw new ApiError(401, "UNAUTHENTICATED", "Invalid email or password.");
  }

  const passwordValid = await verifyPassword(input.password, user.passwordHash);
  if (!passwordValid) {
    throw new ApiError(401, "UNAUTHENTICATED", "Invalid email or password.");
  }

  await createSessionAndSetCookie(user._id, input.rememberMe);
  const membership = await Membership.findOne({ userId: user._id }).lean();

  return {
    user: {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
    },
    hasWedding: Boolean(membership),
    membership: membership
      ? {
          id: membership._id.toString(),
          weddingId: membership.weddingId.toString(),
          role: membership.role,
        }
      : null,
  };
}

export async function logoutUser() {
  await revokeCurrentSessionAndClearCookie();
  return { loggedOut: true };
}

export async function requestPasswordReset(params: {
  input: ForgotPasswordInput;
  ip: string;
}) {
  const { input, ip } = params;
  await connectToDatabase();

  const emailNormalized = normalizeEmail(input.email);

  await checkRateLimit({
    route: "auth:forgot-password",
    identifier: `${ip}:${emailNormalized}`,
    limit: 5,
    windowMs: FIFTEEN_MINUTES_MS,
  });

  const user = await User.findOne({ emailNormalized }).select("_id name email").lean();
  if (user) {
    const rawToken = generateOpaqueToken(32);
    const tokenHash = sha256Hex(rawToken);
    const expiresAt = new Date(Date.now() + RESET_TTL_MS);

    await PasswordReset.create({
      tokenHash,
      userId: user._id,
      expiresAt,
    });

    // Send via Resend when configured; always return 200 to prevent email enumeration.
    // Never log reset tokens or token-bearing URLs (API_DESIGN.md §1.4.7).
    if (getEmailConfigStatus().configured) {
      try {
        const message = buildPasswordResetEmail({
          toEmail: user.email,
          userName: user.name,
          resetToken: rawToken,
        });
        await sendEmailViaResend({
          to: user.email,
          subject: message.subject,
          html: message.html,
          text: message.text,
        });
      } catch (err) {
        console.error(
          "[auth:forgot-password] Reset email delivery failed:",
          err instanceof Error ? err.message : "Unknown error"
        );
      }
    }
  }

  return { sent: true };
}

export async function resetUserPassword(params: {
  input: ResetPasswordInput;
  ip: string;
}) {
  const { input, ip } = params;
  await connectToDatabase();

  await checkRateLimit({
    route: "auth:reset-password",
    identifier: ip,
    limit: 10,
    windowMs: FIFTEEN_MINUTES_MS,
  });

  const now = new Date();
  const tokenHash = sha256Hex(input.token);

  const consumedReset = await PasswordReset.findOneAndUpdate(
    {
      tokenHash,
      usedAt: null,
      expiresAt: { $gt: now },
    },
    {
      $set: { usedAt: now },
    },
    { new: true }
  ).lean();

  if (!consumedReset) {
    const existing = await PasswordReset.findOne({ tokenHash }).lean();
    if (existing && existing.usedAt === null && existing.expiresAt <= now) {
      throw new ApiError(
        400,
        "VALIDATION_ERROR",
        "This password reset link has expired. Please request a new one.",
        { subCode: "TOKEN_EXPIRED" }
      );
    }
    throw new ApiError(
      400,
      "VALIDATION_ERROR",
      "This password reset link is invalid or has already been used.",
      { subCode: "INVALID_TOKEN" }
    );
  }

  const passwordHash = await hashPassword(input.newPassword);
  await User.updateOne(
    { _id: consumedReset.userId },
    { $set: { passwordHash } }
  );
  await Session.deleteMany({ userId: consumedReset.userId });

  return { reset: true };
}
