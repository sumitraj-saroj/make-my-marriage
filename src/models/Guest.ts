import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const guestInvitationSchema = new Schema(
  {
    sentAt: { type: Date, default: null },
    lastSentAt: { type: Date, default: null },
    openedAt: { type: Date, default: null },
    lastReminderAt: { type: Date, default: null },
    reminderCount: { type: Number, default: 0, min: 0 },
  },
  { _id: false, strict: "throw" }
);

const guestRsvpSchema = new Schema(
  {
    status: {
      type: String,
      enum: ["PENDING", "ATTENDING", "NOT_ATTENDING"],
      default: "PENDING",
    },
    attendingCount: { type: Number, default: 0, min: 0 },
    respondedAt: { type: Date, default: null },
    updatedAt: { type: Date, default: null },
  },
  { _id: false, strict: "throw" }
);

const guestSchema = new Schema(
  {
    weddingId: {
      type: Schema.Types.ObjectId,
      ref: "Wedding",
      required: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 120,
    },
    email: {
      type: String,
      default: null,
      trim: true,
    },
    emailNormalized: {
      type: String,
      default: null,
      lowercase: true,
      trim: true,
    },
    phone: {
      type: String,
      default: null,
      trim: true,
    },
    maxGuests: {
      type: Number,
      required: true,
      default: 1,
      min: 1,
    },
    invitedEventIds: {
      type: [{ type: Schema.Types.ObjectId, ref: "Event" }],
      default: [],
    },
    inviteToken: {
      type: String,
      required: true,
      select: false,
    },
    invitation: {
      type: guestInvitationSchema,
      default: () => ({ reminderCount: 0 }),
    },
    rsvp: {
      type: guestRsvpSchema,
      default: () => ({ status: "PENDING", attendingCount: 0 }),
    },
    notes: {
      type: String,
      default: null,
      maxlength: 500,
    },
  },
  {
    timestamps: true,
    strict: "throw",
    collection: "guests",
  }
);

guestSchema.index({ inviteToken: 1 }, { unique: true });
guestSchema.index({ weddingId: 1, "rsvp.status": 1, name: 1 });
guestSchema.index({ weddingId: 1, name: 1 });
guestSchema.index({ weddingId: 1, invitedEventIds: 1 });
guestSchema.index(
  { weddingId: 1, emailNormalized: 1 },
  { partialFilterExpression: { emailNormalized: { $type: "string" } } }
);

export type GuestDoc = InferSchemaType<typeof guestSchema> & {
  _id: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

export const Guest: Model<GuestDoc> =
  (mongoose.models.Guest as Model<GuestDoc> | undefined) ??
  mongoose.model<GuestDoc>("Guest", guestSchema);
