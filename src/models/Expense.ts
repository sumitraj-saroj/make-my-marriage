import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

export const EXPENSE_CATEGORIES = [
  "VENUE",
  "CATERING",
  "PHOTOGRAPHY",
  "VIDEOGRAPHY",
  "DECORATION",
  "CLOTHING",
  "JEWELLERY",
  "ENTERTAINMENT",
  "INVITATIONS",
  "GIFTS",
  "TRAVEL",
  "MAKEUP",
  "MISCELLANEOUS",
] as const;

const expenseSchema = new Schema(
  {
    weddingId: {
      type: Schema.Types.ObjectId,
      ref: "Wedding",
      required: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 150,
    },
    amountPaise: {
      type: Number,
      required: true,
      min: 0,
    },
    currency: {
      type: String,
      required: true,
      enum: ["INR"],
      default: "INR",
    },
    expenseDate: {
      type: Date,
      required: true,
    },
    category: {
      type: String,
      required: true,
      enum: EXPENSE_CATEGORIES,
    },
    eventId: {
      type: Schema.Types.ObjectId,
      ref: "Event",
      default: null,
    },
    vendorId: {
      type: Schema.Types.ObjectId,
      ref: "Vendor",
      default: null,
    },
    notes: {
      type: String,
      default: null,
      maxlength: 500,
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  {
    timestamps: true,
    strict: "throw",
    collection: "expenses",
  }
);

expenseSchema.index({ weddingId: 1, expenseDate: -1, _id: -1 });
expenseSchema.index({ weddingId: 1, category: 1, expenseDate: -1 });
expenseSchema.index({ weddingId: 1, eventId: 1 });
expenseSchema.index({ weddingId: 1, vendorId: 1 });

export type ExpenseDoc = InferSchemaType<typeof expenseSchema> & {
  _id: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

export const Expense: Model<ExpenseDoc> =
  (mongoose.models.Expense as Model<ExpenseDoc> | undefined) ??
  mongoose.model<ExpenseDoc>("Expense", expenseSchema);
