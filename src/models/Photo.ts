import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const photoSchema = new Schema(
  {
    weddingId: {
      type: Schema.Types.ObjectId,
      ref: "Wedding",
      required: true,
    },
    uploadKey: {
      type: String,
      required: true,
    },
    objectKey: {
      type: String,
      required: true,
    },
    albumEventId: {
      type: Schema.Types.ObjectId,
      ref: "Event",
      default: null,
    },
    uploadedByType: {
      type: String,
      required: true,
      enum: ["MEMBER", "GUEST"],
    },
    uploadedByUserId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    mimeType: {
      type: String,
      required: true,
      enum: [
        "image/jpeg",
        "image/png",
        "image/heic",
        "image/heif",
        "image/webp",
      ],
    },
    sizeBytes: {
      type: Number,
      required: true,
      min: 1,
      max: 15728640,
    },
    etag: {
      type: String,
      default: null,
    },
    status: {
      type: String,
      required: true,
      enum: ["PENDING", "READY", "DELETED"],
      default: "PENDING",
    },
    expiresAt: {
      type: Date,
      required: true,
    },
    deletedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    strict: "throw",
    collection: "photos",
  }
);

photoSchema.index({ uploadKey: 1 }, { unique: true });
photoSchema.index({ objectKey: 1 }, { unique: true });
photoSchema.index({ weddingId: 1, status: 1, createdAt: -1, _id: -1 });
photoSchema.index({ weddingId: 1, status: 1, albumEventId: 1, createdAt: -1, _id: -1 });

export type PhotoDoc = InferSchemaType<typeof photoSchema> & {
  _id: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

export const Photo: Model<PhotoDoc> =
  (mongoose.models.Photo as Model<PhotoDoc> | undefined) ??
  mongoose.model<PhotoDoc>("Photo", photoSchema);
