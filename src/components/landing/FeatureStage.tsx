"use client";

import React, { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  CalendarDays,
  Check,
  FileSpreadsheet,
  Lock,
  Mail,
  MapPin,
  MessageCircle,
  Play,
  QrCode,
  Search,
  Star,
  UserPlus,
} from "lucide-react";
import { formatInrFromPaise } from "@/lib/format/inr";
import {
  DEMO_COUPLE_NAMES,
  DEMO_FAMILY_MEMBER_COUNT,
  DEMO_FEATURED_GUESTS,
  DEMO_TOTAL_EXPENSES_PAISE,
  DEMO_WEDDING_EVENTS,
  DEMO_WEDDING_LOCATION,
} from "@/data/demoWedding";

type PillarId = "rituals" | "guests" | "vendors" | "experience";

interface Pillar {
  id: PillarId;
  title: string;
  summary: string;
}

const PILLARS: Pillar[] = [
  {
    id: "rituals",
    title: "Rituals & Family Tasks",
    summary: "Schedule every ceremony from Roka to Reception with clear family ownership.",
  },
  {
    id: "guests",
    title: "Guests & Event-Level RSVPs",
    summary: "Invite households to specific events and share links via email or WhatsApp.",
  },
  {
    id: "vendors",
    title: "INR Expenses & Local Vendors",
    summary: "Track committed spend in rupees and discover trusted local Kalyan vendors.",
  },
  {
    id: "experience",
    title: "Website, Livestream & QR Gallery",
    summary: "Publish a themed wedding site, embed YouTube Live, and collect private photos.",
  },
];

const CEREMONY_CHIPS = [
  "Roka",
  "Engagement",
  "Mehendi",
  "Haldi",
  "Sangeet",
  "Cocktail",
  "Wedding",
  "Reception",
];

const DISCOVERED_VENDORS = [
  {
    name: "Sahyadri Grand Decorators",
    category: "Decorator",
    rating: "4.8",
    area: "Khadakpada, Kalyan West",
    phone: "+91 98204 11290",
    saved: true,
  },
  {
    name: "Kala Niketan Studio",
    category: "Photographer",
    rating: "4.9",
    area: "Agra Road, Kalyan",
    phone: "+91 98192 44018",
    saved: false,
  },
];

export function FeatureStage() {
  const [activePillar, setActivePillar] = useState<PillarId>("rituals");
  const reduceMotion = useReducedMotion();
  const sangeetEvent = DEMO_WEDDING_EVENTS.find((ev) => ev.name === "Sangeet");
  const featuredGuest = DEMO_FEATURED_GUESTS[0];
  const guestCeremonyToggleList = ["Mehendi", "Haldi", "Cocktail", "Wedding", "Reception"].map(
    (name) => ({
      name,
      on: featuredGuest.invitedTo.includes(name),
    })
  );

  return (
    <section id="features" className="scroll-mt-20 py-16 px-4 sm:py-24 sm:px-8 border-t border-[#E7E2DA]">
      <div className="max-w-6xl mx-auto">
        <div className="max-w-2xl">
          <h2 className="font-serif text-3xl sm:text-4xl md:text-[44px] leading-[1.1] tracking-[-0.015em] font-medium text-[#18181B]">
            Everything your family needs, cleanly connected.
          </h2>
        </div>

        <div className="mt-8 sm:mt-12 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-start">
          <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2" role="tablist" aria-label="Product capabilities">
            {PILLARS.map((pillar) => {
              const isSelected = activePillar === pillar.id;
              return (
                <button
                  key={pillar.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setActivePillar(pillar.id)}
                  className={`w-full text-left rounded-xl px-4 py-3.5 sm:px-5 sm:py-4 border transition-all cursor-pointer ${
                    isSelected
                      ? "bg-white border-[#7C2D36]/45 shadow-[0_8px_24px_-12px_rgba(124,45,54,0.16)]"
                      : "bg-transparent border-transparent hover:bg-[#F3EFE8]/70 hover:border-[#E7E2DA]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`font-serif text-xl sm:text-[22px] font-medium ${
                        isSelected ? "text-[#7C2D36]" : "text-[#18181B]"
                      }`}
                    >
                      {pillar.title}
                    </span>
                    <span
                      className={`h-2 w-2 rounded-full transition-colors shrink-0 ${
                        isSelected ? "bg-[#B8863B]" : "bg-[#E7E2DA]"
                      }`}
                      aria-hidden="true"
                    />
                  </div>
                  <p className="mt-1.5 text-xs sm:text-sm leading-[1.5] text-[#57534E]">{pillar.summary}</p>
                </button>
              );
            })}
          </div>

          <div className="lg:col-span-7 rounded-2xl border border-[#E7E2DA] bg-white p-5 sm:p-7 min-h-[340px] sm:min-h-[390px] flex flex-col justify-between">
            <AnimatePresence mode="wait">
              <motion.div
                key={activePillar}
                initial={reduceMotion ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduceMotion ? undefined : { opacity: 0, y: -6 }}
                transition={{ duration: 0.2, ease: "easeOut" }}
                className="flex-1 flex flex-col justify-between"
              >
                {activePillar === "rituals" && (
                  <div className="space-y-5 sm:space-y-6">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E7E2DA] pb-4">
                      <div>
                        <div className="text-xs font-semibold uppercase tracking-[0.1em] text-[#57534E]">
                          Ceremony &amp; Task Planner
                        </div>
                        <div className="mt-1 font-serif text-xl sm:text-2xl font-medium text-[#18181B]">
                          Multi-event schedule with Admin &amp; Manager roles
                        </div>
                      </div>
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#7C2D36] bg-[#FAF8F5] border border-[#E7E2DA] px-3 py-1.5 rounded-lg whitespace-nowrap shrink-0 self-start sm:self-auto">
                        <UserPlus className="w-3.5 h-3.5" strokeWidth={1.5} />
                        {DEMO_FAMILY_MEMBER_COUNT} Family Members
                      </span>
                    </div>

                    <div>
                      <div className="text-xs font-medium text-[#57534E] mb-2.5">
                        Preset Indian wedding events plus custom ceremonies
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {CEREMONY_CHIPS.map((chip, idx) => (
                          <span
                            key={chip}
                            className={`text-xs font-medium px-3 py-1.5 rounded-lg border ${
                              idx >= 4 && idx <= 6
                                ? "border-[#7C2D36]/35 bg-[#7C2D36]/8 text-[#7C2D36]"
                                : "border-[#E7E2DA] bg-[#FAF8F5] text-[#57534E]"
                            }`}
                          >
                            {chip}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="rounded-xl border border-[#E7E2DA] bg-[#FAF8F5]/75 p-4 space-y-3">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                        <div className="flex items-center gap-2.5">
                          <CalendarDays className="w-4 h-4 text-[#B8863B] shrink-0" strokeWidth={1.5} />
                          <span className="text-sm font-semibold text-[#18181B]">
                            {sangeetEvent ? `${sangeetEvent.name} Night, ${sangeetEvent.fullDate}` : ""}
                          </span>
                        </div>
                        <span className="text-xs text-[#57534E]">
                          {sangeetEvent?.venue ?? ""}
                        </span>
                      </div>
                      <div className="border-t border-[#E7E2DA] pt-3 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 text-xs">
                        <div>
                          <span className="font-medium text-[#18181B]">Book choreographer rehearsal</span>
                          <span className="text-[#57534E] block sm:inline sm:ml-2">Assigned to Rahul (Manager)</span>
                        </div>
                        <span className="px-2.5 py-0.5 rounded-full bg-white border border-[#B8863B]/45 text-[#8F6524] font-medium whitespace-nowrap shrink-0">
                          In Progress
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                {activePillar === "guests" && (
                  <div className="space-y-5 sm:space-y-6">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E7E2DA] pb-4">
                      <div>
                        <div className="text-xs font-semibold uppercase tracking-[0.1em] text-[#57534E]">
                          Household Invitations
                        </div>
                        <div className="mt-1 font-serif text-xl sm:text-2xl font-medium text-[#18181B]">
                          Control who sees which ceremony
                        </div>
                      </div>
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#57534E] bg-[#FAF8F5] border border-[#E7E2DA] px-3 py-1.5 rounded-lg tabular-nums whitespace-nowrap shrink-0 self-start sm:self-auto">
                        <FileSpreadsheet className="w-3.5 h-3.5 text-[#B8863B]" strokeWidth={1.5} />
                        140 rows imported via CSV
                      </span>
                    </div>

                    <div className="rounded-xl border border-[#E7E2DA] bg-[#FAF8F5]/70 p-4 sm:p-5 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="text-sm font-semibold text-[#18181B]">
                            {featuredGuest.name} Family
                          </div>
                          <div className="text-xs text-[#57534E] mt-0.5 tabular-nums">
                            Maximum party size: {featuredGuest.maxGuests} guests
                          </div>
                        </div>
                        <span className="text-xs font-medium px-3 py-1 rounded-full bg-[#7C2D36]/10 text-[#7C2D36] border border-[#7C2D36]/25 tabular-nums whitespace-nowrap">
                          Attending with {featuredGuest.attendingCount}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-1">
                        {guestCeremonyToggleList.map((ev) => (
                          <div
                            key={ev.name}
                            className={`rounded-lg px-2.5 py-2 text-center text-xs font-medium border ${
                              ev.on
                                ? "bg-white border-[#7C2D36]/35 text-[#18181B]"
                                : "bg-[#F3EFE8]/60 border-[#E7E2DA] text-[#57534E]/70"
                            }`}
                          >
                            {ev.name}
                          </div>
                        ))}
                      </div>

                      <div className="border-t border-[#E7E2DA] pt-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="text-xs text-[#57534E] tabular-nums">
                          Opened invite link 14 Nov · 1 reminder available
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg border border-[#E7E2DA] bg-white text-[#18181B] whitespace-nowrap">
                            <Mail className="w-3.5 h-3.5 text-[#57534E]" strokeWidth={1.5} />
                            Email Batch
                          </span>
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg border border-[#7C2D36]/30 bg-[#7C2D36] text-[#FAF8F5] whitespace-nowrap">
                            <MessageCircle className="w-3.5 h-3.5" strokeWidth={1.5} />
                            Share on WhatsApp
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {activePillar === "vendors" && (
                  <div className="space-y-5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E7E2DA] pb-4">
                      <div>
                        <div className="text-xs font-semibold uppercase tracking-[0.1em] text-[#57534E]">
                          Vendor Discovery &amp; INR Ledger
                        </div>
                        <div className="mt-1 font-serif text-xl sm:text-2xl font-medium text-[#18181B]">
                          Discover near {DEMO_WEDDING_LOCATION}
                        </div>
                      </div>
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#18181B] bg-[#FAF8F5] border border-[#E7E2DA] px-3 py-1.5 rounded-lg tabular-nums whitespace-nowrap shrink-0 self-start sm:self-auto">
                        Total Spent: {formatInrFromPaise(DEMO_TOTAL_EXPENSES_PAISE)}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 rounded-lg border border-[#E7E2DA] bg-[#FAF8F5] px-3.5 py-2.5 text-xs text-[#57534E]">
                      <Search className="w-3.5 h-3.5 text-[#7C2D36] shrink-0" strokeWidth={1.5} />
                      <span>Decorators &amp; Photographers near {DEMO_WEDDING_LOCATION}</span>
                    </div>

                    <div className="space-y-3">
                      {DISCOVERED_VENDORS.map((vendor) => (
                        <div
                          key={vendor.name}
                          className="rounded-xl border border-[#E7E2DA] bg-[#FAF8F5]/60 px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2.5">
                              <span className="text-sm font-semibold text-[#18181B]">{vendor.name}</span>
                              <span className="inline-flex items-center gap-1 text-xs font-medium text-[#8F6524] tabular-nums">
                                <Star className="w-3 h-3 fill-[#B8863B] text-[#B8863B]" />
                                {vendor.rating}
                              </span>
                            </div>
                            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#57534E]">
                              <span>{vendor.category}</span>
                              <span className="inline-flex items-center gap-1">
                                <MapPin className="w-3 h-3" strokeWidth={1.5} />
                                {vendor.area}
                              </span>
                              <span className="tabular-nums">{vendor.phone}</span>
                            </div>
                          </div>
                          {vendor.saved ? (
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-[#7C2D36] px-3 py-1.5 rounded-lg border border-[#7C2D36]/25 bg-[#7C2D36]/8 whitespace-nowrap shrink-0 self-start sm:self-auto">
                              <Check className="w-3.5 h-3.5" strokeWidth={1.75} />
                              In My Vendors
                            </span>
                          ) : (
                            <span className="text-xs font-medium text-[#18181B] px-3 py-1.5 rounded-lg border border-[#E7E2DA] bg-white whitespace-nowrap shrink-0 self-start sm:self-auto">
                              Add to My Vendors
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {activePillar === "experience" && (
                  <div className="space-y-5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E7E2DA] pb-4">
                      <div>
                        <div className="text-xs font-semibold uppercase tracking-[0.1em] text-[#57534E]">
                          Livestream &amp; Private Gallery
                        </div>
                        <div className="mt-1 font-serif text-xl sm:text-2xl font-medium text-[#18181B]">
                          Include distant relatives without making photos public
                        </div>
                      </div>
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#7C2D36] bg-[#FAF8F5] border border-[#E7E2DA] px-3 py-1.5 rounded-lg whitespace-nowrap shrink-0 self-start sm:self-auto">
                        <Lock className="w-3.5 h-3.5" strokeWidth={1.5} />
                        Not indexed
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="rounded-xl border border-[#E7E2DA] bg-[#FAF8F5]/75 p-4 flex flex-col justify-between">
                        <div>
                          <div className="text-xs font-medium text-[#57534E]">YouTube Livestream</div>
                          <div className="mt-2.5 aspect-video rounded-lg bg-[#4A1920] flex flex-col items-center justify-center text-[#FAF8F5] border border-[#E7E2DA]">
                            <div className="h-9 w-9 rounded-full border border-[#FAF8F5]/40 flex items-center justify-center">
                              <Play className="w-4 h-4 fill-[#FAF8F5]" />
                            </div>
                            <div className="mt-2 text-[11px] tracking-wide text-[#FAF8F5]/85">
                              {DEMO_COUPLE_NAMES} Wedding Live
                            </div>
                          </div>
                        </div>
                        <div className="mt-3 text-[11px] text-[#57534E]">
                          Privacy-enhanced embed on your wedding website
                        </div>
                      </div>

                      <div className="rounded-xl border border-[#E7E2DA] bg-[#FAF8F5]/75 p-4 flex flex-col justify-between">
                        <div>
                          <div className="text-xs font-medium text-[#57534E]">QR Photo Sharing</div>
                          <div className="mt-2.5 rounded-lg bg-white border border-[#E7E2DA] p-4 flex items-center gap-3.5">
                            <div className="h-14 w-14 rounded-lg border border-[#E7E2DA] bg-[#FAF8F5] flex items-center justify-center shrink-0">
                              <QrCode className="w-9 h-9 text-[#18181B]" strokeWidth={1.25} />
                            </div>
                            <div>
                              <div className="font-serif text-base font-medium text-[#18181B]">
                                Share the Memories
                              </div>
                              <div className="text-[11px] text-[#57534E] mt-0.5 leading-snug">
                                Guests scan at tables to view or upload event photos
                              </div>
                            </div>
                          </div>
                        </div>
                        <div className="mt-3 flex items-center justify-between text-[11px] text-[#57534E]">
                          <span>Guest uploads: Enabled</span>
                          <span className="text-[#7C2D36] font-medium">Download Print QR</span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </div>
    </section>
  );
}
