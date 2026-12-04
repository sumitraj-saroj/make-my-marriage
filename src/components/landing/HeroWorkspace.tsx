"use client";

import React, { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { BorderBeam } from "border-beam";
import { Calendar, CalendarPlus, CheckCircle2, Clock, MapPin, MessageCircle, Users } from "lucide-react";
import { formatInrFromPaise } from "@/lib/format/inr";
import { getWeddingCountdown } from "@/lib/format/countdown";
import {
  DEMO_COUPLE_NAMES,
  DEMO_EXPENSE_CATEGORIES,
  DEMO_FAMILY_MEMBER_COUNT,
  DEMO_FEATURED_GUESTS,
  DEMO_FEATURED_TASKS,
  DEMO_GUEST_STATS,
  DEMO_TASK_STATS,
  DEMO_TOTAL_EXPENSES_PAISE,
  DEMO_WEDDING,
  DEMO_WEDDING_DATE,
  DEMO_WEDDING_DATE_ISO,
  DEMO_WEDDING_EVENTS,
  DEMO_WEDDING_LOCATION,
  DEMO_WEDDING_TIME_ZONE,
} from "@/data/demoWedding";

type WorkspaceTab = "overview" | "events" | "guests" | "expenses";

const WORKSPACE_TABS: { id: WorkspaceTab; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "events", label: "Events" },
  { id: "guests", label: "Guests" },
  { id: "expenses", label: "Expenses" },
];

export function HeroWorkspace() {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("overview");
  const reduceMotion = useReducedMotion();
  const countdown = getWeddingCountdown(DEMO_WEDDING_DATE_ISO, DEMO_WEDDING_TIME_ZONE);
  const upcomingRituals = DEMO_WEDDING_EVENTS.slice(0, 3);

  return (
    <section className="pt-10 pb-16 px-4 sm:pt-14 sm:pb-24 sm:px-8">
      <div className="max-w-4xl mx-auto text-center">
        <div className="flex justify-center">
          <BorderBeam
            size="sm"
            colorVariant="sunset"
            theme="light"
            strength={1}
            brightness={1.65}
            saturation={1.35}
            duration={3.2}
            hueRange={8}
            borderRadius={999}
            active={!reduceMotion}
            className="inline-flex"
          >
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-[#E7E2DA]/70 bg-white text-[11px] font-medium uppercase tracking-[0.14em] text-[#57534E]">
              <span className="h-1.5 w-1.5 rotate-45 bg-[#B8863B]" aria-hidden="true" />
              Built for Indian weddings
            </div>
          </BorderBeam>
        </div>

        <h1 className="mt-6 font-serif text-[36px] sm:text-5xl md:text-[62px] leading-[1.08] md:leading-[1.06] tracking-[-0.02em] font-medium text-[#18181B]">
          One calm home for your <em className="italic font-normal text-[#7C2D36] pb-1 inline-block">entire</em> wedding.
        </h1>

        <p className="mt-4 sm:mt-5 text-[15px] sm:text-[17px] leading-[1.6] text-[#57534E] max-w-[540px] mx-auto">
          Plan multi-day rituals, guest RSVPs, INR expenses, vendors, and private memories together, without the Excel and WhatsApp chaos.
        </p>

        <div className="mt-7 sm:mt-8 flex flex-col sm:flex-row items-center justify-center gap-4 sm:gap-7">
          <Link
            href="/onboarding"
            className="min-h-[44px] w-full sm:w-auto whitespace-nowrap inline-flex items-center justify-center gap-2.5 rounded-full border border-[#531B22] bg-gradient-to-b from-[#8F3843] via-[#7C2D36] to-[#65222A] hover:from-[#9A3E4A] hover:via-[#86323C] hover:to-[#6D252E] active:scale-[0.98] active:shadow-[inset_0_2px_4px_rgba(0,0,0,0.28)] px-6 py-3 text-[15px] font-medium text-[#FAF8F5] shadow-[inset_0_1px_0_rgba(255,255,255,0.3),inset_0_-1px_0_rgba(0,0,0,0.24),0_3px_8px_rgba(74,25,32,0.28),0_1px_2px_rgba(24,24,27,0.16)] transition-all"
          >
            <CalendarPlus className="w-4 h-4 shrink-0 text-[#FAF8F5]/95" strokeWidth={1.75} />
            Create Your Wedding
          </Link>
          <a
            href="#workspace-preview"
            className="min-h-[44px] inline-flex items-center justify-center text-sm font-medium text-[#18181B] underline decoration-[#B8863B] underline-offset-4 hover:text-[#7C2D36] transition-colors whitespace-nowrap"
          >
            Preview {DEMO_COUPLE_NAMES}&apos;s Workspace
          </a>
        </div>
      </div>

      <div
        id="workspace-preview"
        className="scroll-mt-24 max-w-5xl mx-auto mt-10 sm:mt-12 rounded-2xl border border-[#E7E2DA] bg-white shadow-[0_24px_60px_-24px_rgba(24,24,27,0.08)] overflow-hidden"
      >
        <div className="p-4 sm:px-7 sm:py-5 border-b border-[#E7E2DA] bg-[#FAF8F5]/75 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
            <div
              aria-hidden="true"
              className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl border border-[#DFD3BF] bg-gradient-to-b from-[#FAF6EE] to-[#F1EADE] p-1 shrink-0 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]"
            >
              <div className="w-full h-full rounded-[9px] border border-[#B8863B]/45 flex items-center justify-center font-serif text-[15px] font-medium tracking-tight text-[#7C2D36]">
                {DEMO_WEDDING.groomName.charAt(0)}
                <span className="italic text-[#B8863B] mx-0.5">&amp;</span>
                {DEMO_WEDDING.brideName.charAt(0)}
              </div>
            </div>
            <div className="text-left min-w-0">
              <div className="font-serif text-[22px] sm:text-[26px] leading-none font-medium text-[#18181B]">
                {DEMO_COUPLE_NAMES}
              </div>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#57534E] tabular-nums">
                <span className="inline-flex items-center gap-1 whitespace-nowrap">
                  <Calendar className="w-3.5 h-3.5 text-[#B8863B] shrink-0" strokeWidth={1.5} />
                  {DEMO_WEDDING_DATE}
                </span>
                <span className="inline-flex items-center gap-1 whitespace-nowrap">
                  <MapPin className="w-3.5 h-3.5 text-[#B8863B] shrink-0" strokeWidth={1.5} />
                  {DEMO_WEDDING_LOCATION}
                </span>
              </div>
            </div>
          </div>

          <div
            role="tablist"
            aria-label="Workspace preview tabs"
            className="inline-flex items-center rounded-lg bg-[#F3EFE8] p-1 border border-[#E7E2DA] max-w-full overflow-x-auto self-start lg:self-auto"
          >
            {WORKSPACE_TABS.map((tab) => {
              const isSelected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-3 sm:px-3.5 py-1.5 rounded-md text-xs font-medium transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                    isSelected
                      ? "bg-white text-[#18181B] border border-[#E7E2DA]"
                      : "text-[#57534E] hover:text-[#18181B] border border-transparent"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div
            suppressHydrationWarning
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-[#B8863B]/45 bg-[#FAF8F5] text-xs font-semibold text-[#7C2D36] tabular-nums whitespace-nowrap self-start lg:self-auto shrink-0"
          >
            <Clock className="w-3.5 h-3.5 text-[#B8863B]" strokeWidth={1.5} />
            {countdown.label}
          </div>
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={reduceMotion ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduceMotion ? undefined : { opacity: 0, y: -4 }}
            transition={{ duration: 0.18, ease: "easeOut" }}
          >
            {activeTab === "overview" && (
              <div>
                <div className="grid grid-cols-2 md:grid-cols-4 divide-y md:divide-y-0 md:divide-x divide-[#E7E2DA] border-b border-[#E7E2DA]">
                  <div className="p-4 sm:px-7 sm:py-5">
                    <div className="text-xs font-medium text-[#57534E]">Events Scheduled</div>
                    <div className="mt-1.5 text-xl sm:text-2xl font-semibold text-[#18181B] tabular-nums">
                      {DEMO_WEDDING_EVENTS.length}
                    </div>
                  </div>
                  <div className="p-4 sm:px-7 sm:py-5 border-l md:border-l-0 border-[#E7E2DA]">
                    <div className="text-xs font-medium text-[#57534E]">Family Tasks</div>
                    <div className="mt-1.5 text-xl sm:text-2xl font-semibold text-[#18181B] tabular-nums">
                      {DEMO_TASK_STATS.completed}{" "}
                      <span className="text-xs sm:text-sm font-normal text-[#57534E]">
                        / {DEMO_TASK_STATS.total} done
                      </span>
                    </div>
                  </div>
                  <div className="p-4 sm:px-7 sm:py-5">
                    <div className="text-xs font-medium text-[#57534E]">Guest RSVPs</div>
                    <div className="mt-1.5 text-xl sm:text-2xl font-semibold text-[#18181B] tabular-nums">
                      {DEMO_GUEST_STATS.responded}{" "}
                      <span className="text-xs sm:text-sm font-normal text-[#57534E]">
                        / {DEMO_GUEST_STATS.totalInvitations} invited
                      </span>
                    </div>
                  </div>
                  <div className="p-4 sm:px-7 sm:py-5 border-l md:border-l-0 border-[#E7E2DA]">
                    <div className="text-xs font-medium text-[#57534E]">Expenses Logged</div>
                    <div className="mt-1.5 text-xl sm:text-2xl font-semibold text-[#18181B] tabular-nums">
                      {formatInrFromPaise(DEMO_TOTAL_EXPENSES_PAISE)}
                    </div>
                  </div>
                </div>

                <div className="p-4 sm:p-7 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8">
                  <div className="lg:col-span-6">
                    <div className="flex items-center justify-between gap-2 mb-4">
                      <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-[#57534E]">
                        Upcoming Rituals
                      </h3>
                      <span className="text-xs text-[#7C2D36] font-medium">{DEMO_WEDDING_TIME_ZONE}</span>
                    </div>
                    <div className="space-y-2.5">
                      {upcomingRituals.map((event) => (
                        <div
                          key={event.name}
                          className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 rounded-xl border border-[#E7E2DA] bg-[#FAF8F5]/60 px-3.5 sm:px-4 py-3"
                        >
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-[#18181B]">{event.name}</div>
                            <div className="text-xs text-[#57534E] mt-0.5 truncate">{event.venue}</div>
                          </div>
                          <div className="sm:text-right shrink-0">
                            <div className="text-xs font-medium text-[#18181B] tabular-nums">
                              {event.date}, {event.time}
                            </div>
                            <div className="text-[11px] text-[#B8863B] mt-0.5">{event.theme}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="lg:col-span-6">
                    <div className="flex items-center justify-between gap-2 mb-4">
                      <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-[#57534E]">
                        Assigned Family Tasks
                      </h3>
                      <span className="text-xs text-[#57534E]">
                        Shared across {DEMO_FAMILY_MEMBER_COUNT} members
                      </span>
                    </div>
                    <div className="space-y-2.5">
                      {DEMO_FEATURED_TASKS.map((task) => (
                        <div
                          key={task.title}
                          className="flex items-center justify-between gap-3 rounded-xl border border-[#E7E2DA] bg-white px-3.5 sm:px-4 py-3"
                        >
                          <div className="flex items-start gap-3 min-w-0">
                            <CheckCircle2
                              className={`w-4 h-4 mt-0.5 shrink-0 ${
                                task.done ? "text-[#7C2D36]" : "text-[#E7E2DA]"
                              }`}
                              strokeWidth={1.75}
                            />
                            <div className="min-w-0">
                              <div
                                className={`text-sm font-medium ${
                                  task.done ? "line-through text-[#57534E]" : "text-[#18181B]"
                                }`}
                              >
                                {task.title}
                              </div>
                              <div className="text-xs text-[#57534E] mt-0.5">{task.owner}</div>
                            </div>
                          </div>
                          <span
                            className={`text-[11px] font-medium px-2.5 py-0.5 rounded-full border shrink-0 ${
                              task.priority === "High"
                                ? "border-[#7C2D36]/30 bg-[#7C2D36]/8 text-[#7C2D36]"
                                : task.priority === "Done"
                                ? "border-[#E7E2DA] bg-[#F3EFE8] text-[#57534E]"
                                : "border-[#B8863B]/40 bg-[#FAF8F5] text-[#8F6524]"
                            }`}
                          >
                            {task.priority}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeTab === "events" && (
              <div className="p-4 sm:p-7">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 mb-4">
                  <div className="text-sm font-medium text-[#18181B]">
                    {DEMO_WEDDING_EVENTS.length} Multi-Day Ceremonies in Chronological Order
                  </div>
                  <div className="text-xs text-[#57534E]">Dates rendered in {DEMO_WEDDING_TIME_ZONE}</div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {DEMO_WEDDING_EVENTS.map((item) => (
                    <div
                      key={item.name}
                      className="rounded-xl border border-[#E7E2DA] bg-[#FAF8F5]/60 p-4 flex flex-col justify-between"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-serif text-xl font-medium text-[#18181B]">{item.name}</span>
                          <span className="text-[11px] font-medium text-[#7C2D36] bg-white border border-[#E7E2DA] px-2 py-0.5 rounded-full shrink-0">
                            {item.theme}
                          </span>
                        </div>
                        <div className="mt-2 text-xs text-[#57534E]">{item.venue}</div>
                      </div>
                      <div className="mt-4 pt-3 border-t border-[#E7E2DA] flex items-center justify-between text-xs font-medium text-[#18181B] tabular-nums">
                        <span>{item.fullDate}</span>
                        <span className="text-[#57534E]">{item.time}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {activeTab === "guests" && (
              <div className="p-4 sm:p-7">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 mb-4 border-b border-[#E7E2DA]">
                  <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs tabular-nums">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[#18181B]">
                      <Users className="w-4 h-4 text-[#7C2D36]" strokeWidth={1.5} />
                      {DEMO_GUEST_STATS.totalInvitations} Household Invitations
                    </span>
                    <span className="text-[#57534E]">{DEMO_GUEST_STATS.responded} Responded</span>
                    <span className="text-[#7C2D36] font-medium">
                      {DEMO_GUEST_STATS.attendingPeople} Attending Guests
                    </span>
                  </div>
                  <span className="text-xs text-[#57534E]">Event-level invite caps active</span>
                </div>
                <div className="space-y-3">
                  {DEMO_FEATURED_GUESTS.map((guest) => (
                    <div
                      key={guest.name}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-[#E7E2DA] bg-[#FAF8F5]/50 p-4 sm:px-5 sm:py-3.5"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                          <span className="text-sm font-semibold text-[#18181B]">{guest.name}</span>
                          <span className="text-xs text-[#57534E] tabular-nums">
                            Max {guest.maxGuests} allowed
                          </span>
                        </div>
                        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                          {guest.invitedTo.map((ev) => (
                            <span
                              key={ev}
                              className="text-[11px] px-2 py-0.5 rounded border border-[#E7E2DA] bg-white text-[#57534E]"
                            >
                              {ev}
                            </span>
                          ))}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 shrink-0">
                        <span
                          className={`text-xs font-medium px-3 py-1 rounded-full border tabular-nums whitespace-nowrap ${
                            guest.statusTone === "confirmed"
                              ? "border-[#7C2D36]/25 bg-[#7C2D36]/10 text-[#7C2D36]"
                              : "border-[#B8863B]/40 bg-[#FAF8F5] text-[#8F6524]"
                          }`}
                        >
                          {guest.status}
                        </span>
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#18181B] border border-[#E7E2DA] bg-white px-3 py-1.5 rounded-lg whitespace-nowrap">
                          <MessageCircle className="w-3.5 h-3.5 text-[#7C2D36]" strokeWidth={1.5} />
                          Share on WhatsApp
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {activeTab === "expenses" && (
              <div className="p-4 sm:p-7">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 mb-5 border-b border-[#E7E2DA]">
                  <div>
                    <div className="text-xs font-medium text-[#57534E]">
                      Total Committed &amp; Spent (INR)
                    </div>
                    <div className="mt-1 text-2xl sm:text-3xl font-semibold text-[#18181B] tabular-nums">
                      {formatInrFromPaise(DEMO_TOTAL_EXPENSES_PAISE)}
                    </div>
                  </div>
                  <div className="text-xs text-[#57534E]">
                    Shared ledger visible to all Wedding Members
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                  {DEMO_EXPENSE_CATEGORIES.map((item) => (
                    <div
                      key={item.category}
                      className="rounded-xl border border-[#E7E2DA] bg-[#FAF8F5]/60 p-4"
                    >
                      <div className="text-xs font-medium text-[#57534E]">{item.category}</div>
                      <div className="mt-2 text-xl font-semibold text-[#18181B] tabular-nums">
                        {formatInrFromPaise(item.amountPaise)}
                      </div>
                      <div className="mt-1 text-[11px] text-[#57534E] tabular-nums">
                        {item.entries} logged {item.entries === 1 ? "expense" : "expenses"}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </section>
  );
}
