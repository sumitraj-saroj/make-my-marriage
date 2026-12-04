import React from "react";
import Link from "next/link";
import { ArrowLeft, Calendar, Clock, MapPin, ShieldCheck, Users } from "lucide-react";
import { BrandLogo } from "@/components/landing/BrandLogo";
import {
  DEMO_COUPLE_NAMES,
  DEMO_FAMILY_MEMBER_COUNT,
  DEMO_WEDDING,
  DEMO_WEDDING_DATE,
  DEMO_WEDDING_DATE_ISO,
  DEMO_WEDDING_EVENTS,
  DEMO_WEDDING_LOCATION,
  DEMO_WEDDING_TIME_ZONE,
} from "@/data/demoWedding";
import { getWeddingCountdown } from "@/lib/format/countdown";

interface AuthShellProps {
  badgeText?: string;
  heading?: string;
  description?: string;
  children: React.ReactNode;
}

export function AuthShell({
  badgeText = "Wedding Members",
  heading = "Your family's wedding desk, ready when you are.",
  description = "One workspace shared across bride, groom, parents, and organizers for rituals, RSVPs, INR expenses, and memories.",
  children,
}: AuthShellProps) {
  const countdown = getWeddingCountdown(DEMO_WEDDING_DATE_ISO, DEMO_WEDDING_TIME_ZONE);

  return (
    <div className="min-h-[100dvh] bg-[#FAF8F5] text-[#18181B] flex flex-col md:grid md:grid-cols-12">
      <div className="md:hidden px-4 pt-5 pb-1 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <Link href="/" className="inline-flex items-center focus:outline-none">
          <BrandLogo size="sm" />
        </Link>
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#57534E] hover:text-[#18181B] transition-colors whitespace-nowrap"
        >
          <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.75} />
          Back to home
        </Link>
      </div>

      <aside className="order-2 md:order-1 md:col-span-5 bg-[#F3EFE8] border-t md:border-t-0 md:border-r border-[#E7E2DA] px-4 py-5 md:px-12 md:py-8 flex flex-col justify-between gap-6">
        <div className="hidden md:flex md:flex-col md:gap-8">
          <div className="max-w-md flex items-center gap-4">
            <Link href="/" className="inline-flex items-center focus:outline-none">
              <BrandLogo size="sm" />
            </Link>
            <span className="h-4 w-px bg-[#E7E2DA]" aria-hidden="true" />
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#57534E] hover:text-[#18181B] transition-colors whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.75} />
              Back to home
            </Link>
          </div>

          <div className="max-w-md flex flex-col">
            <div className="self-start inline-flex items-center gap-2 px-3 py-1 rounded-full border border-[#E7E2DA] bg-white text-[11px] font-medium uppercase tracking-[0.14em] text-[#57534E]">
              <span className="h-1.5 w-1.5 rotate-45 bg-[#B8863B]" aria-hidden="true" />
              {badgeText}
            </div>

            <h2 className="mt-4 font-serif text-[36px] leading-[1.08] tracking-[-0.015em] font-medium text-[#18181B]">
              {heading}
            </h2>

            <p className="mt-3 text-[15px] leading-[1.6] text-[#57534E]">{description}</p>
          </div>
        </div>

        <div className="flex flex-col gap-4 max-w-md w-full mx-auto md:mx-0">
          <div className="hidden md:flex flex-col gap-2">
            <div className="self-start inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border border-[#E7E2DA] bg-[#FAF8F5] text-[10px] font-medium uppercase tracking-[0.14em] text-[#57534E]/80">
              <span className="h-1 w-1 rotate-45 bg-[#57534E]/45" aria-hidden="true" />
              Sample workspace
            </div>
            <div className="rounded-2xl border border-[#E7E2DA] bg-white/85 p-5 shadow-[0_1px_3px_rgba(24,24,27,0.03)]">
              <div className="flex items-center gap-3.5 pb-4 border-b border-[#E7E2DA]">
                <div
                  aria-hidden="true"
                  className="w-10 h-10 rounded-xl border border-[#DFD3BF] bg-gradient-to-b from-[#FAF6EE] to-[#F1EADE] p-0.5 shrink-0"
                >
                  <div className="w-full h-full rounded-[8px] border border-[#B8863B]/45 flex items-center justify-center font-serif text-xs font-medium text-[#7C2D36]">
                    {DEMO_WEDDING.groomName.charAt(0)}
                    <span className="italic text-[#B8863B] mx-0.5">&amp;</span>
                    {DEMO_WEDDING.brideName.charAt(0)}
                  </div>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5">
                    <div className="font-serif text-xl leading-none font-medium text-[#18181B] whitespace-nowrap">
                      {DEMO_COUPLE_NAMES}
                    </div>
                    <span
                      suppressHydrationWarning
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-[#B8863B]/45 bg-[#FAF8F5] text-[11px] font-semibold text-[#7C2D36] tabular-nums whitespace-nowrap shrink-0"
                    >
                      <Clock className="w-3 h-3 text-[#B8863B]" strokeWidth={1.5} />
                      {countdown.label}
                    </span>
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#57534E] tabular-nums">
                    <span className="inline-flex items-center gap-1 whitespace-nowrap">
                      <Calendar className="w-3 h-3 text-[#B8863B] shrink-0" strokeWidth={1.5} />
                      {DEMO_WEDDING_DATE}
                    </span>
                    <span className="inline-flex items-center gap-1 whitespace-nowrap">
                      <MapPin className="w-3 h-3 text-[#B8863B] shrink-0" strokeWidth={1.5} />
                      {DEMO_WEDDING_LOCATION}
                    </span>
                  </div>
                </div>
              </div>

              <div className="pt-3.5 flex items-center justify-between text-xs text-[#57534E] tabular-nums">
                <span className="inline-flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-[#7C2D36]" strokeWidth={1.5} />
                  {DEMO_FAMILY_MEMBER_COUNT} Admins &amp; Managers
                </span>
                <span>{DEMO_WEDDING_EVENTS.length} Ceremonies</span>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] px-4 py-3.5 flex items-start gap-3">
            <ShieldCheck className="w-4 h-4 text-[#7C2D36] shrink-0 mt-0.5" strokeWidth={1.6} />
            <p className="text-xs leading-[1.55] text-[#57534E]">
              <span className="font-semibold text-[#18181B]">Are you a wedding guest?</span> You
              never need an account. Open the personal invitation link or scan the venue QR code
              shared by the couple.
            </p>
          </div>
        </div>
      </aside>

      <main className="order-1 md:order-2 flex-1 md:flex-none md:col-span-7 px-4 py-6 md:px-12 md:py-10 flex items-center justify-center">
        {children}
      </main>
    </div>
  );
}
