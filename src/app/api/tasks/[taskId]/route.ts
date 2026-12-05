import type { NextRequest } from "next/server";
import { apiError, apiOk, assertSameOrigin, parseJsonBody } from "@/lib/api/response";
import { requireWeddingMember } from "@/lib/security/guards";
import { updateTaskSchema } from "@/lib/validation/tasks";
import { deleteWeddingTask, updateWeddingTask } from "@/modules/task/service";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ taskId: string }> }
) {
  try {
    assertSameOrigin(request);
    const ctx = await requireWeddingMember();
    const { taskId } = await context.params;
    const input = await parseJsonBody(request, updateTaskSchema);
    const task = await updateWeddingTask(ctx.wedding.id, taskId, input);
    return apiOk({ task });
  } catch (err) {
    return apiError(err);
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ taskId: string }> }
) {
  try {
    assertSameOrigin(request);
    const ctx = await requireWeddingMember();
    const { taskId } = await context.params;
    const result = await deleteWeddingTask(ctx.wedding.id, taskId);
    return apiOk(result);
  } catch (err) {
    return apiError(err);
  }
}
