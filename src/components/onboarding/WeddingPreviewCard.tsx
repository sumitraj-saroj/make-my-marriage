"use client";

import React from "react";
import { Calendar, Clock, Globe, Lock, MapPin, Sparkles } from "lucide-react";
import { JharokhaHeaderArch } from "@/components/landing/ArchMotif";
import { getWeddingCountdown } from "@/lib/format/countdown";
import { slugifyWebsiteSlug } from "@/lib/workspace/helpers";
import type { EventType, WebsiteThemeId } from "@/types/wedding";

export interface OnboardingCeremonyItem {
  type: EventType;
  name: string;
  dayOffset: number;
  time: string; // HH:mm
  venueName: string;
  dressCode: string;
  selected: boolean;
}

export interface WeddingOnboardingDraft {
  brideName: string;
  groomName: string;
  title: string;
  weddingDate: string;
  timeZone: string;
  city: string;
  stateName: string;
  welcomeMessage: string;
  themeId: WebsiteThemeId;
  isPublished: boolean;
  ceremonies: OnboardingCeremonyItem[];
}

interface WeddingPreviewCardProps {
  draft: WeddingOnboardingDraft;
}

interface ThemeVisualTokens {
  label: string;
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

const THEME_TOKENS: Record<WebsiteThemeId, ThemeVisualTokens> = {
  classic_indian: {
    label: "Classic Indian",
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
  minimal_elegant: {
    label: "Minimal Elegant",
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
  modern_celebration: {
    label: "Modern Celebration",
    canvasBg: "#F3EFE8",
    cardBg: "#FFFFFF",
    borderColor: "#D8CEC2",
    headingColor: "#4A1920",
    subtextColor: "#57534E",
    accentColor: "#C89B3C",
    pillBg: "#4A1920",
    pillText: "#FAF8F5",
    archColor: "#C89B3C",
  },
};

export function addDaysToIsoDate(isoDate: string, offsetDays: number): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return "";
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + offsetDays));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

function formatUtcDateLabel(isoDate: string, includeYear: boolean, fallback: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return fallback;
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    ...(includeYear ? { year: "numeric" as const } : {}),
    timeZone: "UTC",
  }).format(new Date(`${isoDate}T00:00:00Z`));
}

function formatTime12h(time24: string): string {
  const [hhRaw, mmRaw] = time24.split(":").map(Number);
  if (Number.isNaN(hhRaw) || Number.isNaN(mmRaw)) return "7:00 PM";
  const period = hhRaw >= 12 ? "PM" : "AM";
  const hour = hhRaw % 12 === 0 ? 12 : hhRaw % 12;
  return `${hour}:${String(mmRaw).padStart(2, "0")} ${period}`;
}

export function WeddingPreviewCard({ draft }: WeddingPreviewCardProps) {
  const {
    brideName,
    groomName,
    title,
    weddingDate,
    timeZone,
    city,
    stateName,
    welcomeMessage,
    themeId,
    isPublished,
    ceremonies,
  } = draft;

  const theme = THEME_TOKENS[themeId];
  const displayBride = brideName.trim() || "Princi";
  const displayGroom = groomName.trim() || "Sumit";
  const displayTitle = title.trim() || `${displayGroom} & ${displayBride}`;
  const displayCity = city.trim()
    ? stateName.trim()
      ? `${city.trim()}, ${stateName.trim()}`
      : city.trim()
    : "Kalyan, Maharashtra";

  const brideSlug = slugifyWebsiteSlug(displayBride) || "bride";
  const groomSlug = slugifyWebsiteSlug(displayGroom) || "groom";
  const dateSlug = /^\d{4}-\d{2}-\d{2}$/.test(weddingDate)
    ? weddingDate.replace(/-/g, "")
    : "20270214";
  const previewSlug = `${brideSlug}-${groomSlug}-${dateSlug}`;

  const activeCeremonies = ceremonies.filter((c) => c.selected);
  const countdown = /^\d{4}-\d{2}-\d{2}$/.test(weddingDate)
    ? getWeddingCountdown(weddingDate, timeZone)
    : null;

  const displayWelcome =
    welcomeMessage.trim() ||
    "With the blessings of our families, we warmly invite you to celebrate with us.";

  return (
    <div className="rounded-2xl border border-[#E7E2DA] bg-white shadow-[0_24px_60px_-24px_rgba(24,24,27,0.08)] overflow-hidden">
      <div className="px-4 sm:px-5 py-3 border-b border-[#E7E2DA] bg-[#FAF8F5] flex items-center justify-between gap-3 text-xs">
        <div className="inline-flex items-center gap-2 font-medium text-[#18181B] min-w-0 truncate">
          <Globe className="w-3.5 h-3.5 text-[#7C2D36] shrink-0" strokeWidth={1.6} />
          <span className="truncate">makemymarriage.com/w/{previewSlug}</span>
        </div>
        <span
          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium shrink-0 border ${
            isPublished
              ? "border-[#B8863B]/45 bg-white text-[#7C2D36]"
              : "border-[#E7E2DA] bg-[#F3EFE8] text-[#57534E]"
          }`}
        >
          {isPublished ? (
            <>
              <Sparkles className="w-3 h-3 text-[#B8863B]" strokeWidth={1.6} />
              Live site
            </>
          ) : (
            <>
              <Lock className="w-3 h-3" strokeWidth={1.6} />
              Private draft
            </>
          )}
        </span>
      </div>

      <div
        className="p-5 sm:p-7 transition-colors duration-300"
        style={{ backgroundColor: theme.canvasBg }}
      >
        <div className="text-center">
          <div className="flex justify-center">
            <JharokhaHeaderArch strokeColor={theme.archColor} className="w-24 h-10" />
          </div>

          <h3
            className="mt-2 font-serif text-3xl sm:text-[34px] leading-[1.1] font-medium tracking-[-0.015em]"
            style={{ color: theme.headingColor }}
          >
            {displayTitle}
          </h3>

          <div
            className="mt-2.5 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs tabular-nums"
            style={{ color: theme.subtextColor }}
          >
            <span className="inline-flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 shrink-0" style={{ color: theme.accentColor }} />
              {formatUtcDateLabel(weddingDate, true, "Date to be set")}
            </span>
            <span className="inline-flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 shrink-0" style={{ color: theme.accentColor }} />
              {displayCity}
            </span>
          </div>

          {countdown && (
            <div className="mt-3 flex justify-center">
              <span
                suppressHydrationWarning
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold tabular-nums"
                style={{ backgroundColor: theme.pillBg, color: theme.pillText }}
              >
                <Clock className="w-3 h-3" strokeWidth={1.6} />
                {countdown.label}
              </span>
            </div>
          )}

          <p
            className="mt-4 text-[13px] leading-[1.6] max-w-sm mx-auto"
            style={{ color: theme.subtextColor }}
          >
            {displayWelcome}
          </p>
        </div>

        <div className="mt-6 pt-5 border-t" style={{ borderColor: theme.borderColor }}>
          <div className="flex items-center justify-between gap-2 text-xs font-medium mb-3">
            <span style={{ color: theme.headingColor }}>Ceremony Schedule</span>
            <span className="tabular-nums" style={{ color: theme.subtextColor }}>
              {activeCeremonies.length} {activeCeremonies.length === 1 ? "ritual" : "rituals"}
            </span>
          </div>

          {activeCeremonies.length === 0 ? (
            <div
              className="rounded-xl border border-dashed p-4 text-center text-xs"
              style={{ borderColor: theme.borderColor, color: theme.subtextColor }}
            >
              No ceremonies selected yet. You can add rituals anytime in your workspace.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {activeCeremonies.slice(0, 6).map((ceremony) => {
                const eventDate = weddingDate
                  ? addDaysToIsoDate(weddingDate, ceremony.dayOffset)
                  : "";
                return (
                  <div
                    key={ceremony.type}
                    className="rounded-xl border p-3 text-left transition-colors"
                    style={{
                      backgroundColor: theme.cardBg,
                      borderColor: theme.borderColor,
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="font-serif text-[17px] leading-tight font-medium truncate"
                        style={{ color: theme.headingColor }}
                      >
                        {ceremony.name}
                      </span>
                      <span
                        className="text-[11px] font-medium tabular-nums shrink-0"
                        style={{ color: theme.accentColor }}
                      >
                        {formatUtcDateLabel(eventDate, false, "TBD")}
                      </span>
                    </div>
                    <div
                      className="mt-1 text-[11px] tabular-nums truncate"
                      style={{ color: theme.subtextColor }}
                    >
                      {formatTime12h(ceremony.time)}
                      {ceremony.venueName.trim() ? ` - ${ceremony.venueName.trim()}` : ""}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {activeCeremonies.length > 6 && (
            <p className="mt-2.5 text-center text-[11px]" style={{ color: theme.subtextColor }}>
              + {activeCeremonies.length - 6} more rituals included in your schedule
            </p>
          )}
        </div>
      </div>

      <div className="px-4 sm:px-5 py-3 border-t border-[#E7E2DA] bg-[#FAF8F5] flex items-center justify-between text-[11px] text-[#57534E]">
        <span>Theme: {theme.label}</span>
        <span>Zero-login guest portal included</span>
      </div>
    </div>
  );
}
