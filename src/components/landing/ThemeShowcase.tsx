"use client";

import React, { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Globe, MapPin, Play } from "lucide-react";
import { JharokhaHeaderArch } from "./ArchMotif";
import {
  DEMO_COUPLE_NAMES,
  DEMO_WEDDING,
  DEMO_WEDDING_DATE,
  DEMO_WEDDING_EVENTS,
  DEMO_WEDDING_LOCATION,
  type DemoWeddingEvent,
} from "@/data/demoWedding";

type ThemeId = "classic_indian" | "minimal_elegant" | "modern_celebration";

interface WebsiteTheme {
  id: ThemeId;
  label: string;
  tagline: string;
  canvasBg: string;
  cardBg: string;
  borderColor: string;
  headingColor: string;
  subtextColor: string;
  accentColor: string;
  pillBg: string;
  pillText: string;
  archColor: string;
}

const THEMES: WebsiteTheme[] = [
  {
    id: "classic_indian",
    label: "Classic Indian",
    tagline: "Warm ivory stationery, burgundy accents, and ceremonial poise.",
    canvasBg: "#FAF6EE",
    cardBg: "#FFFFFF",
    borderColor: "#DFD3BF",
    headingColor: "#4A1920",
    subtextColor: "#63534A",
    accentColor: "#B8863B",
    pillBg: "#7C2D36",
    pillText: "#FAF8F5",
    archColor: "#B8863B",
  },
  {
    id: "minimal_elegant",
    label: "Minimal Elegant",
    tagline: "Crisp monochrome typography, wide margins, and quiet restraint.",
    canvasBg: "#FFFFFF",
    cardBg: "#FAFAFA",
    borderColor: "#E4E4E7",
    headingColor: "#18181B",
    subtextColor: "#52525B",
    accentColor: "#18181B",
    pillBg: "#18181B",
    pillText: "#FFFFFF",
    archColor: "#A1A1AA",
  },
  {
    id: "modern_celebration",
    label: "Modern Celebration",
    tagline: "Contemporary festive contrast with deep emerald and warm sandstone.",
    canvasBg: "#F4F6F3",
    cardBg: "#FFFFFF",
    borderColor: "#D3DDD4",
    headingColor: "#143D2B",
    subtextColor: "#47554B",
    accentColor: "#C58936",
    pillBg: "#14532D",
    pillText: "#F8FAF7",
    archColor: "#C58936",
  },
];

const HIGHLIGHTED_EVENT_NAMES = ["Haldi", "Sangeet", "Wedding"] as const;
const NUMBER_WORDS = ["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];

function formatDaySpanLabel(dayCount: number): string {
  const word = NUMBER_WORDS[dayCount] ?? String(dayCount);
  return `${word} ${dayCount === 1 ? "day" : "days"}`;
}

export function ThemeShowcase() {
  const [selectedTheme, setSelectedTheme] = useState<ThemeId>("classic_indian");
  const reduceMotion = useReducedMotion();
  const theme = THEMES.find((t) => t.id === selectedTheme) ?? THEMES[0];

  const distinctEventDays = new Set(DEMO_WEDDING_EVENTS.map((ev) => ev.date)).size;
  const daySpanLabel = formatDaySpanLabel(distinctEventDays);
  const highlightedEvents = HIGHLIGHTED_EVENT_NAMES.map((name) =>
    DEMO_WEDDING_EVENTS.find((ev) => ev.name === name)
  ).filter((ev): ev is DemoWeddingEvent => Boolean(ev));

  return (
    <section id="themes" className="scroll-mt-20 py-16 px-4 sm:py-24 sm:px-8 border-t border-[#E7E2DA]">
      <div className="max-w-6xl mx-auto">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-xl">
            <h2 className="font-serif text-3xl sm:text-4xl md:text-[44px] leading-[1.1] tracking-[-0.015em] font-medium text-[#18181B]">
              Three refined themes. Zero design stress.
            </h2>
            <p className="mt-3 text-sm sm:text-base leading-[1.6] text-[#57534E]">
              Switch presentation anytime without re-entering your schedule, venue maps, or livestream link.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Wedding website themes"
            className="inline-flex items-center rounded-xl bg-[#F3EFE8] p-1.5 border border-[#E7E2DA] max-w-full overflow-x-auto self-start lg:self-auto"
          >
            {THEMES.map((item) => {
              const active = item.id === selectedTheme;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelectedTheme(item.id)}
                  className={`px-3 sm:px-4 py-2 rounded-lg text-xs font-medium transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                    active
                      ? "bg-white text-[#18181B] border border-[#E7E2DA]"
                      : "text-[#57534E] hover:text-[#18181B] border border-transparent"
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-8 sm:mt-10 rounded-2xl border border-[#E7E2DA] bg-white overflow-hidden">
          <div className="px-4 sm:px-6 py-3.5 border-b border-[#E7E2DA] bg-[#FAF8F5] flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs text-[#57534E]">
            <div className="inline-flex items-center gap-2 font-medium text-[#18181B] min-w-0 truncate">
              <Globe className="w-3.5 h-3.5 text-[#7C2D36] shrink-0" strokeWidth={1.5} />
              <span className="truncate">makemymarriage.com/w/{DEMO_WEDDING.websiteSlug}</span>
            </div>
            <div className="shrink-0">{theme.tagline}</div>
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={theme.id}
              initial={reduceMotion ? false : { opacity: 0.7 }}
              animate={{ opacity: 1 }}
              exit={reduceMotion ? undefined : { opacity: 0.7 }}
              transition={{ duration: 0.2 }}
              className="p-5 sm:p-10 transition-colors"
              style={{ backgroundColor: theme.canvasBg }}
            >
              <div className="max-w-3xl mx-auto text-center">
                <div className="flex justify-center">
                  <JharokhaHeaderArch strokeColor={theme.archColor} className="w-24 h-10 sm:w-28 sm:h-11" />
                </div>

                <h3
                  className="mt-3 font-serif text-3xl sm:text-4xl md:text-[46px] leading-[1.08] font-medium tracking-tight"
                  style={{ color: theme.headingColor }}
                >
                  {DEMO_COUPLE_NAMES}
                </h3>
                <p className="mt-2 text-xs sm:text-sm tabular-nums" style={{ color: theme.subtextColor }}>
                  {DEMO_WEDDING_DATE} · {DEMO_WEDDING_LOCATION}
                </p>
                <p
                  className="mt-4 text-xs sm:text-sm leading-relaxed max-w-lg mx-auto"
                  style={{ color: theme.subtextColor }}
                >
                  With the blessings of our families, we warmly invite you to celebrate {daySpanLabel} of music, rituals, and togetherness in {DEMO_WEDDING.city}.
                </p>

                <div className="mt-6 sm:mt-8 grid grid-cols-1 md:grid-cols-3 gap-4 text-left">
                  {highlightedEvents.map((ev) => (
                    <div
                      key={ev.name}
                      className="rounded-xl p-4 border transition-colors"
                      style={{
                        backgroundColor: theme.cardBg,
                        borderColor: theme.borderColor,
                      }}
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <div
                          className="font-serif text-xl font-medium"
                          style={{ color: theme.headingColor }}
                        >
                          {ev.name}
                        </div>
                        <span className="text-[11px] shrink-0" style={{ color: theme.accentColor }}>
                          {ev.theme}
                        </span>
                      </div>
                      <div
                        className="mt-1 text-xs font-medium tabular-nums"
                        style={{ color: theme.subtextColor }}
                      >
                        {ev.date} · {ev.time}
                      </div>
                      <div
                        className="mt-3 pt-2.5 border-t flex items-center text-[11px]"
                        style={{ borderColor: theme.borderColor, color: theme.subtextColor }}
                      >
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3 h-3 shrink-0" strokeWidth={1.5} />
                          <span>{ev.venue}</span>
                        </span>
                      </div>
                    </div>
                  ))}
                </div>

                <div
                  className="mt-5 rounded-xl px-4 sm:px-5 py-3.5 border flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-left text-xs"
                  style={{
                    backgroundColor: theme.cardBg,
                    borderColor: theme.borderColor,
                  }}
                >
                  <span style={{ color: theme.subtextColor }}>
                    Joining from afar? Watch the Wedding ceremony live on YouTube.
                  </span>
                  <span
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-lg font-medium whitespace-nowrap shrink-0 self-start sm:self-auto"
                    style={{ backgroundColor: theme.pillBg, color: theme.pillText }}
                  >
                    <Play className="w-3 h-3 fill-current" />
                    Watch Livestream
                  </span>
                </div>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}
