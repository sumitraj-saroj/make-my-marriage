"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";
import { BrandLogo } from "./BrandLogo";

export function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 w-full bg-[#FAF8F5]/92 backdrop-blur-md border-b border-[#E7E2DA]">
      <div className="max-w-4xl mx-auto h-[68px] px-4 sm:px-6 flex items-center justify-between gap-3 sm:gap-6">
        <a href="#" className="inline-flex items-center shrink-0 focus:outline-none">
          <BrandLogo size="sm" />
        </a>

        <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-6">
          <a
            href="#features"
            className="text-[13px] font-medium text-[#57534E] hover:text-[#18181B] transition-colors whitespace-nowrap"
          >
            Features
          </a>
          <a
            href="#guest-experience"
            className="text-[13px] font-medium text-[#57534E] hover:text-[#18181B] transition-colors whitespace-nowrap"
          >
            Guest Experience
          </a>
          <a
            href="#themes"
            className="text-[13px] font-medium text-[#57534E] hover:text-[#18181B] transition-colors whitespace-nowrap"
          >
            Themes
          </a>
        </nav>

        <div className="flex items-center gap-3 sm:gap-4 shrink-0">
          <Link
            href="/login"
            className="text-[13px] font-medium text-[#57534E] hover:text-[#18181B] transition-colors whitespace-nowrap px-1 py-1.5"
          >
            Log In
          </Link>
          <Link
            href="/onboarding"
            className="hidden sm:inline-flex whitespace-nowrap items-center justify-center rounded-full border border-[#531B22] bg-gradient-to-b from-[#8F3843] via-[#7C2D36] to-[#65222A] hover:from-[#9A3E4A] hover:via-[#86323C] hover:to-[#6D252E] active:scale-[0.98] px-4 py-1.5 text-[13px] font-medium text-[#FAF8F5] shadow-[inset_0_1px_0_rgba(255,255,255,0.28),inset_0_-1px_0_rgba(0,0,0,0.22),0_2px_6px_rgba(74,25,32,0.24),0_1px_2px_rgba(24,24,27,0.14)] transition-all"
          >
            Create Your Wedding
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={mobileOpen}
            className="md:hidden inline-flex items-center justify-center h-9 w-9 rounded-lg border border-[#E7E2DA] bg-white text-[#18181B] cursor-pointer"
          >
            {mobileOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="md:hidden border-t border-[#E7E2DA] bg-[#FAF8F5] px-4 py-4 space-y-2">
          <nav aria-label="Mobile navigation" className="flex flex-col space-y-1">
            <a
              href="#features"
              onClick={() => setMobileOpen(false)}
              className="min-h-[42px] flex items-center rounded-lg px-3 text-sm font-medium text-[#18181B] hover:bg-[#F3EFE8]"
            >
              Features
            </a>
            <a
              href="#guest-experience"
              onClick={() => setMobileOpen(false)}
              className="min-h-[42px] flex items-center rounded-lg px-3 text-sm font-medium text-[#18181B] hover:bg-[#F3EFE8]"
            >
              Guest Experience
            </a>
            <a
              href="#themes"
              onClick={() => setMobileOpen(false)}
              className="min-h-[42px] flex items-center rounded-lg px-3 text-sm font-medium text-[#18181B] hover:bg-[#F3EFE8]"
            >
              Themes
            </a>
            <a
              href="#faq"
              onClick={() => setMobileOpen(false)}
              className="min-h-[42px] flex items-center rounded-lg px-3 text-sm font-medium text-[#18181B] hover:bg-[#F3EFE8]"
            >
              FAQ
            </a>
          </nav>
          <div className="pt-2 border-t border-[#E7E2DA]">
            <Link
              href="/onboarding"
              onClick={() => setMobileOpen(false)}
              className="min-h-[44px] w-full inline-flex items-center justify-center rounded-full border border-[#531B22] bg-gradient-to-b from-[#8F3843] via-[#7C2D36] to-[#65222A] px-4 py-2 text-sm font-medium text-[#FAF8F5]"
            >
              Create Your Wedding
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
