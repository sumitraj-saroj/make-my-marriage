import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const weddingLocationSchema = new Schema(
  {
    formattedAddress: { type: String, required: true, trim: true, maxlength: 300 },
    city: { type: String, default: null, trim: true, maxlength: 120 },
    state: { type: String, default: null, trim: true, maxlength: 120 },
    country: { type: String, default: "India", trim: true, maxlength: 120 },
    latitude: { type: Number, default: null },
    longitude: { type: Number, default: null },
    googlePlaceId: { type: String, default: null, trim: true },
  },
  { _id: false, strict: "throw" }
);

const weddingWebsiteSchema = new Schema(
  {
    slug: { type: String, required: true, lowercase: true, trim: true },
    theme: {
      type: String,
      enum: ["classic_indian", "minimal_elegant", "modern_celebration"],
      default: "classic_indian",
    },
    isPublished: { type: Boolean, default: false },
    welcomeMessage: { type: String, default: null, maxlength: 1000 },
    showGallery: { type: Boolean, default: false },
  },
  { _id: false, strict: "throw" }
);

const weddingGallerySchema = new Schema(
  {
    shareToken: { type: String, required: true, trim: true },
    isEnabled: { type: Boolean, default: true },
    guestUploadEnabled: { type: Boolean, default: true },
  },
  { _id: false, strict: "throw" }
);

const weddingLivestreamSchema = new Schema(
  {
    youtubeUrl: { type: String, default: null },
    videoId: { type: String, default: null },
  },
  { _id: false, strict: "throw" }
);

const weddingSchema = new Schema(
  {
    brideName: { type: String, required: true, trim: true, minlength: 1, maxlength: 80 },
    groomName: { type: String, required: true, trim: true, minlength: 1, maxlength: 80 },
    title: { type: String, required: true, trim: true, minlength: 1, maxlength: 180 },
    description: { type: String, default: null, maxlength: 1000 },
    weddingDate: {
      type: String,
      required: true,
      match: /^\d{4}-\d{2}-\d{2}$/,
    },
    timeZone: { type: String, required: true, default: "Asia/Kolkata", trim: true },
    coverPhotoKey: { type: String, default: null },
    location: { type: weddingLocationSchema, required: true },
    website: { type: weddingWebsiteSchema, required: true },
    gallery: { type: weddingGallerySchema, required: true },
    livestream: { type: weddingLivestreamSchema, default: () => ({}) },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    deletedAt: { type: Date, default: null },
  },
  {
    timestamps: true,
    strict: "throw",
    collection: "weddings",
  }
);

weddingSchema.index({ "website.slug": 1 }, { unique: true });
weddingSchema.index({ "gallery.shareToken": 1 }, { unique: true });
weddingSchema.index({ createdAt: -1 });

export type WeddingDoc = InferSchemaType<typeof weddingSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const Wedding: Model<WeddingDoc> =
  (mongoose.models.Wedding as Model<WeddingDoc> | undefined) ??
  mongoose.model<WeddingDoc>("Wedding", weddingSchema);
