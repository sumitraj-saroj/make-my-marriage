import mongoose from "mongoose";
import { buildPaginationMeta } from "@/lib/api/pagination";
import { ApiError, parseObjectIdParam } from "@/lib/api/response";
import { connectToDatabase } from "@/lib/db/mongoose";
import type { CreateTaskInput, UpdateTaskInput } from "@/lib/validation/tasks";
import { Event } from "@/models/Event";
import { Membership } from "@/models/Membership";
import { Task, type TaskDoc } from "@/models/Task";
import type { MemberRole, TaskPriority, TaskStatus, WeddingTask } from "@/types/wedding";

export interface TaskAssigneeSummary {
  userId: string;
  name: string;
  role: MemberRole;
}

export interface TaskEventSummary {
  id: string;
  name: string;
}

export type TaskDto = WeddingTask & {
  version: number;
  assignee: TaskAssigneeSummary | null;
  event: TaskEventSummary | null;
};

export interface TaskListFilters {
  view?: "all" | "mine" | "completed";
  mine?: boolean;
  status?: TaskStatus;
  priority?: TaskPriority;
  eventId?: string;
  assignedMemberId?: string;
  page?: number;
  limit?: number;
}

export function serializeTaskDto(
  doc: TaskDoc,
  summaries?: {
    assignee?: TaskAssigneeSummary | null;
    event?: TaskEventSummary | null;
  }
): TaskDto {
  const rawVersion = (doc as TaskDoc & { __v?: number }).__v;
  return {
    id: doc._id.toString(),
    title: doc.title,
    description: doc.description ?? "",
    assignedMemberId: doc.assignedMemberId ? doc.assignedMemberId.toString() : null,
    eventId: doc.eventId ? doc.eventId.toString() : null,
    dueDate: doc.dueDate ? doc.dueDate.toISOString().slice(0, 10) : null,
    priority: doc.priority as TaskPriority,
    status: doc.status as TaskStatus,
    completedAt: doc.completedAt ? doc.completedAt.toISOString() : null,
    version: typeof rawVersion === "number" ? rawVersion : 0,
    assignee: summaries?.assignee ?? null,
    event: summaries?.event ?? null,
  };
}

async function hydrateTaskSummaries(
  weddingId: mongoose.Types.ObjectId,
  docs: TaskDoc[]
): Promise<{
  assigneeMap: Map<string, TaskAssigneeSummary>;
  eventMap: Map<string, TaskEventSummary>;
}> {
  const memberIds = Array.from(
    new Set(
      docs
        .map((d) => d.assignedMemberId?.toString())
        .filter((id): id is string => Boolean(id))
    )
  ).map((id) => new mongoose.Types.ObjectId(id));

  const eventIds = Array.from(
    new Set(
      docs
        .map((d) => d.eventId?.toString())
        .filter((id): id is string => Boolean(id))
    )
  ).map((id) => new mongoose.Types.ObjectId(id));

  const [memberships, events] = await Promise.all([
    memberIds.length > 0
      ? Membership.find({ weddingId, userId: { $in: memberIds } })
          .populate<{ userId: { _id: mongoose.Types.ObjectId; name: string } | null }>(
            "userId",
            "name"
          )
          .lean()
      : Promise.resolve([]),
    eventIds.length > 0
      ? Event.find({ weddingId, _id: { $in: eventIds } })
          .select("name")
          .lean()
      : Promise.resolve([]),
  ]);

  const assigneeMap = new Map<string, TaskAssigneeSummary>();
  for (const m of memberships) {
    if (!m.userId) continue;
    const uid = m.userId._id.toString();
    assigneeMap.set(uid, {
      userId: uid,
      name: m.userId.name,
      role: m.role as MemberRole,
    });
  }

  const eventMap = new Map<string, TaskEventSummary>();
  for (const ev of events) {
    eventMap.set(ev._id.toString(), {
      id: ev._id.toString(),
      name: ev.name,
    });
  }

  return { assigneeMap, eventMap };
}

async function validateTaskReferences(
  weddingId: string,
  assignedMemberId: string | null | undefined,
  eventId: string | null | undefined
): Promise<{
  assignedMemberObjectId: mongoose.Types.ObjectId | null | undefined;
  eventObjectId: mongoose.Types.ObjectId | null | undefined;
}> {
  const wId = new mongoose.Types.ObjectId(weddingId);

  let assignedMemberObjectId: mongoose.Types.ObjectId | null | undefined = undefined;
  if (assignedMemberId !== undefined) {
    if (assignedMemberId === null) {
      assignedMemberObjectId = null;
    } else {
      const mId = parseObjectIdParam(assignedMemberId, "assignedMemberId");
      const exists = await Membership.exists({ weddingId: wId, userId: mId });
      if (!exists) {
        throw new ApiError(
          400,
          "VALIDATION_ERROR",
          "Selected family member does not belong to this wedding."
        );
      }
      assignedMemberObjectId = mId;
    }
  }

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

  return { assignedMemberObjectId, eventObjectId };
}

export async function listWeddingTasks(
  weddingId: string,
  currentUserId: string,
  filters?: TaskListFilters
) {
  await connectToDatabase();
  const wId = new mongoose.Types.ObjectId(weddingId);
  const conditions: Record<string, unknown>[] = [{ weddingId: wId }];

  if (filters?.view === "mine" || filters?.mine) {
    conditions.push({ assignedMemberId: new mongoose.Types.ObjectId(currentUserId) });
  } else if (filters?.view === "completed") {
    conditions.push({ status: "COMPLETED" });
  }

  if (filters?.status) {
    conditions.push({ status: filters.status });
  }

  if (filters?.priority) {
    conditions.push({ priority: filters.priority });
  }

  if (filters?.eventId === "none") {
    conditions.push({ eventId: null });
  } else if (filters?.eventId) {
    conditions.push({ eventId: parseObjectIdParam(filters.eventId, "eventId") });
  }

  if (filters?.assignedMemberId === "none") {
    conditions.push({ assignedMemberId: null });
  } else if (filters?.assignedMemberId) {
    conditions.push({
      assignedMemberId: parseObjectIdParam(filters.assignedMemberId, "assignedMemberId"),
    });
  }

  const query = conditions.length === 1 ? conditions[0] : { $and: conditions };

  const page = Math.max(1, filters?.page ?? 1);
  const limit = Math.min(100, Math.max(1, filters?.limit ?? 25));
  const skip = (page - 1) * limit;

  const [total, docs] = await Promise.all([
    Task.countDocuments(query),
    Task.find(query)
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
  ]);

  const typedDocs = docs as TaskDoc[];
  const { assigneeMap, eventMap } = await hydrateTaskSummaries(wId, typedDocs);

  return {
    items: typedDocs.map((doc) =>
      serializeTaskDto(doc, {
        assignee: doc.assignedMemberId
          ? assigneeMap.get(doc.assignedMemberId.toString()) ?? null
          : null,
        event: doc.eventId ? eventMap.get(doc.eventId.toString()) ?? null : null,
      })
    ),
    pagination: buildPaginationMeta(page, limit, total),
  };
}

export async function createWeddingTask(
  weddingId: string,
  createdByUserId: string,
  input: CreateTaskInput
): Promise<TaskDto> {
  await connectToDatabase();
  const wId = new mongoose.Types.ObjectId(weddingId);
  const { assignedMemberObjectId, eventObjectId } = await validateTaskReferences(
    weddingId,
    input.assignedMemberId ?? null,
    input.eventId ?? null
  );

  const doc = await Task.create({
    weddingId: wId,
    title: input.title,
    description: input.description ?? null,
    assignedMemberId: assignedMemberObjectId ?? null,
    eventId: eventObjectId ?? null,
    dueDate: input.dueDate ? new Date(`${input.dueDate}T00:00:00.000Z`) : null,
    priority: input.priority ?? "MEDIUM",
    status: input.status ?? "TODO",
    completedAt: input.status === "COMPLETED" ? new Date() : null,
    createdBy: new mongoose.Types.ObjectId(createdByUserId),
  });

  const { assigneeMap, eventMap } = await hydrateTaskSummaries(wId, [doc]);
  return serializeTaskDto(doc, {
    assignee: doc.assignedMemberId
      ? assigneeMap.get(doc.assignedMemberId.toString()) ?? null
      : null,
    event: doc.eventId ? eventMap.get(doc.eventId.toString()) ?? null : null,
  });
}

export async function updateWeddingTask(
  weddingId: string,
  rawTaskId: string,
  input: UpdateTaskInput
): Promise<TaskDto> {
  await connectToDatabase();
  const tId = parseObjectIdParam(rawTaskId, "taskId");
  const wId = new mongoose.Types.ObjectId(weddingId);

  const existing = await Task.findOne({ _id: tId, weddingId: wId }).lean();
  if (!existing) {
    throw new ApiError(404, "NOT_FOUND", "Task not found.");
  }

  if (input.version !== undefined && existing.__v !== input.version) {
    throw new ApiError(
      409,
      "CONFLICT",
      "This task was updated in another tab. Refresh and try again."
    );
  }

  const { assignedMemberObjectId, eventObjectId } = await validateTaskReferences(
    weddingId,
    input.assignedMemberId,
    input.eventId
  );

  const updateSet: Record<string, unknown> = {};
  if (input.title !== undefined) updateSet.title = input.title;
  if (input.description !== undefined) updateSet.description = input.description;
  if (assignedMemberObjectId !== undefined) {
    updateSet.assignedMemberId = assignedMemberObjectId;
  }
  if (eventObjectId !== undefined) updateSet.eventId = eventObjectId;
  if (input.dueDate !== undefined) {
    updateSet.dueDate = input.dueDate ? new Date(`${input.dueDate}T00:00:00.000Z`) : null;
  }
  if (input.priority !== undefined) updateSet.priority = input.priority;
  if (input.status !== undefined) {
    updateSet.status = input.status;
    if (input.status !== existing.status) {
      updateSet.completedAt = input.status === "COMPLETED" ? new Date() : null;
    }
  }

  const filter: Record<string, unknown> = { _id: tId, weddingId: wId };
  if (input.version !== undefined) {
    filter.__v = input.version;
  }

  const updated = await Task.findOneAndUpdate(
    filter,
    { $set: updateSet, $inc: { __v: 1 } },
    { returnDocument: "after", runValidators: true }
  ).lean();

  if (!updated) {
    throw new ApiError(
      409,
      "CONFLICT",
      "This task was updated in another tab. Refresh and try again."
    );
  }

  const typedUpdated = updated as TaskDoc;
  const { assigneeMap, eventMap } = await hydrateTaskSummaries(wId, [typedUpdated]);
  return serializeTaskDto(typedUpdated, {
    assignee: typedUpdated.assignedMemberId
      ? assigneeMap.get(typedUpdated.assignedMemberId.toString()) ?? null
      : null,
    event: typedUpdated.eventId
      ? eventMap.get(typedUpdated.eventId.toString()) ?? null
      : null,
  });
}

export async function deleteWeddingTask(weddingId: string, rawTaskId: string) {
  await connectToDatabase();
  const tId = parseObjectIdParam(rawTaskId, "taskId");
  const wId = new mongoose.Types.ObjectId(weddingId);

  const deleted = await Task.findOneAndDelete({ _id: tId, weddingId: wId }).lean();
  if (!deleted) {
    throw new ApiError(404, "NOT_FOUND", "Task not found.");
  }

  return { deleted: true };
}
