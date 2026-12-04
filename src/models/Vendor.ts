import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

export const VENDOR_CATEGORIES = [
  "PHOTOGRAPHER",
  "VIDEOGRAPHER",
  "VENUE",
  "CATERER",
  "DECORATOR",
  "DJ",
  "MAKEUP_ARTIST",
  "MEHENDI_ARTIST",
  "PANDIT",
  "CHOREOGRAPHER",
  "FLORIST",
  "WEDDING_PLANNER",
  "TRANSPORT",
  "OTHER",
] as const;

const vendorSchema = new Schema(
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
      maxlength: 150,
    },
    category: {
      type: String,
      required: true,
      enum: VENDOR_CATEGORIES,
    },
    contactPerson: {
      type: String,
      default: null,
      trim: true,
    },
    phone: {
      type: String,
      default: null,
      trim: true,
    },
    email: {
      type: String,
      default: null,
      lowercase: true,
      trim: true,
    },
    address: {
      type: String,
      default: null,
      trim: true,
    },
    website: {
      type: String,
      default: null,
      trim: true,
    },
    agreedCostPaise: {
      type: Number,
      default: null,
      min: 0,
    },
    eventIds: {
      type: [{ type: Schema.Types.ObjectId, ref: "Event" }],
      default: [],
    },
    notes: {
      type: String,
      default: null,
      maxlength: 1000,
    },
    source: {
      type: String,
      required: true,
      enum: ["MANUAL", "GOOGLE_PLACES"],
      default: "MANUAL",
    },
    externalPlaceId: {
      type: String,
      default: null,
    },
  },
  {
    timestamps: true,
    strict: "throw",
    collection: "vendors",
  }
);

vendorSchema.index({ weddingId: 1, category: 1, name: 1 });
vendorSchema.index({ weddingId: 1, eventIds: 1 });
vendorSchema.index(
  { weddingId: 1, externalPlaceId: 1 },
  { unique: true, partialFilterExpression: { externalPlaceId: { $type: "string" } } }
);

export type VendorDoc = InferSchemaType<typeof vendorSchema> & {
  _id: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

export const Vendor: Model<VendorDoc> =
  (mongoose.models.Vendor as Model<VendorDoc> | undefined) ??
  mongoose.model<VendorDoc>("Vendor", vendorSchema);
