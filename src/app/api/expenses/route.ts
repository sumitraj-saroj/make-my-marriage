import type { NextRequest } from "next/server";
import { parsePaginationParams } from "@/lib/api/pagination";
import { apiError, apiOk, assertSameOrigin, parseJsonBody } from "@/lib/api/response";
import { requireWeddingMember } from "@/lib/security/guards";
import { createExpenseSchema } from "@/lib/validation/expenses";
import { EXPENSE_CATEGORIES } from "@/models/Expense";
import { createWeddingExpense, listWeddingExpenses } from "@/modules/expense/service";
import type { ExpenseCategory } from "@/types/wedding";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const ctx = await requireWeddingMember();
    const params = request.nextUrl.searchParams;
    const { page, limit } = parsePaginationParams(params, 50);
    const rawCat = params.get("category");
    const category =
      rawCat && EXPENSE_CATEGORIES.includes(rawCat as (typeof EXPENSE_CATEGORIES)[number])
        ? (rawCat as ExpenseCategory)
        : undefined;

    const result = await listWeddingExpenses(ctx.wedding.id, {
      category,
      eventId: params.get("eventId") ?? undefined,
      vendorId: params.get("vendorId") ?? undefined,
      fromDate: params.get("fromDate") ?? undefined,
      toDate: params.get("toDate") ?? undefined,
      page,
      limit,
    });
    return apiOk(result);
  } catch (err) {
    return apiError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const ctx = await requireWeddingMember();
    const input = await parseJsonBody(request, createExpenseSchema);
    const expense = await createWeddingExpense(ctx.wedding.id, ctx.user.id, input);
    return apiOk({ expense }, 201);
  } catch (err) {
    return apiError(err);
  }
}
