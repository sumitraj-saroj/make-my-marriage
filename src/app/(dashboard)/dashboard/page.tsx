"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Calendar,
  CalendarDays,
  CheckCircle2,
  Circle,
  Clock,
  Images,
  IndianRupee,
  MapPin,
  QrCode,
  Store,
  UserPlus,
  Users,
} from "lucide-react";
import { useWorkspace } from "@/lib/workspace/store";
import { getWeddingCountdown } from "@/lib/format/countdown";
import { formatInrFromPaise } from "@/lib/format/inr";
import {
  formatEventDateLabel,
  formatEventTimeLabel,
  sortEventsChronologically,
} from "@/lib/workspace/helpers";

export default function DashboardPage() {
  const { state, photosAllTotal, updateTask } = useWorkspace();
  const { wedding, events, tasks, guests, expenses, vendors } = state;
  const [taskError, setTaskError] = useState<string | null>(null);

  const countdown = getWeddingCountdown(wedding.weddingDate, wedding.timeZone);
  const completedTasks = tasks.filter((t) => t.status === "COMPLETED").length;
  const rsvpResponded = guests.filter((g) => g.rsvp.status !== "PENDING").length;
  const attendingPeople = guests.reduce((sum, g) => sum + g.rsvp.attendingCount, 0);
  const totalExpensesPaise = expenses.reduce((sum, ex) => sum + ex.amountPaise, 0);

  const upcomingEvents = sortEventsChronologically(events).slice(0, 4);

  const upcomingTasks = [...tasks]
    .filter((t) => t.status !== "COMPLETED")
    .sort((a, b) => (a.dueDate ?? "9999-12-31").localeCompare(b.dueDate ?? "9999-12-31"))
    .slice(0, 5);

  const formattedWeddingDate = new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${wedding.weddingDate}T00:00:00Z`));

  return (
    <div className="space-y-8">
      <section className="rounded-2xl border border-[#E7E2DA] bg-white p-6 md:p-8 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
        <div className="min-w-0 max-w-xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-[#B8863B]/45 bg-[#FAF8F5] text-xs font-semibold text-[#7C2D36] tabular-nums">
            <Clock className="w-3.5 h-3.5 text-[#B8863B]" strokeWidth={1.6} />
            <span suppressHydrationWarning>{countdown.label}</span>
          </div>
          <h1 className="mt-3 font-serif text-3xl md:text-[42px] leading-[1.08] font-medium text-[#18181B]">
            {wedding.title}
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-sm text-[#57534E]">
            <span className="inline-flex items-center gap-1.5 tabular-nums">
              <Calendar className="w-4 h-4 text-[#B8863B]" strokeWidth={1.5} />
              {formattedWeddingDate}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-[#B8863B]" strokeWidth={1.5} />
              {wedding.location.formattedAddress}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Link
            href="/events"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#D8CEC2] bg-[#FAF8F5] hover:bg-[#F3EFE8] px-4 py-2.5 text-xs font-medium text-[#18181B] transition-colors shrink-0 whitespace-nowrap"
          >
            <CalendarDays className="w-3.5 h-3.5 text-[#7C2D36]" />
            Add Event
          </Link>
          <Link
            href="/guests"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#D8CEC2] bg-[#FAF8F5] hover:bg-[#F3EFE8] px-4 py-2.5 text-xs font-medium text-[#18181B] transition-colors shrink-0 whitespace-nowrap"
          >
            <UserPlus className="w-3.5 h-3.5 text-[#7C2D36]" />
            Add Guest
          </Link>
          <Link
            href="/expenses"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#D8CEC2] bg-[#FAF8F5] hover:bg-[#F3EFE8] px-4 py-2.5 text-xs font-medium text-[#18181B] transition-colors shrink-0 whitespace-nowrap"
          >
            <IndianRupee className="w-3.5 h-3.5 text-[#7C2D36]" />
            Log Expense
          </Link>
          <Link
            href="/photos"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#65222A] bg-burgundy hover:bg-[#6B252D] px-4 py-2.5 text-xs font-medium text-[#FAF8F5] transition-colors shrink-0 whitespace-nowrap"
          >
            <QrCode className="w-3.5 h-3.5" />
            Share QR Gallery
          </Link>
        </div>
      </section>

      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <Link
          href="/events"
          className="rounded-2xl border border-[#E7E2DA] bg-white p-5 hover:border-[#D8CEC2] transition-colors"
        >
          <div className="flex items-center justify-between text-xs font-medium text-[#57534E]">
            <span>Wedding Events</span>
            <CalendarDays className="w-4 h-4 text-[#B8863B]" strokeWidth={1.6} />
          </div>
          <div className="mt-2 text-3xl font-semibold text-[#18181B] tabular-nums">{events.length}</div>
          <div className="mt-1 text-xs text-[#57534E]">Scheduled ceremonies</div>
        </Link>

        <Link
          href="/tasks"
          className="rounded-2xl border border-[#E7E2DA] bg-white p-5 hover:border-[#D8CEC2] transition-colors"
        >
          <div className="flex items-center justify-between text-xs font-medium text-[#57534E]">
            <span>Family Tasks</span>
            <CheckCircle2 className="w-4 h-4 text-[#B8863B]" strokeWidth={1.6} />
          </div>
          <div className="mt-2 text-3xl font-semibold text-[#18181B] tabular-nums">
            {completedTasks}{" "}
            <span className="text-base font-normal text-[#57534E]">/ {tasks.length}</span>
          </div>
          <div className="mt-1 text-xs text-[#57534E]">Completed tasks</div>
        </Link>

        <Link
          href="/guests"
          className="rounded-2xl border border-[#E7E2DA] bg-white p-5 hover:border-[#D8CEC2] transition-colors"
        >
          <div className="flex items-center justify-between text-xs font-medium text-[#57534E]">
            <span>Guests &amp; RSVPs</span>
            <Users className="w-4 h-4 text-[#B8863B]" strokeWidth={1.6} />
          </div>
          <div className="mt-2 text-3xl font-semibold text-[#18181B] tabular-nums">
            {rsvpResponded}{" "}
            <span className="text-base font-normal text-[#57534E]">/ {guests.length} responded</span>
          </div>
          <div className="mt-1 text-xs text-[#7C2D36] font-medium tabular-nums">
            {attendingPeople} attending guests confirmed
          </div>
        </Link>

        <Link
          href="/expenses"
          className="rounded-2xl border border-[#E7E2DA] bg-white p-5 hover:border-[#D8CEC2] transition-colors"
        >
          <div className="flex items-center justify-between text-xs font-medium text-[#57534E]">
            <span>Total Expenses</span>
            <IndianRupee className="w-4 h-4 text-[#B8863B]" strokeWidth={1.6} />
          </div>
          <div className="mt-2 text-3xl font-semibold text-[#18181B] tabular-nums">
            {formatInrFromPaise(totalExpensesPaise)}
          </div>
          <div className="mt-1 text-xs text-[#57534E] tabular-nums">
            Across {expenses.length} recorded entries
          </div>
        </Link>

        <Link
          href="/vendors"
          className="rounded-2xl border border-[#E7E2DA] bg-white p-5 hover:border-[#D8CEC2] transition-colors"
        >
          <div className="flex items-center justify-between text-xs font-medium text-[#57534E]">
            <span>My Vendors</span>
            <Store className="w-4 h-4 text-[#B8863B]" strokeWidth={1.6} />
          </div>
          <div className="mt-2 text-3xl font-semibold text-[#18181B] tabular-nums">{vendors.length}</div>
          <div className="mt-1 text-xs text-[#57534E]">Saved &amp; discovered vendors</div>
        </Link>

        <Link
          href="/photos"
          className="rounded-2xl border border-[#E7E2DA] bg-white p-5 hover:border-[#D8CEC2] transition-colors"
        >
          <div className="flex items-center justify-between text-xs font-medium text-[#57534E]">
            <span>Private Gallery</span>
            <Images className="w-4 h-4 text-[#B8863B]" strokeWidth={1.6} />
          </div>
          <div className="mt-2 text-3xl font-semibold text-[#18181B] tabular-nums">{photosAllTotal}</div>
          <div className="mt-1 text-xs text-[#57534E]">
            Guest uploads {wedding.gallery.guestUploadEnabled ? "enabled" : "paused"}
          </div>
        </Link>
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 rounded-2xl border border-[#E7E2DA] bg-white p-6">
          <div className="flex items-center justify-between pb-4 border-b border-[#E7E2DA]">
            <h2 className="font-serif text-2xl font-medium text-[#18181B]">Upcoming Events</h2>
            <Link
              href="/events"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#7C2D36] hover:underline"
            >
              View all
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="mt-4 space-y-3">
            {upcomingEvents.length === 0 ? (
              <p className="text-sm text-[#57534E] py-4">
                No ceremonies added yet. Create your first event to build the wedding schedule.
              </p>
            ) : (
              upcomingEvents.map((event) => (
                <div
                  key={event.id}
                  className="rounded-xl border border-[#E7E2DA] bg-[#FAF8F5]/70 px-4 py-3 flex items-center justify-between gap-4"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[#18181B]">{event.name}</div>
                    <div className="text-xs text-[#57534E] mt-0.5 truncate">{event.venueName}</div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xs font-medium text-[#18181B] tabular-nums">
                      {formatEventDateLabel(event.startsAt, wedding.timeZone)} ·{" "}
                      {formatEventTimeLabel(event.startsAt, wedding.timeZone)}
                    </div>
                    {event.dressCode && (
                      <div className="text-[11px] text-[#B8863B] mt-0.5">{event.dressCode}</div>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="lg:col-span-6 rounded-2xl border border-[#E7E2DA] bg-white p-6">
          <div className="flex items-center justify-between pb-4 border-b border-[#E7E2DA]">
            <h2 className="font-serif text-2xl font-medium text-[#18181B]">Upcoming Tasks</h2>
            <Link
              href="/tasks"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#7C2D36] hover:underline"
            >
              View all
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="mt-4 space-y-3">
            {taskError && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-[#991B1B]"
              >
                {taskError}
              </div>
            )}
            {upcomingTasks.length === 0 ? (
              <p className="text-sm text-[#57534E] py-4">
                All tasks are completed! Add new tasks as planning progresses.
              </p>
            ) : (
              upcomingTasks.map((task) => {
                const assignee = state.members.find((m) => m.id === task.assignedMemberId);
                return (
                  <div
                    key={task.id}
                    className="rounded-xl border border-[#E7E2DA] bg-white px-4 py-3 flex items-center justify-between gap-3"
                  >
                    <button
                      type="button"
                      onClick={async () => {
                        setTaskError(null);
                        const res = await updateTask(task.id, { status: "COMPLETED" });
                        if (!res.ok) {
                          setTaskError(res.error ?? "Unable to update task.");
                        }
                      }}
                      className="flex items-start gap-3 text-left min-w-0 cursor-pointer group"
                      title="Mark task completed"
                    >
                      <Circle
                        className="w-4 h-4 mt-0.5 shrink-0 text-[#D8CEC2] group-hover:text-[#7C2D36] transition-colors"
                        strokeWidth={1.75}
                      />
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-[#18181B] group-hover:text-[#7C2D36] transition-colors truncate">
                          {task.title}
                        </div>
                        <div className="text-xs text-[#57534E] mt-0.5 tabular-nums">
                          {assignee ? `${assignee.name} (${assignee.relation})` : "Unassigned"}
                          {task.dueDate ? ` · Due ${task.dueDate}` : ""}
                        </div>
                      </div>
                    </button>
                    <span
                      className={`text-[11px] font-medium px-2.5 py-0.5 rounded-full border shrink-0 ${
                        task.priority === "HIGH"
                          ? "border-[#7C2D36]/30 bg-[#7C2D36]/8 text-[#7C2D36]"
                          : task.priority === "MEDIUM"
                          ? "border-[#B8863B]/40 bg-[#FAF8F5] text-[#8F6524]"
                          : "border-[#E7E2DA] bg-[#F3EFE8] text-[#57534E]"
                      }`}
                    >
                      {task.priority}
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
