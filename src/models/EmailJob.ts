import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

export const EMAIL_JOB_TYPES = ["GUEST_INVITE", "RSVP_REMINDER"] as const;
export const EMAIL_JOB_STATUSES = [
  "PENDING",
  "PROCESSING",
  "SENT",
  "FAILED",
  "CANCELLED",
] as const;

export type EmailJobType = (typeof EMAIL_JOB_TYPES)[number];
export type EmailJobStatus = (typeof EMAIL_JOB_STATUSES)[number];

const emailJobSchema = new Schema(
  {
    weddingId: {
      type: Schema.Types.ObjectId,
      ref: "Wedding",
      required: true,
    },
    guestId: {
      type: Schema.Types.ObjectId,
      ref: "Guest",
      required: true,
    },
    toEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    type: {
      type: String,
      enum: EMAIL_JOB_TYPES,
      required: true,
    },
    batchId: {
      type: String,
      default: null,
    },
    idempotencyKey: {
      type: String,
      required: true,
    },
    status: {
      type: String,
      enum: EMAIL_JOB_STATUSES,
      default: "PENDING",
      required: true,
    },
    attempts: {
      type: Number,
      default: 0,
      min: 0,
      required: true,
    },
    maxAttempts: {
      type: Number,
      default: 3,
      min: 1,
      required: true,
    },
    nextAttemptAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
    lockedAt: {
      type: Date,
      default: null,
    },
    lockId: {
      type: String,
      default: null,
    },
    lastAttemptAt: {
      type: Date,
      default: null,
    },
    sentAt: {
      type: Date,
      default: null,
    },
    providerMessageId: {
      type: String,
      default: null,
    },
    errorMessage: {
      type: String,
      default: null,
      maxlength: 1000,
    },
    finishedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    strict: "throw",
    collection: "email_jobs",
  }
);

emailJobSchema.index({ idempotencyKey: 1 }, { unique: true });
emailJobSchema.index({ status: 1, nextAttemptAt: 1, createdAt: 1 });
emailJobSchema.index({ status: 1, lockedAt: 1 });
emailJobSchema.index({ weddingId: 1, status: 1 });
emailJobSchema.index({ batchId: 1, status: 1 });
emailJobSchema.index({ guestId: 1, status: 1 });
emailJobSchema.index({ finishedAt: 1 }, { expireAfterSeconds: 2592000 });

export type EmailJobDoc = InferSchemaType<typeof emailJobSchema> & {
  _id: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

export const EmailJob: Model<EmailJobDoc> =
  (mongoose.models.EmailJob as Model<EmailJobDoc> | undefined) ??
  mongoose.model<EmailJobDoc>("EmailJob", emailJobSchema);
