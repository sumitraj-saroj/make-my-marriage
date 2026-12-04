import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const memberInviteSchema = new Schema(
  {
    weddingId: {
      type: Schema.Types.ObjectId,
      ref: "Wedding",
      required: true,
    },
    email: {
      type: String,
      required: true,
      trim: true,
    },
    emailNormalized: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    role: {
      type: String,
      required: true,
      enum: ["ADMIN", "MANAGER"],
    },
    tokenHash: {
      type: String,
      required: true,
      select: false,
    },
    invitedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    status: {
      type: String,
      required: true,
      enum: ["PENDING", "ACCEPTED", "REVOKED"],
      default: "PENDING",
    },
    expiresAt: {
      type: Date,
      required: true,
    },
    acceptedByUserId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    acceptedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    strict: "throw",
    collection: "member_invites",
  }
);

memberInviteSchema.index({ tokenHash: 1 }, { unique: true });
memberInviteSchema.index(
  { weddingId: 1, emailNormalized: 1 },
  { unique: true, partialFilterExpression: { status: "PENDING" } }
);
memberInviteSchema.index({ weddingId: 1, status: 1, createdAt: -1 });

export type MemberInviteDoc = InferSchemaType<typeof memberInviteSchema> & {
  _id: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

export const MemberInvite: Model<MemberInviteDoc> =
  (mongoose.models.MemberInvite as Model<MemberInviteDoc> | undefined) ??
  mongoose.model<MemberInviteDoc>("MemberInvite", memberInviteSchema);
