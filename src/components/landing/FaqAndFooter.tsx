"use client";

import React, { useState } from "react";
import Link from "next/link";
import { CalendarPlus, ChevronDown } from "lucide-react";
import { BrandLogo } from "./BrandLogo";

const FAQ_ITEMS = [
  {
    q: "Do our guests need to create an account or download an app?",
    a: "Never. Guests open their private invitation link to RSVP or scan the wedding QR code to browse and upload photos directly in their mobile browser.",
  },
  {
    q: "Can we invite guests only to selected ceremonies like Reception?",
    a: "Yes. Every guest invitation lets you choose the exact events they see and sets a strict maximum guest count for their RSVP.",
  },
  {
    q: "Can parents or siblings help manage the wedding?",
    a: "Yes. Invite family members as Admins or Managers so everyone shares the same guest list, event itinerary, tasks, and INR expenses.",
  },
  {
    q: "Is our wedding photo gallery searchable on Google?",
    a: "No. Every private gallery uses an unguessable share link with noindex headers, and you can disable guest uploads or gallery access anytime.",
  },
];

export function FaqAndFooter() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <>
      <section id="faq" className="scroll-mt-20 py-16 px-4 sm:py-24 sm:px-8 border-t border-[#E7E2DA]">
        <div className="max-w-2xl mx-auto">
          <h2 className="font-serif text-3xl sm:text-[40px] leading-[1.12] tracking-[-0.015em] font-medium text-[#18181B] text-center">
            Common questions
          </h2>

          <div className="mt-10 divide-y divide-[#E7E2DA] border-t border-b border-[#E7E2DA]">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openIndex === idx;
              return (
                <div key={item.q}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenIndex(isOpen ? null : idx)}
                    className="w-full py-5 flex items-center justify-between gap-6 text-left cursor-pointer group"
                  >
                    <span className="text-[16px] font-medium text-[#18181B] group-hover:text-[#7C2D36] transition-colors">
                      {item.q}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-[#57534E] shrink-0 transition-transform duration-200 ${
                        isOpen ? "rotate-180 text-[#7C2D36]" : ""
                      }`}
                      strokeWidth={1.75}
                    />
                  </button>
                  {isOpen && (
                    <div className="pb-5 pr-8 text-[15px] leading-[1.65] text-[#57534E]">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <section id="get-started" className="bg-[#4A1920] text-[#FAF8F5] py-16 px-4 sm:py-20 sm:px-8">
        <div className="max-w-3xl mx-auto text-center">
          <h2 className="font-serif text-3xl sm:text-4xl md:text-[48px] leading-[1.08] tracking-[-0.015em] font-medium">
            Begin your celebration with calm.
          </h2>
          <p className="mt-4 text-sm sm:text-base text-[#FAF8F5]/80 max-w-lg mx-auto">
            Set up your shared wedding workspace for couple, parents, and guests in under two minutes.
          </p>
          <div className="mt-8 flex flex-col items-center gap-3">
            <Link
              href="/onboarding"
              className="min-h-[44px] w-full sm:w-auto whitespace-nowrap inline-flex items-center justify-center gap-2.5 rounded-full border border-[#E7E2DA] bg-gradient-to-b from-white via-[#FAF8F5] to-[#EFEAE0] hover:from-white hover:to-[#F3EFE8] active:scale-[0.98] px-7 py-3.5 text-[15px] font-semibold text-[#4A1920] shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_3px_10px_rgba(0,0,0,0.22)] transition-all cursor-pointer"
            >
              <CalendarPlus className="w-4 h-4 shrink-0 text-[#7C2D36]" strokeWidth={1.75} />
              Create Your Wedding
            </Link>
          </div>
        </div>
      </section>

      <footer className="border-t border-[#E7E2DA] bg-[#FAF8F5] py-8 px-4 sm:px-8">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#57534E]">
          <div className="flex items-center gap-3">
            <BrandLogo size="sm" />
            <span>© 2026</span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2">
            <a href="#features" className="hover:text-[#18181B] transition-colors">
              Features
            </a>
            <a href="#guest-experience" className="hover:text-[#18181B] transition-colors">
              Guest Experience
            </a>
            <a href="#themes" className="hover:text-[#18181B] transition-colors">
              Themes
            </a>
            <a href="#faq" className="hover:text-[#18181B] transition-colors">
              FAQ
            </a>
            <Link href="/login" className="hover:text-[#18181B] transition-colors">
              Log In
            </Link>
          </div>
        </div>
      </footer>
    </>
  );
}
