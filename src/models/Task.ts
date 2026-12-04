import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const taskSchema = new Schema(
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
    description: {
      type: String,
      default: null,
      maxlength: 1000,
    },
    assignedMemberId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    eventId: {
      type: Schema.Types.ObjectId,
      ref: "Event",
      default: null,
    },
    dueDate: {
      type: Date,
      default: null,
    },
    priority: {
      type: String,
      required: true,
      enum: ["LOW", "MEDIUM", "HIGH"],
      default: "MEDIUM",
    },
    status: {
      type: String,
      required: true,
      enum: ["TODO", "IN_PROGRESS", "COMPLETED"],
      default: "TODO",
    },
    completedAt: {
      type: Date,
      default: null,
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
    collection: "tasks",
  }
);

taskSchema.index({ weddingId: 1, status: 1, dueDate: 1 });
taskSchema.index({ weddingId: 1, assignedMemberId: 1, status: 1, dueDate: 1 });
taskSchema.index({ weddingId: 1, eventId: 1 });

export type TaskDoc = InferSchemaType<typeof taskSchema> & {
  _id: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

export const Task: Model<TaskDoc> =
  (mongoose.models.Task as Model<TaskDoc> | undefined) ??
  mongoose.model<TaskDoc>("Task", taskSchema);
