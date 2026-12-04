import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

export const EVENT_TYPES = [
  "ROKA",
  "ENGAGEMENT",
  "MEHENDI",
  "HALDI",
  "SANGEET",
  "COCKTAIL",
  "WEDDING",
  "RECEPTION",
  "CUSTOM",
] as const;

const eventSchema = new Schema(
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
      maxlength: 100,
    },
    type: {
      type: String,
      required: true,
      enum: EVENT_TYPES,
      default: "CUSTOM",
    },
    startsAt: {
      type: Date,
      required: true,
    },
    endsAt: {
      type: Date,
      default: null,
    },
    venueName: {
      type: String,
      default: null,
      trim: true,
      maxlength: 150,
    },
    address: {
      type: String,
      default: null,
      trim: true,
      maxlength: 400,
    },
    mapUrl: {
      type: String,
      default: null,
      trim: true,
      maxlength: 1000,
    },
    description: {
      type: String,
      default: null,
      maxlength: 1000,
    },
    dressCode: {
      type: String,
      default: null,
      trim: true,
      maxlength: 150,
    },
    coverPhotoKey: {
      type: String,
      default: null,
    },
  },
  {
    timestamps: true,
    strict: "throw",
    collection: "events",
  }
);

eventSchema.index({ weddingId: 1, startsAt: 1 });

export type EventDoc = InferSchemaType<typeof eventSchema> & {
  _id: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

export const Event: Model<EventDoc> =
  (mongoose.models.Event as Model<EventDoc> | undefined) ??
  mongoose.model<EventDoc>("Event", eventSchema);
