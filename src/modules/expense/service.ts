import mongoose from "mongoose";
import { buildPaginationMeta } from "@/lib/api/pagination";
import { ApiError, parseObjectIdParam } from "@/lib/api/response";
import { connectToDatabase } from "@/lib/db/mongoose";
import type { CreateExpenseInput, UpdateExpenseInput } from "@/lib/validation/expenses";
import { Event } from "@/models/Event";
import { Expense, type ExpenseDoc } from "@/models/Expense";
import { Vendor } from "@/models/Vendor";
import type { ExpenseCategory, WeddingExpense } from "@/types/wedding";

export type ExpenseDto = WeddingExpense & { currency: "INR" };

export interface ExpenseListFilters {
  category?: ExpenseCategory;
  eventId?: string;
  vendorId?: string;
  fromDate?: string;
  toDate?: string;
  page?: number;
  limit?: number;
}

export function serializeExpenseDto(doc: ExpenseDoc): ExpenseDto {
  return {
    id: doc._id.toString(),
    title: doc.title,
    amountPaise: doc.amountPaise,
    currency: "INR",
    expenseDate: doc.expenseDate.toISOString().slice(0, 10),
    category: doc.category as ExpenseCategory,
    eventId: doc.eventId ? doc.eventId.toString() : null,
    vendorId: doc.vendorId ? doc.vendorId.toString() : null,
    notes: doc.notes ?? "",
  };
}

async function validateExpenseReferences(
  weddingId: string,
  eventId: string | null | undefined,
  vendorId: string | null | undefined
): Promise<{
  eventObjectId: mongoose.Types.ObjectId | null | undefined;
  vendorObjectId: mongoose.Types.ObjectId | null | undefined;
}> {
  const wId = new mongoose.Types.ObjectId(weddingId);

  let eventObjectId: mongoose.Types.ObjectId | null | undefined = undefined;
  if (eventId !== undefined) {
    if (eventId === null) {
      eventObjectId = null;
    } else {
      const eId = parseObjectIdParam(eventId, "eventId");
      const exists = await Event.exists({ _id: eId, weddingId: wId });
      if (!exists) {
        throw new ApiError(
          400,
          "VALIDATION_ERROR",
          "Selected ceremony does not belong to this wedding."
        );
      }
      eventObjectId = eId;
    }
  }

  let vendorObjectId: mongoose.Types.ObjectId | null | undefined = undefined;
  if (vendorId !== undefined) {
    if (vendorId === null) {
      vendorObjectId = null;
    } else {
      const vId = parseObjectIdParam(vendorId, "vendorId");
      const exists = await Vendor.exists({ _id: vId, weddingId: wId });
      if (!exists) {
        throw new ApiError(
          400,
          "VALIDATION_ERROR",
          "Selected vendor does not belong to this wedding."
        );
      }
      vendorObjectId = vId;
    }
  }

  return { eventObjectId, vendorObjectId };
}

export async function listWeddingExpenses(
  weddingId: string,
  filters?: ExpenseListFilters
) {
  await connectToDatabase();
  const wId = new mongoose.Types.ObjectId(weddingId);
  const query: Record<string, unknown> = { weddingId: wId };

  if (filters?.category) {
    query.category = filters.category;
  }

  if (filters?.eventId === "none") {
    query.eventId = null;
  } else if (filters?.eventId) {
    query.eventId = parseObjectIdParam(filters.eventId, "eventId");
  }

  if (filters?.vendorId === "none") {
    query.vendorId = null;
  } else if (filters?.vendorId) {
    query.vendorId = parseObjectIdParam(filters.vendorId, "vendorId");
  }

  if (filters?.fromDate || filters?.toDate) {
    const dateRange: Record<string, Date> = {};
    if (filters.fromDate && /^\d{4}-\d{2}-\d{2}$/.test(filters.fromDate)) {
      dateRange.$gte = new Date(`${filters.fromDate}T00:00:00.000Z`);
    }
    if (filters.toDate && /^\d{4}-\d{2}-\d{2}$/.test(filters.toDate)) {
      dateRange.$lte = new Date(`${filters.toDate}T23:59:59.999Z`);
    }
    if (Object.keys(dateRange).length > 0) {
      query.expenseDate = dateRange;
    }
  }

  const page = Math.max(1, filters?.page ?? 1);
  const limit = Math.min(100, Math.max(1, filters?.limit ?? 50));
  const skip = (page - 1) * limit;

  const [total, docs] = await Promise.all([
    Expense.countDocuments(query),
    Expense.find(query)
      .sort({ expenseDate: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
  ]);

  return {
    items: docs.map((doc) => serializeExpenseDto(doc as ExpenseDoc)),
    pagination: buildPaginationMeta(page, limit, total),
  };
}

export async function getExpenseSummary(weddingId: string) {
  await connectToDatabase();
  const wId = new mongoose.Types.ObjectId(weddingId);

  const byCategory = await Expense.aggregate<{
    _id: ExpenseCategory;
    totalPaise: number;
    count: number;
  }>([
    { $match: { weddingId: wId } },
    {
      $group: {
        _id: "$category",
        totalPaise: { $sum: "$amountPaise" },
        count: { $sum: 1 },
      },
    },
    { $sort: { totalPaise: -1, _id: 1 } },
  ]);

  const totalPaise = byCategory.reduce((sum, item) => sum + item.totalPaise, 0);

  return {
    totalPaise,
    currency: "INR" as const,
    byCategory: byCategory.map((item) => ({
      category: item._id,
      totalPaise: item.totalPaise,
      count: item.count,
    })),
  };
}

export async function createWeddingExpense(
  weddingId: string,
  createdByUserId: string,
  input: CreateExpenseInput
): Promise<ExpenseDto> {
  await connectToDatabase();
  const { eventObjectId, vendorObjectId } = await validateExpenseReferences(
    weddingId,
    input.eventId ?? null,
    input.vendorId ?? null
  );

  const doc = await Expense.create({
    weddingId: new mongoose.Types.ObjectId(weddingId),
    title: input.title,
    amountPaise: input.amountPaise,
    currency: "INR",
    expenseDate: new Date(`${input.expenseDate}T00:00:00.000Z`),
    category: input.category,
    eventId: eventObjectId ?? null,
    vendorId: vendorObjectId ?? null,
    notes: input.notes ?? null,
    createdBy: new mongoose.Types.ObjectId(createdByUserId),
  });

  return serializeExpenseDto(doc);
}

export async function getWeddingExpense(weddingId: string, rawExpenseId: string): Promise<ExpenseDto> {
  await connectToDatabase();
  const eId = parseObjectIdParam(rawExpenseId, "expenseId");
  const doc = await Expense.findOne({
    _id: eId,
    weddingId: new mongoose.Types.ObjectId(weddingId),
  }).lean();

  if (!doc) {
    throw new ApiError(404, "NOT_FOUND", "Expense not found.");
  }

  return serializeExpenseDto(doc as ExpenseDoc);
}

export async function updateWeddingExpense(
  weddingId: string,
  rawExpenseId: string,
  input: UpdateExpenseInput
): Promise<ExpenseDto> {
  await connectToDatabase();
  const eId = parseObjectIdParam(rawExpenseId, "expenseId");
  const wId = new mongoose.Types.ObjectId(weddingId);

  const { eventObjectId, vendorObjectId } = await validateExpenseReferences(
    weddingId,
    input.eventId,
    input.vendorId
  );

  const updateSet: Record<string, unknown> = {};
  if (input.title !== undefined) updateSet.title = input.title;
  if (input.amountPaise !== undefined) updateSet.amountPaise = input.amountPaise;
  if (input.expenseDate !== undefined) {
    updateSet.expenseDate = new Date(`${input.expenseDate}T00:00:00.000Z`);
  }
  if (input.category !== undefined) updateSet.category = input.category;
  if (eventObjectId !== undefined) updateSet.eventId = eventObjectId;
  if (vendorObjectId !== undefined) updateSet.vendorId = vendorObjectId;
  if (input.notes !== undefined) updateSet.notes = input.notes;

  const updated = await Expense.findOneAndUpdate(
    { _id: eId, weddingId: wId },
    { $set: updateSet },
    { returnDocument: "after", runValidators: true }
  ).lean();

  if (!updated) {
    throw new ApiError(404, "NOT_FOUND", "Expense not found.");
  }

  return serializeExpenseDto(updated as ExpenseDoc);
}

export async function deleteWeddingExpense(weddingId: string, rawExpenseId: string) {
  await connectToDatabase();
  const eId = parseObjectIdParam(rawExpenseId, "expenseId");
  const wId = new mongoose.Types.ObjectId(weddingId);

  const deleted = await Expense.findOneAndDelete({ _id: eId, weddingId: wId }).lean();
  if (!deleted) {
    throw new ApiError(404, "NOT_FOUND", "Expense not found.");
  }

  return { deleted: true };
}
