import mongoose from "mongoose";
import { ApiError, normalizeEmail, parseObjectIdParam } from "@/lib/api/response";
import { connectToDatabase } from "@/lib/db/mongoose";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { createSessionAndSetCookie, type AuthContext } from "@/lib/security/session";
import {
  generateOpaqueToken,
  hashPassword,
  sha256Hex,
  verifyPassword,
} from "@/lib/security/tokens";
import type {
  AcceptMemberInviteInput,
  InviteMemberInput,
  UpdateMemberRoleInput,
} from "@/lib/validation/members";
import { MemberInvite, type MemberInviteDoc } from "@/models/MemberInvite";
import { Membership } from "@/models/Membership";
import { Session } from "@/models/Session";
import { Task } from "@/models/Task";
import { User } from "@/models/User";
import { Wedding } from "@/models/Wedding";
import { buildMemberInviteEmail, sendSynchronousEmail } from "@/modules/email/resend";
import type { MemberInvite as MemberInviteDto, MemberRole, WeddingMember } from "@/types/wedding";

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
const FIFTEEN_MINUTES_MS = 15 * 60 * 1000;

interface PopulatedUser {
  _id: mongoose.Types.ObjectId;
  name: string;
  email: string;
}

export type WeddingMemberDto = WeddingMember & { userId: string };

export function serializeMemberInviteDto(doc: MemberInviteDoc): MemberInviteDto {
  return {
    id: doc._id.toString(),
    email: doc.email,
    role: doc.role as MemberRole,
    status: doc.status as "PENDING" | "ACCEPTED" | "REVOKED",
    sentAt: doc.createdAt.toISOString(),
    expiresAt: doc.expiresAt.toISOString(),
  };
}

function validateMemberInviteState(
  invite: MemberInviteDoc | null,
  now = new Date()
): asserts invite is MemberInviteDoc {
  if (!invite) {
    throw new ApiError(
      400,
      "VALIDATION_ERROR",
      "This invitation link is invalid or has been revoked.",
      { subCode: "INVALID_TOKEN" }
    );
  }
  if (invite.status === "ACCEPTED") {
    throw new ApiError(
      409,
      "CONFLICT",
      "This invitation has already been accepted.",
      { subCode: "INVITATION_ALREADY_ACCEPTED" }
    );
  }
  if (invite.status === "REVOKED") {
    throw new ApiError(
      400,
      "VALIDATION_ERROR",
      "This invitation was revoked by a Wedding Admin.",
      { subCode: "INVALID_TOKEN" }
    );
  }
  if (invite.expiresAt <= now) {
    throw new ApiError(
      400,
      "VALIDATION_ERROR",
      "This invitation link has expired. Ask a Wedding Admin to send a fresh invite.",
      { subCode: "TOKEN_EXPIRED" }
    );
  }
}

async function findMembershipForAdminAction(
  weddingId: mongoose.Types.ObjectId,
  targetId: mongoose.Types.ObjectId,
  session: mongoose.ClientSession
) {
  const target = await Membership.findOne({
    weddingId,
    $or: [{ _id: targetId }, { userId: targetId }],
  }).session(session);

  if (!target) {
    throw new ApiError(404, "NOT_FOUND", "Wedding member not found.");
  }
  return target;
}

async function assertNotLastAdmin(
  weddingId: mongoose.Types.ObjectId,
  session: mongoose.ClientSession,
  message: string
): Promise<void> {
  const adminCount = await Membership.countDocuments({
    weddingId,
    role: "ADMIN",
  }).session(session);

  if (adminCount <= 1) {
    throw new ApiError(409, "CONFLICT", message, { subCode: "LAST_ADMIN" });
  }
}

export async function listWeddingMembers(weddingId: string): Promise<WeddingMemberDto[]> {
  await connectToDatabase();
  const wId = new mongoose.Types.ObjectId(weddingId);

  const memberships = await Membership.find({ weddingId: wId })
    .populate<{ userId: PopulatedUser | null }>("userId", "name email")
    .sort({ role: 1, createdAt: 1 })
    .lean();

  const items: WeddingMemberDto[] = [];
  for (const m of memberships) {
    if (!m.userId) continue;
    const role = m.role as MemberRole;
    const userId = m.userId._id.toString();
    items.push({
      id: userId,
      userId,
      membershipId: m._id.toString(),
      name: m.userId.name,
      email: m.userId.email,
      relation: role === "ADMIN" ? "Wedding Admin" : "Family Manager",
      role,
      joinedAt: m.createdAt.toISOString(),
    });
  }

  return items;
}

export async function listWeddingMemberInvites(weddingId: string): Promise<MemberInviteDto[]> {
  await connectToDatabase();
  const wId = new mongoose.Types.ObjectId(weddingId);
  const now = new Date();

  const docs = await MemberInvite.find({
    weddingId: wId,
    status: "PENDING",
    expiresAt: { $gt: now },
  })
    .sort({ createdAt: -1, _id: -1 })
    .lean();

  return docs.map((doc) => serializeMemberInviteDto(doc as MemberInviteDoc));
}

export async function inviteWeddingMember(params: {
  weddingId: string;
  inviterUserId: string;
  inviterName: string;
  input: InviteMemberInput;
}): Promise<MemberInviteDto> {
  const { weddingId, inviterUserId, inviterName, input } = params;
  await connectToDatabase();

  const wId = new mongoose.Types.ObjectId(weddingId);
  const emailTrimmed = input.email.trim();
  const emailNormalized = normalizeEmail(emailTrimmed);

  const [wedding, existingUser] = await Promise.all([
    Wedding.findOne({ _id: wId, deletedAt: null })
      .select("title weddingDate location.formattedAddress")
      .lean(),
    User.findOne({ emailNormalized }).select("_id").lean(),
  ]);

  if (!wedding) {
    throw new ApiError(404, "NOT_FOUND", "Wedding workspace not found.");
  }

  if (existingUser) {
    const alreadyMember = await Membership.exists({
      weddingId: wId,
      userId: existingUser._id,
    });
    if (alreadyMember) {
      throw new ApiError(
        409,
        "CONFLICT",
        "That email already belongs to this wedding.",
        { subCode: "ALREADY_MEMBER" }
      );
    }
  }

  const now = new Date();
  const existingPending = await MemberInvite.findOne({
    weddingId: wId,
    emailNormalized,
    status: "PENDING",
  }).lean();

  if (existingPending) {
    if (existingPending.expiresAt > now) {
      throw new ApiError(
        409,
        "CONFLICT",
        "An active invitation is already pending for this email.",
        { subCode: "INVITE_ALREADY_PENDING" }
      );
    }
    await MemberInvite.updateOne(
      { _id: existingPending._id },
      { $set: { status: "REVOKED" } }
    );
  }

  const rawToken = generateOpaqueToken(32);
  const tokenHash = sha256Hex(rawToken);
  const expiresAt = new Date(Date.now() + SEVEN_DAYS_MS);

  let createdInvite: MemberInviteDoc;
  try {
    createdInvite = await MemberInvite.create({
      weddingId: wId,
      email: emailTrimmed,
      emailNormalized,
      role: input.role,
      tokenHash,
      invitedBy: new mongoose.Types.ObjectId(inviterUserId),
      status: "PENDING",
      expiresAt,
    });
  } catch (err: unknown) {
    const mongoErr = err as { code?: number };
    if (mongoErr?.code === 11000) {
      throw new ApiError(
        409,
        "CONFLICT",
        "An active invitation is already pending for this email."
      );
    }
    throw err;
  }

  try {
    const emailMessage = buildMemberInviteEmail({
      toEmail: emailTrimmed,
      inviterName,
      weddingTitle: wedding.title,
      weddingDate: wedding.weddingDate,
      weddingLocation: wedding.location.formattedAddress,
      role: input.role,
      inviteToken: rawToken,
    });
    await sendSynchronousEmail({
      to: emailTrimmed,
      subject: emailMessage.subject,
      html: emailMessage.html,
      text: emailMessage.text,
      idempotencyKey: `member-invite-${createdInvite._id.toString()}`,
    });
  } catch (err) {
    await MemberInvite.deleteOne({ _id: createdInvite._id }).catch(() => {});
    throw err;
  }

  return serializeMemberInviteDto(createdInvite);
}

export async function revokeWeddingMemberInvite(weddingId: string, rawInviteId: string) {
  await connectToDatabase();
  const inviteId = parseObjectIdParam(rawInviteId, "inviteId");
  const wId = new mongoose.Types.ObjectId(weddingId);

  const updated = await MemberInvite.findOneAndUpdate(
    { _id: inviteId, weddingId: wId, status: "PENDING" },
    { $set: { status: "REVOKED" } },
    { returnDocument: "after" }
  ).lean();

  if (!updated) {
    throw new ApiError(404, "NOT_FOUND", "Pending invitation not found.");
  }

  return { revoked: true };
}

export async function updateWeddingMemberRole(
  weddingId: string,
  rawMemberId: string,
  input: UpdateMemberRoleInput
): Promise<WeddingMemberDto> {
  await connectToDatabase();
  const targetId = parseObjectIdParam(rawMemberId, "memberId");
  const wId = new mongoose.Types.ObjectId(weddingId);

  const dbSession = await mongoose.startSession();
  let updatedMember: WeddingMemberDto | null = null;

  try {
    await dbSession.withTransaction(async () => {
      const target = await findMembershipForAdminAction(wId, targetId, dbSession);

      if (target.role === "ADMIN" && input.role === "MANAGER") {
        await assertNotLastAdmin(
          wId,
          dbSession,
          "A wedding must have at least one Admin."
        );
      }

      target.role = input.role;
      await target.save({ session: dbSession });

      const user = await User.findById(target.userId)
        .select("name email")
        .session(dbSession)
        .lean();

      if (!user) {
        throw new ApiError(404, "NOT_FOUND", "Member account not found.");
      }

      const userId = user._id.toString();
      updatedMember = {
        id: userId,
        userId,
        membershipId: target._id.toString(),
        name: user.name,
        email: user.email,
        relation: input.role === "ADMIN" ? "Wedding Admin" : "Family Manager",
        role: input.role,
        joinedAt: target.createdAt.toISOString(),
      };
    });
  } finally {
    await dbSession.endSession();
  }

  if (!updatedMember) {
    throw new ApiError(500, "INTERNAL_ERROR", "Unable to update member role.");
  }

  return updatedMember;
}

export async function removeWeddingMember(weddingId: string, rawMemberId: string) {
  await connectToDatabase();
  const targetId = parseObjectIdParam(rawMemberId, "memberId");
  const wId = new mongoose.Types.ObjectId(weddingId);

  const dbSession = await mongoose.startSession();

  try {
    await dbSession.withTransaction(async () => {
      const target = await findMembershipForAdminAction(wId, targetId, dbSession);

      if (target.role === "ADMIN") {
        await assertNotLastAdmin(
          wId,
          dbSession,
          "Cannot remove the final Admin from the wedding."
        );
      }

      await Membership.deleteOne({ _id: target._id }).session(dbSession);
      await Session.deleteMany({ userId: target.userId }).session(dbSession);
      await Task.updateMany(
        { weddingId: wId, assignedMemberId: target.userId },
        { $set: { assignedMemberId: null } }
      ).session(dbSession);
    });
  } finally {
    await dbSession.endSession();
  }

  return { removed: true };
}

export async function previewMemberInvite(rawToken: string) {
  const token = rawToken.trim();
  if (!token || token.length < 16) {
    throw new ApiError(400, "VALIDATION_ERROR", "Invalid member invitation link.", {
      subCode: "INVALID_TOKEN",
    });
  }

  await connectToDatabase();
  const tokenHash = sha256Hex(token);
  const invite = (await MemberInvite.findOne({ tokenHash }).lean()) as MemberInviteDoc | null;
  validateMemberInviteState(invite);

  const [wedding, existingUser] = await Promise.all([
    Wedding.findOne({ _id: invite.weddingId, deletedAt: null })
      .select("title weddingDate location.formattedAddress")
      .lean(),
    User.findOne({ emailNormalized: invite.emailNormalized }).select("_id").lean(),
  ]);

  if (!wedding) {
    throw new ApiError(404, "NOT_FOUND", "This wedding workspace is no longer active.");
  }

  return {
    weddingTitle: wedding.title,
    weddingDate: wedding.weddingDate,
    weddingLocation: wedding.location.formattedAddress,
    email: invite.email,
    role: invite.role as MemberRole,
    requiresSignup: !existingUser,
    expiresAt: invite.expiresAt.toISOString(),
  };
}

export async function acceptMemberInvite(params: {
  input: AcceptMemberInviteInput;
  currentAuth: AuthContext | null;
  ip: string;
}) {
  const { input, currentAuth, ip } = params;
  await connectToDatabase();

  await checkRateLimit({
    route: "members:accept-invite",
    identifier: ip,
    limit: 15,
    windowMs: FIFTEEN_MINUTES_MS,
  });

  const tokenHash = sha256Hex(input.token);
  const now = new Date();

  const dbSession = await mongoose.startSession();
  let joinedUserId: mongoose.Types.ObjectId | null = null;
  let joinedWeddingId = "";
  let joinedRole: MemberRole = "MANAGER";

  try {
    await dbSession.withTransaction(async () => {
      const invite = await MemberInvite.findOne({ tokenHash }).session(dbSession);
      validateMemberInviteState(invite, now);

      const weddingExists = await Wedding.exists({
        _id: invite.weddingId,
        deletedAt: null,
      }).session(dbSession);
      if (!weddingExists) {
        throw new ApiError(404, "NOT_FOUND", "Wedding workspace not found.");
      }

      let targetUser = await User.findOne({
        emailNormalized: invite.emailNormalized,
      })
        .select("+passwordHash")
        .session(dbSession);

      if (!targetUser) {
        if (!input.name?.trim() || !input.password) {
          throw new ApiError(
            400,
            "VALIDATION_ERROR",
            "Enter your full name and a password to create your account and join."
          );
        }

        const passwordHash = await hashPassword(input.password);
        const [createdUser] = await User.create(
          [
            {
              name: input.name.trim(),
              email: invite.email,
              emailNormalized: invite.emailNormalized,
              passwordHash,
            },
          ],
          { session: dbSession }
        );
        targetUser = createdUser;
      } else if (currentAuth) {
        if (normalizeEmail(currentAuth.user.email) !== invite.emailNormalized) {
          throw new ApiError(
            409,
            "CONFLICT",
            `You are currently signed in as ${currentAuth.user.email}. Log out and sign in with ${invite.email} to accept this invitation.`,
            { subCode: "INVITATION_EMAIL_MISMATCH" }
          );
        }
      } else {
        if (!input.password) {
          throw new ApiError(
            400,
            "VALIDATION_ERROR",
            "Enter your account password to accept this invitation."
          );
        }
        const valid = await verifyPassword(input.password, targetUser.passwordHash);
        if (!valid) {
          throw new ApiError(401, "UNAUTHENTICATED", "Incorrect password for this account.");
        }
      }

      const existingMembership = await Membership.findOne({
        userId: targetUser._id,
      }).session(dbSession);

      if (existingMembership) {
        if (existingMembership.weddingId.toString() === invite.weddingId.toString()) {
          throw new ApiError(
            409,
            "CONFLICT",
            "You are already a member of this wedding workspace.",
            { subCode: "ALREADY_MEMBER" }
          );
        }
        throw new ApiError(
          409,
          "CONFLICT",
          "This account already belongs to another wedding. In V1, each user account can manage one wedding.",
          { subCode: "ALREADY_HAS_WEDDING" }
        );
      }

      await Membership.create(
        [
          {
            weddingId: invite.weddingId,
            userId: targetUser._id,
            role: invite.role,
          },
        ],
        { session: dbSession }
      );

      invite.status = "ACCEPTED";
      invite.acceptedByUserId = targetUser._id;
      invite.acceptedAt = now;
      await invite.save({ session: dbSession });

      joinedUserId = targetUser._id;
      joinedWeddingId = invite.weddingId.toString();
      joinedRole = invite.role as MemberRole;
    });
  } catch (err: unknown) {
    const mongoErr = err as { code?: number };
    if (mongoErr?.code === 11000) {
      throw new ApiError(
        409,
        "CONFLICT",
        "This account already belongs to a wedding workspace.",
        { subCode: "ALREADY_HAS_WEDDING" }
      );
    }
    throw err;
  } finally {
    await dbSession.endSession();
  }

  if (!joinedUserId) {
    throw new ApiError(500, "INTERNAL_ERROR", "Unable to accept invitation.");
  }

  await createSessionAndSetCookie(joinedUserId, true);

  return {
    accepted: true,
    weddingId: joinedWeddingId,
    role: joinedRole,
  };
}
