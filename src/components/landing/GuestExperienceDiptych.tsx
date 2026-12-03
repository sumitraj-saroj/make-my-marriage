"use client";

import React, { useState } from "react";
import { Check, Minus, Plus, QrCode, Upload } from "lucide-react";
import {
  DEMO_COUPLE_NAMES,
  DEMO_FEATURED_GUESTS,
  DEMO_WEDDING_DATE,
  DEMO_WEDDING_EVENTS,
  type DemoWeddingEvent,
} from "@/data/demoWedding";

const FEATURED_GUEST = DEMO_FEATURED_GUESTS[0];
const INVITED_EVENTS = FEATURED_GUEST.invitedTo
  .map((name) => DEMO_WEDDING_EVENTS.find((ev) => ev.name === name))
  .filter((ev): ev is DemoWeddingEvent => Boolean(ev));

const EVENT_ALBUM_COUNTS = [
  { label: "Haldi", count: 142 },
  { label: "Sangeet", count: 218 },
  { label: "Other Memories", count: 52 },
];

const GALLERY_ALBUMS = [
  {
    label: "All",
    count: String(EVENT_ALBUM_COUNTS.reduce((sum, album) => sum + album.count, 0)),
  },
  ...EVENT_ALBUM_COUNTS.map((album) => ({ label: album.label, count: String(album.count) })),
];

const GALLERY_PLATES = [
  { title: "Haldi Morning", album: "Haldi", meta: "10:14 AM", bg: "bg-[#F0E6D2]", accent: "border-[#B8863B]/40", ink: "text-[#5C4115]" },
  { title: "Sangeet Stage", album: "Sangeet", meta: "8:42 PM", bg: "bg-[#E9DDD9]", accent: "border-[#7C2D36]/30", ink: "text-[#4A1920]" },
  { title: "Mandap Varmala", album: "Other Memories", meta: "9:15 PM", bg: "bg-[#E4E7E2]", accent: "border-[#57534E]/25", ink: "text-[#18181B]" },
  { title: "Family Portrait", album: "Other Memories", meta: "10:05 PM", bg: "bg-[#ECE4D8]", accent: "border-[#B8863B]/35", ink: "text-[#3F3322]" },
];

export function GuestExperienceDiptych() {
  const [attending, setAttending] = useState<boolean>(true);
  const [guestCount, setGuestCount] = useState<number>(FEATURED_GUEST.attendingCount);
  const [selectedAlbum, setSelectedAlbum] = useState<string>("All");
  const maxGuests = FEATURED_GUEST.maxGuests;

  return (
    <section id="guest-experience" className="scroll-mt-20 py-16 px-4 sm:py-24 sm:px-8 border-t border-[#E7E2DA]">
      <div className="max-w-6xl mx-auto">
        <div className="max-w-2xl">
          <div className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#7C2D36]">
            Zero guest logins
          </div>
          <h2 className="mt-3 font-serif text-3xl sm:text-4xl md:text-[44px] leading-[1.1] tracking-[-0.015em] font-medium text-[#18181B]">
            Effortless for every guest on their phone.
          </h2>
          <p className="mt-3 text-sm sm:text-base leading-[1.6] text-[#57534E]">
            Guests never create accounts or install apps. One private link handles their RSVP, and one scannable QR code opens the gallery.
          </p>
        </div>

        <div className="mt-10 sm:mt-12 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8">
          <div className="lg:col-span-6 rounded-2xl border border-[#E7E2DA] bg-[#F3EFE8] p-5 sm:p-8 flex flex-col justify-between">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-serif text-2xl sm:text-[28px] font-medium text-[#18181B]">
                  Private Invite &amp; RSVP
                </h3>
                <span className="text-xs font-medium text-[#57534E] bg-white border border-[#E7E2DA] px-3 py-1 rounded-full shrink-0">
                  /invite/X7K29P
                </span>
              </div>
              <p className="mt-1.5 text-sm text-[#57534E]">
                Shows only the ceremonies that guest is invited to, capped at their allowed party size.
              </p>
            </div>

            <div className="mt-6 sm:mt-7 rounded-2xl border border-[#E7E2DA] bg-white p-4 sm:p-6">
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#E7E2DA] pb-4">
                <div>
                  <div className="text-[11px] uppercase tracking-[0.12em] text-[#B8863B] font-semibold">
                    Personal Invitation
                  </div>
                  <div className="mt-1 font-serif text-2xl font-medium text-[#18181B]">
                    {DEMO_COUPLE_NAMES}
                  </div>
                </div>
                <div className="text-left sm:text-right text-xs text-[#57534E]">
                  For <span className="font-semibold text-[#18181B]">{FEATURED_GUEST.name}</span>
                </div>
              </div>

              <div className="mt-4 space-y-2">
                {INVITED_EVENTS.map((ev) => (
                  <div
                    key={ev.name}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#FAF8F5] border border-[#E7E2DA] px-3.5 py-2.5 text-xs"
                  >
                    <span className="font-semibold text-[#18181B]">{ev.name}</span>
                    <span className="text-[#57534E] tabular-nums">
                      {ev.fullDate} · {ev.time}
                    </span>
                  </div>
                ))}
              </div>

              <div className="mt-5 pt-4 border-t border-[#E7E2DA] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="inline-flex rounded-lg bg-[#F3EFE8] p-1 border border-[#E7E2DA]">
                  <button
                    type="button"
                    onClick={() => setAttending(true)}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      attending
                        ? "bg-[#7C2D36] text-[#FAF8F5]"
                        : "text-[#57534E] hover:text-[#18181B]"
                    }`}
                  >
                    Attending
                  </button>
                  <button
                    type="button"
                    onClick={() => setAttending(false)}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      !attending
                        ? "bg-[#18181B] text-[#FAF8F5]"
                        : "text-[#57534E] hover:text-[#18181B]"
                    }`}
                  >
                    Unable
                  </button>
                </div>

                {attending ? (
                  <div className="flex items-center gap-2.5">
                    <span className="text-xs text-[#57534E] tabular-nums">
                      Guests (max {maxGuests})
                    </span>
                    <div className="inline-flex items-center rounded-lg border border-[#E7E2DA] bg-[#FAF8F5]">
                      <button
                        type="button"
                        aria-label="Decrease attending guest count"
                        disabled={guestCount <= 1}
                        onClick={() => setGuestCount((c) => Math.max(1, c - 1))}
                        className="p-1.5 text-[#18181B] hover:bg-white rounded-l-lg cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="px-3 text-xs font-semibold text-[#18181B] tabular-nums">
                        {guestCount}
                      </span>
                      <button
                        type="button"
                        aria-label="Increase attending guest count"
                        disabled={guestCount >= maxGuests}
                        onClick={() => setGuestCount((c) => Math.min(maxGuests, c + 1))}
                        className="p-1.5 text-[#18181B] hover:bg-white rounded-r-lg cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <span className="text-xs font-medium text-[#57534E] inline-flex items-center gap-1">
                    <Check className="w-3.5 h-3.5 text-[#7C2D36]" />
                    Response noted (0 attending)
                  </span>
                )}
              </div>
            </div>
            <p className="mt-3 text-xs text-[#57534E] text-center">
              Guests only see the events they&apos;re invited to ({INVITED_EVENTS.length} of {DEMO_WEDDING_EVENTS.length} ceremonies shown here).
            </p>
          </div>

          <div className="lg:col-span-6 rounded-2xl border border-[#E7E2DA] bg-[#F3EFE8] p-5 sm:p-8 flex flex-col justify-between">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-serif text-2xl sm:text-[28px] font-medium text-[#18181B]">
                  QR Gallery &amp; Uploads
                </h3>
                <span className="text-xs font-medium text-[#57534E] bg-white border border-[#E7E2DA] px-3 py-1 rounded-full shrink-0">
                  /g/stable-qr-link
                </span>
              </div>
              <p className="mt-1.5 text-sm text-[#57534E]">
                Print a table QR card once. Guests scan to browse ceremony albums and contribute photos after the wedding.
              </p>
            </div>

            <div className="mt-6 sm:mt-7 rounded-2xl border border-[#E7E2DA] bg-white p-4 sm:p-6 space-y-5">
              <div className="rounded-xl border border-[#B8863B]/45 bg-[#FAF8F5] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
                  <div className="h-12 w-12 sm:h-14 sm:w-14 rounded-lg bg-white border border-[#E7E2DA] flex items-center justify-center shrink-0">
                    <QrCode className="w-8 h-8 sm:w-9 sm:h-9 text-[#18181B]" strokeWidth={1.25} />
                  </div>
                  <div className="min-w-0">
                    <div className="font-serif text-lg font-medium text-[#18181B]">
                      Share the Memories
                    </div>
                    <div className="text-xs text-[#57534E]">
                      {DEMO_COUPLE_NAMES} · {DEMO_WEDDING_DATE}
                    </div>
                  </div>
                </div>
                <span className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#7C2D36] text-[#FAF8F5] px-3.5 py-2 text-xs font-medium whitespace-nowrap shrink-0 self-start sm:self-auto">
                  <Upload className="w-3.5 h-3.5" strokeWidth={1.5} />
                  Upload Photos
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {GALLERY_ALBUMS.map((album) => {
                  const active = selectedAlbum === album.label;
                  return (
                    <button
                      key={album.label}
                      type="button"
                      onClick={() => setSelectedAlbum(album.label)}
                      className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors cursor-pointer tabular-nums whitespace-nowrap ${
                        active
                          ? "bg-[#18181B] text-[#FAF8F5] border-[#18181B]"
                          : "bg-[#FAF8F5] text-[#57534E] border-[#E7E2DA] hover:text-[#18181B]"
                      }`}
                    >
                      {album.label} ({album.count})
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {GALLERY_PLATES.map((plate) => {
                  const dimmed = selectedAlbum !== "All" && plate.album !== selectedAlbum;
                  return (
                    <div
                      key={plate.title}
                      className={`aspect-[4/5] rounded-lg border ${plate.accent} ${plate.bg} p-2.5 flex flex-col justify-between transition-opacity ${
                        dimmed ? "opacity-35" : "opacity-100"
                      }`}
                    >
                      <div className="h-1.5 w-6 rounded-full bg-white/60" />
                      <div>
                        <div className={`font-serif text-xs font-semibold leading-tight ${plate.ink}`}>
                          {plate.title}
                        </div>
                        <div className="text-[10px] text-[#57534E] tabular-nums mt-0.5">{plate.meta}</div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
