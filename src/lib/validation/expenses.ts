import { z } from "zod";
import { isValidCalendarDate } from "@/lib/workspace/helpers";
import { EXPENSE_CATEGORIES } from "@/models/Expense";
import { optionalObjectIdSchema, optionalTrimmedText } from "./common";

export const createExpenseSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Please enter an expense description.")
    .max(150, "Expense description must be 150 characters or fewer."),
  amountPaise: z
    .number()
    .int("Amount must be a whole number of paise.")
    .min(0, "Amount must be 0 or greater.")
    .max(100_000_000_000, "Amount is too large."),
  expenseDate: z
    .string()
    .trim()
    .refine(isValidCalendarDate, "Please select a valid expense date (YYYY-MM-DD)."),
  category: z.enum(EXPENSE_CATEGORIES),
  eventId: optionalObjectIdSchema.default(null),
  vendorId: optionalObjectIdSchema.default(null),
  notes: optionalTrimmedText(500, "Notes").default(null),
});

export const updateExpenseSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, "Please enter an expense description.")
      .max(150, "Expense description must be 150 characters or fewer.")
      .optional(),
    amountPaise: z
      .number()
      .int("Amount must be a whole number of paise.")
      .min(0, "Amount must be 0 or greater.")
      .max(100_000_000_000, "Amount is too large.")
      .optional(),
    expenseDate: z
      .string()
      .trim()
      .refine(isValidCalendarDate, "Please select a valid expense date (YYYY-MM-DD).")
      .optional(),
    category: z.enum(EXPENSE_CATEGORIES).optional(),
    eventId: optionalObjectIdSchema,
    vendorId: optionalObjectIdSchema,
    notes: optionalTrimmedText(500, "Notes"),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: "Provide at least one expense field to update.",
  });

export type CreateExpenseInput = z.infer<typeof createExpenseSchema>;
export type UpdateExpenseInput = z.infer<typeof updateExpenseSchema>;
