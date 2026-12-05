import type { NextRequest } from "next/server";
import { apiError, apiOk, assertSameOrigin, parseJsonBody } from "@/lib/api/response";
import { requireWeddingMember } from "@/lib/security/guards";
import { updateExpenseSchema } from "@/lib/validation/expenses";
import {
  deleteWeddingExpense,
  getWeddingExpense,
  updateWeddingExpense,
} from "@/modules/expense/service";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ expenseId: string }> }
) {
  try {
    const ctx = await requireWeddingMember();
    const { expenseId } = await context.params;
    const expense = await getWeddingExpense(ctx.wedding.id, expenseId);
    return apiOk({ expense });
  } catch (err) {
    return apiError(err);
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ expenseId: string }> }
) {
  try {
    assertSameOrigin(request);
    const ctx = await requireWeddingMember();
    const { expenseId } = await context.params;
    const input = await parseJsonBody(request, updateExpenseSchema);
    const expense = await updateWeddingExpense(ctx.wedding.id, expenseId, input);
    return apiOk({ expense });
  } catch (err) {
    return apiError(err);
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ expenseId: string }> }
) {
  try {
    assertSameOrigin(request);
    const ctx = await requireWeddingMember();
    const { expenseId } = await context.params;
    const result = await deleteWeddingExpense(ctx.wedding.id, expenseId);
    return apiOk(result);
  } catch (err) {
    return apiError(err);
  }
}
