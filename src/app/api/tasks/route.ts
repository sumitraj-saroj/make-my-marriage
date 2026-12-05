import type { NextRequest } from "next/server";
import { parsePaginationParams } from "@/lib/api/pagination";
import { apiError, apiOk, assertSameOrigin, parseJsonBody } from "@/lib/api/response";
import { requireWeddingMember } from "@/lib/security/guards";
import { createTaskSchema, TASK_PRIORITIES, TASK_STATUSES } from "@/lib/validation/tasks";
import { createWeddingTask, listWeddingTasks } from "@/modules/task/service";
import type { TaskPriority, TaskStatus } from "@/types/wedding";

export const dynamic = "force-dynamic";

function parseEnumParam<T extends string>(raw: string | null, allowed: readonly T[]): T | undefined {
  return raw && allowed.includes(raw as T) ? (raw as T) : undefined;
}

export async function GET(request: NextRequest) {
  try {
    const ctx = await requireWeddingMember();
    const params = request.nextUrl.searchParams;
    const { page, limit } = parsePaginationParams(params, 25);
    const viewParam = params.get("view");
    const view =
      viewParam === "all" || viewParam === "mine" || viewParam === "completed"
        ? viewParam
        : undefined;

    const result = await listWeddingTasks(ctx.wedding.id, ctx.user.id, {
      view,
      mine: params.get("mine") === "true",
      status: parseEnumParam<TaskStatus>(params.get("status"), TASK_STATUSES),
      priority: parseEnumParam<TaskPriority>(params.get("priority"), TASK_PRIORITIES),
      eventId: params.get("eventId") ?? undefined,
      assignedMemberId: params.get("assignedMemberId") ?? undefined,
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
    const input = await parseJsonBody(request, createTaskSchema);
    const task = await createWeddingTask(ctx.wedding.id, ctx.user.id, input);
    return apiOk({ task }, 201);
  } catch (err) {
    return apiError(err);
  }
}
