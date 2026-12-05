"use client";

import React, { useMemo, useState } from "react";
import {
  CheckCircle2,
  Circle,
  Clock,
  Pencil,
  Plus,
  Trash2,
  UserCheck,
  X,
} from "lucide-react";
import { useWorkspace } from "@/lib/workspace/store";
import { TASK_PRIORITY_LABELS, TASK_STATUS_LABELS } from "@/lib/workspace/labels";
import type { TaskPriority, TaskStatus, WeddingTask } from "@/types/wedding";

type TaskViewTab = "ALL" | "MINE" | "COMPLETED";

interface TaskFormState {
  title: string;
  description: string;
  assignedMemberId: string;
  eventId: string;
  dueDate: string;
  priority: TaskPriority;
  status: TaskStatus;
}

const EMPTY_TASK_FORM: TaskFormState = {
  title: "",
  description: "",
  assignedMemberId: "",
  eventId: "",
  dueDate: "",
  priority: "MEDIUM",
  status: "TODO",
};

export default function TasksPage() {
  const { state, activeMember, addTask, updateTask, deleteTask } = useWorkspace();

  const [viewTab, setViewTab] = useState<TaskViewTab>("ALL");
  const [statusFilter, setStatusFilter] = useState<TaskStatus | "ALL">("ALL");
  const [eventFilter, setEventFilter] = useState<string>("ALL");
  const [memberFilter, setMemberFilter] = useState<string>("ALL");
  const [priorityFilter, setPriorityFilter] = useState<TaskPriority | "ALL">("ALL");

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<TaskFormState>(EMPTY_TASK_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busyTaskId, setBusyTaskId] = useState<string | null>(null);

  const memberMap = useMemo(
    () => new Map(state.members.map((m) => [m.id, m])),
    [state.members]
  );
  const eventMap = useMemo(
    () => new Map(state.events.map((ev) => [ev.id, ev])),
    [state.events]
  );

  const filteredTasks = useMemo(() => {
    return state.tasks
      .filter((task) => {
        if (viewTab === "MINE" && task.assignedMemberId !== activeMember.id) {
          return false;
        }
        if (viewTab === "COMPLETED" && task.status !== "COMPLETED") {
          return false;
        }
        if (statusFilter !== "ALL" && task.status !== statusFilter) {
          return false;
        }
        if (eventFilter === "NONE" && task.eventId !== null) {
          return false;
        }
        if (eventFilter !== "ALL" && eventFilter !== "NONE" && task.eventId !== eventFilter) {
          return false;
        }
        if (memberFilter === "UNASSIGNED" && task.assignedMemberId !== null) {
          return false;
        }
        if (
          memberFilter !== "ALL" &&
          memberFilter !== "UNASSIGNED" &&
          task.assignedMemberId !== memberFilter
        ) {
          return false;
        }
        if (priorityFilter !== "ALL" && task.priority !== priorityFilter) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        const completedDiff =
          (a.status === "COMPLETED" ? 1 : 0) - (b.status === "COMPLETED" ? 1 : 0);
        if (completedDiff !== 0) return completedDiff;
        return (a.dueDate ?? "9999-12-31").localeCompare(b.dueDate ?? "9999-12-31");
      });
  }, [
    state.tasks,
    viewTab,
    activeMember.id,
    statusFilter,
    eventFilter,
    memberFilter,
    priorityFilter,
  ]);

  const openCreateForm = () => {
    setEditingId(null);
    setForm({
      ...EMPTY_TASK_FORM,
      assignedMemberId: activeMember.id,
    });
    setFormError(null);
    setIsFormOpen(true);
  };

  const openEditForm = (task: WeddingTask) => {
    setEditingId(task.id);
    setForm({
      title: task.title,
      description: task.description,
      assignedMemberId: task.assignedMemberId ?? "",
      eventId: task.eventId ?? "",
      dueDate: task.dueDate ?? "",
      priority: task.priority,
      status: task.status,
    });
    setFormError(null);
    setIsFormOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    if (!form.title.trim()) {
      setFormError("Please enter a task title.");
      return;
    }

    const payload = {
      title: form.title.trim(),
      description: form.description.trim(),
      assignedMemberId: form.assignedMemberId || null,
      eventId: form.eventId || null,
      dueDate: form.dueDate || null,
      priority: form.priority,
      status: form.status,
    };

    setFormError(null);
    setSaving(true);
    const res = editingId
      ? await updateTask(editingId, payload)
      : await addTask(payload);
    setSaving(false);

    if (!res.ok) {
      setFormError(res.error ?? "Unable to save task.");
      return;
    }

    setIsFormOpen(false);
    setEditingId(null);
  };

  const handleTaskPatch = async (
    taskId: string,
    patch: Partial<Omit<WeddingTask, "id">>
  ) => {
    if (busyTaskId === taskId) return;
    setActionError(null);
    setBusyTaskId(taskId);
    const res = await updateTask(taskId, patch);
    setBusyTaskId(null);
    if (!res.ok) {
      setActionError(res.error ?? "Unable to update task.");
    }
  };

  const handleDeleteTask = async (taskId: string) => {
    if (busyTaskId === taskId) return;
    setActionError(null);
    setBusyTaskId(taskId);
    const res = await deleteTask(taskId);
    setBusyTaskId(null);
    if (!res.ok) {
      setActionError(res.error ?? "Unable to delete task.");
    }
  };

  const cycleTaskStatus = (task: WeddingTask) => {
    const next: TaskStatus =
      task.status === "TODO"
        ? "IN_PROGRESS"
        : task.status === "IN_PROGRESS"
        ? "COMPLETED"
        : "TODO";
    void handleTaskPatch(task.id, { status: next });
  };

  const counts = {
    all: state.tasks.length,
    mine: state.tasks.filter((t) => t.assignedMemberId === activeMember.id).length,
    completed: state.tasks.filter((t) => t.status === "COMPLETED").length,
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div className="min-w-0 max-w-xl">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#7C2D36]">
            Shared Responsibilities
          </p>
          <h1 className="mt-1 font-serif text-3xl md:text-4xl font-medium text-[#18181B]">
            Checklist & Tasks
          </h1>
          <p className="mt-1 text-sm text-[#57534E]">
            Assign responsibilities to family members and link them to specific ceremonies.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateForm}
          className="min-h-[44px] shrink-0 whitespace-nowrap inline-flex items-center justify-center gap-2 rounded-full bg-[#7C2D36] hover:bg-[#63222A] active:scale-[0.98] px-5 py-2.5 text-sm font-medium text-[#FAF8F5] shadow-sm transition-all cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Add Task
        </button>
      </div>

      {/* View Tabs & Filters */}
      <section className="rounded-2xl border border-[#E7E2DA] bg-white p-4 space-y-4">
        <div className="flex flex-wrap items-center gap-2 border-b border-[#F3EFE8] pb-3">
          {(
            [
              { id: "ALL", label: `All Tasks (${counts.all})` },
              { id: "MINE", label: `My Tasks (${counts.mine})` },
              { id: "COMPLETED", label: `Completed (${counts.completed})` },
            ] as const
          ).map((tab) => {
            const active = viewTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setViewTab(tab.id)}
                className={`min-h-[38px] rounded-full px-4 text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? "bg-[#7C2D36] text-[#FAF8F5]"
                    : "bg-[#FAF8F5] text-[#57534E] hover:bg-[#F3EFE8] hover:text-[#18181B]"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label htmlFor="filter-task-status" className="block text-[11px] font-semibold uppercase tracking-wider text-[#57534E] mb-1">
              Status
            </label>
            <select
              id="filter-task-status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as TaskStatus | "ALL")}
              className="w-full h-[40px] rounded-xl border border-[#D8CEC2] bg-[#FAF8F5] px-3 text-xs text-[#18181B] leading-[38px] whitespace-nowrap overflow-hidden text-ellipsis"
            >
              <option value="ALL">All Statuses</option>
              <option value="TODO">To Do</option>
              <option value="IN_PROGRESS">In Progress</option>
              <option value="COMPLETED">Completed</option>
            </select>
          </div>

          <div>
            <label htmlFor="filter-task-event" className="block text-[11px] font-semibold uppercase tracking-wider text-[#57534E] mb-1">
              Event
            </label>
            <select
              id="filter-task-event"
              value={eventFilter}
              onChange={(e) => setEventFilter(e.target.value)}
              className="w-full h-[40px] rounded-xl border border-[#D8CEC2] bg-[#FAF8F5] px-3 text-xs text-[#18181B] leading-[38px] whitespace-nowrap overflow-hidden text-ellipsis"
            >
              <option value="ALL">All Events</option>
              <option value="NONE">General Wedding</option>
              {state.events.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="filter-task-member" className="block text-[11px] font-semibold uppercase tracking-wider text-[#57534E] mb-1">
              Assigned Member
            </label>
            <select
              id="filter-task-member"
              value={memberFilter}
              onChange={(e) => setMemberFilter(e.target.value)}
              className="w-full h-[40px] rounded-xl border border-[#D8CEC2] bg-[#FAF8F5] px-3 text-xs text-[#18181B] leading-[38px] whitespace-nowrap overflow-hidden text-ellipsis"
            >
              <option value="ALL">Anyone</option>
              <option value="UNASSIGNED">Unassigned</option>
              {state.members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} ({m.relation})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="filter-task-priority" className="block text-[11px] font-semibold uppercase tracking-wider text-[#57534E] mb-1">
              Priority
            </label>
            <select
              id="filter-task-priority"
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value as TaskPriority | "ALL")}
              className="w-full h-[40px] rounded-xl border border-[#D8CEC2] bg-[#FAF8F5] px-3 text-xs text-[#18181B] leading-[38px] whitespace-nowrap overflow-hidden text-ellipsis"
            >
              <option value="ALL">All Priorities</option>
              <option value="HIGH">High</option>
              <option value="MEDIUM">Medium</option>
              <option value="LOW">Low</option>
            </select>
          </div>
        </div>
      </section>

      {/* Task List */}
      {actionError && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-[#991B1B]"
        >
          {actionError}
        </div>
      )}

      <div className="space-y-2.5">
        {filteredTasks.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#D8CEC2] bg-white p-10 text-center">
            <UserCheck className="w-8 h-8 text-[#B8863B] mx-auto mb-3" strokeWidth={1.5} />
            <h2 className="font-serif text-2xl font-medium text-[#18181B]">
              No tasks match your filters
            </h2>
            <p className="mt-1 text-sm text-[#57534E]">
              Try clearing a filter or create a new task for your family team.
            </p>
          </div>
        ) : (
          filteredTasks.map((task) => {
            const member = task.assignedMemberId
              ? memberMap.get(task.assignedMemberId)
              : null;
            const linkedEvent = task.eventId ? eventMap.get(task.eventId) : null;
            const isCompleted = task.status === "COMPLETED";

            return (
              <div
                key={task.id}
                className="rounded-2xl border border-[#E7E2DA] bg-white p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() => cycleTaskStatus(task)}
                    aria-label={`Cycle status for ${task.title}`}
                    className="mt-0.5 text-[#7C2D36] hover:text-[#63222A] shrink-0 cursor-pointer"
                  >
                    {isCompleted ? (
                      <CheckCircle2 className="w-5 h-5" />
                    ) : task.status === "IN_PROGRESS" ? (
                      <Clock className="w-5 h-5 text-[#B8863B]" />
                    ) : (
                      <Circle className="w-5 h-5 text-[#A8A29E]" />
                    )}
                  </button>

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3
                        className={`text-sm font-semibold ${
                          isCompleted ? "line-through text-[#78716C]" : "text-[#18181B]"
                        }`}
                      >
                        {task.title}
                      </h3>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                          task.priority === "HIGH"
                            ? "bg-red-50 text-[#991B1B] border border-red-200"
                            : task.priority === "MEDIUM"
                            ? "bg-[#FAF8F5] text-[#7C2D36] border border-[#B8863B]/40"
                            : "bg-[#F3EFE8] text-[#57534E]"
                        }`}
                      >
                        {TASK_PRIORITY_LABELS[task.priority]}
                      </span>
                      <span className="rounded-full bg-[#F3EFE8] px-2 py-0.5 text-[10px] font-medium text-[#57534E]">
                        {TASK_STATUS_LABELS[task.status]}
                      </span>
                    </div>

                    {task.description && (
                      <p className="mt-1 text-xs text-[#57534E]">{task.description}</p>
                    )}

                    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#57534E]">
                      <span className={member ? "text-[#18181B] font-medium" : "italic text-[#78716C]"}>
                        {member ? `Assigned to ${member.name}` : "Unassigned"}
                      </span>
                      <span>·</span>
                      <span>{linkedEvent ? linkedEvent.name : "General Wedding"}</span>
                      {task.dueDate && (
                        <>
                          <span>·</span>
                          <span className="tabular-nums">Due {task.dueDate}</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                  <select
                    aria-label={`Change status of ${task.title}`}
                    value={task.status}
                    disabled={busyTaskId === task.id}
                    onChange={(e) =>
                      void handleTaskPatch(task.id, { status: e.target.value as TaskStatus })
                    }
                    className="h-[38px] rounded-xl border border-[#D8CEC2] bg-[#FAF8F5] pl-2.5 pr-1.5 text-xs text-[#18181B] leading-[36px] whitespace-nowrap overflow-hidden text-ellipsis cursor-pointer disabled:opacity-60"
                  >
                    <option value="TODO">To Do</option>
                    <option value="IN_PROGRESS">In Progress</option>
                    <option value="COMPLETED">Completed</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => openEditForm(task)}
                    aria-label={`Edit ${task.title}`}
                    className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] hover:bg-[#F3EFE8] text-[#57534E] cursor-pointer"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    disabled={busyTaskId === task.id}
                    onClick={() => void handleDeleteTask(task.id)}
                    aria-label={`Delete ${task.title}`}
                    className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] hover:bg-red-50 text-[#57534E] hover:text-[#991B1B] cursor-pointer disabled:opacity-60"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Add / Edit Task Modal */}
      {isFormOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="task-modal-title"
        >
          <div className="w-full max-w-lg rounded-2xl border border-[#E7E2DA] bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-[#E7E2DA] pb-3">
              <h2 id="task-modal-title" className="font-serif text-2xl font-medium text-[#18181B]">
                {editingId ? "Edit Task" : "Add Task"}
              </h2>
              <button
                type="button"
                onClick={() => setIsFormOpen(false)}
                aria-label="Close task dialog"
                className="p-2 rounded-lg text-[#57534E] hover:bg-[#F3EFE8] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              <div>
                <label htmlFor="task-title" className="block text-xs font-semibold text-[#18181B] mb-1">
                  Task Title *
                </label>
                <input
                  id="task-title"
                  type="text"
                  value={form.title}
                  onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                  placeholder="e.g. Confirm Dhol artists for Baraat"
                  className="w-full min-h-[44px] rounded-xl border border-[#D8CEC2] bg-[#FAF8F5] px-3.5 text-sm text-[#18181B] focus-visible:outline-none focus-visible:border-[#7C2D36] focus-visible:ring-3 focus-visible:ring-[#7C2D36]/20"
                />
              </div>

              <div>
                <label htmlFor="task-desc" className="block text-xs font-semibold text-[#18181B] mb-1">
                  Notes
                </label>
                <textarea
                  id="task-desc"
                  rows={2}
                  value={form.description}
                  onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                  placeholder="Important reminders or vendor contact details..."
                  className="w-full rounded-xl border border-[#D8CEC2] bg-[#FAF8F5] p-3 text-sm text-[#18181B] focus-visible:outline-none focus-visible:border-[#7C2D36] focus-visible:ring-3 focus-visible:ring-[#7C2D36]/20"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="task-member" className="block text-xs font-semibold text-[#18181B] mb-1">
                    Assign To
                  </label>
                  <select
                    id="task-member"
                    value={form.assignedMemberId}
                    onChange={(e) => setForm((f) => ({ ...f, assignedMemberId: e.target.value }))}
                    className="w-full h-[44px] rounded-xl border border-[#D8CEC2] bg-[#FAF8F5] px-3 text-sm text-[#18181B] leading-[42px] whitespace-nowrap overflow-hidden text-ellipsis"
                  >
                    <option value="">Unassigned</option>
                    {state.members.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} ({m.relation})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="task-event" className="block text-xs font-semibold text-[#18181B] mb-1">
                    Linked Ceremony
                  </label>
                  <select
                    id="task-event"
                    value={form.eventId}
                    onChange={(e) => setForm((f) => ({ ...f, eventId: e.target.value }))}
                    className="w-full h-[44px] rounded-xl border border-[#D8CEC2] bg-[#FAF8F5] px-3 text-sm text-[#18181B] leading-[42px] whitespace-nowrap overflow-hidden text-ellipsis"
                  >
                    <option value="">General Wedding</option>
                    {state.events.map((ev) => (
                      <option key={ev.id} value={ev.id}>
                        {ev.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="task-due" className="block text-xs font-semibold text-[#18181B] mb-1">
                    Due Date
                  </label>
                  <input
                    id="task-due"
                    type="date"
                    value={form.dueDate}
                    onChange={(e) => setForm((f) => ({ ...f, dueDate: e.target.value }))}
                    className="w-full min-h-[44px] rounded-xl border border-[#D8CEC2] bg-[#FAF8F5] px-3 text-sm text-[#18181B]"
                  />
                </div>
                <div>
                  <label htmlFor="task-priority" className="block text-xs font-semibold text-[#18181B] mb-1">
                    Priority
                  </label>
                  <select
                    id="task-priority"
                    value={form.priority}
                    onChange={(e) => setForm((f) => ({ ...f, priority: e.target.value as TaskPriority }))}
                    className="w-full h-[44px] rounded-xl border border-[#D8CEC2] bg-[#FAF8F5] px-3 text-sm text-[#18181B] leading-[42px] whitespace-nowrap overflow-hidden text-ellipsis"
                  >
                    <option value="HIGH">High</option>
                    <option value="MEDIUM">Medium</option>
                    <option value="LOW">Low</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="task-status" className="block text-xs font-semibold text-[#18181B] mb-1">
                    Status
                  </label>
                  <select
                    id="task-status"
                    value={form.status}
                    onChange={(e) => setForm((f) => ({ ...f, status: e.target.value as TaskStatus }))}
                    className="w-full h-[44px] rounded-xl border border-[#D8CEC2] bg-[#FAF8F5] px-3 text-sm text-[#18181B] leading-[42px] whitespace-nowrap overflow-hidden text-ellipsis"
                  >
                    <option value="TODO">To Do</option>
                    <option value="IN_PROGRESS">In Progress</option>
                    <option value="COMPLETED">Completed</option>
                  </select>
                </div>
              </div>

              {formError && (
                <p role="alert" className="text-[13px] font-medium text-[#991B1B]">
                  {formError}
                </p>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[#E7E2DA]">
                <button
                  type="button"
                  onClick={() => setIsFormOpen(false)}
                  className="min-h-[44px] rounded-full border border-[#D8CEC2] bg-white hover:bg-[#FAF8F5] px-5 text-sm font-medium text-[#18181B] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="min-h-[44px] rounded-full bg-[#7C2D36] hover:bg-[#63222A] disabled:opacity-60 px-6 text-sm font-medium text-[#FAF8F5] cursor-pointer"
                >
                  {saving ? "Saving..." : editingId ? "Save Changes" : "Add Task"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
