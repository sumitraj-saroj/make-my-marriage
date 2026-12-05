import { z } from "zod";
import { isValidCalendarDate } from "@/lib/workspace/helpers";
import {
  blankToNull,
  optionalObjectIdSchema,
  optionalTrimmedText,
} from "./common";

export const TASK_PRIORITIES = ["LOW", "MEDIUM", "HIGH"] as const;
export const TASK_STATUSES = ["TODO", "IN_PROGRESS", "COMPLETED"] as const;

const optionalDueDate = z.preprocess(
  blankToNull,
  z
    .string()
    .trim()
    .refine(isValidCalendarDate, "Please select a valid due date (YYYY-MM-DD).")
    .nullable()
    .optional()
);

export const createTaskSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Please enter a task title.")
    .max(150, "Task title must be 150 characters or fewer."),
  description: optionalTrimmedText(1000, "Description").default(null),
  assignedMemberId: optionalObjectIdSchema.default(null),
  eventId: optionalObjectIdSchema.default(null),
  dueDate: optionalDueDate.default(null),
  priority: z.enum(TASK_PRIORITIES).optional().default("MEDIUM"),
  status: z.enum(TASK_STATUSES).optional().default("TODO"),
});

export const updateTaskSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, "Please enter a task title.")
      .max(150, "Task title must be 150 characters or fewer.")
      .optional(),
    description: optionalTrimmedText(1000, "Description"),
    assignedMemberId: optionalObjectIdSchema,
    eventId: optionalObjectIdSchema,
    dueDate: optionalDueDate,
    priority: z.enum(TASK_PRIORITIES).optional(),
    status: z.enum(TASK_STATUSES).optional(),
    version: z.number().int().min(0).optional(),
  })
  .strict()
  .refine(
    (data) =>
      Object.keys(data).some((k) => k !== "version" && data[k as keyof typeof data] !== undefined),
    { message: "Provide at least one task field to update." }
  );

export type CreateTaskInput = z.infer<typeof createTaskSchema>;
export type UpdateTaskInput = z.infer<typeof updateTaskSchema>;
