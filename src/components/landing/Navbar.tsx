import React from "react";
import Link from "next/link";
import { BrandLogo } from "./BrandLogo";

export function Navbar() {
  return (
    <header className="sticky top-0 z-40 h-[68px] w-full bg-[#FAF8F5]/92 backdrop-blur-md border-b border-[#E7E2DA]">
      <div className="max-w-4xl mx-auto h-full px-6 flex items-center justify-between gap-6">
        <a href="#" className="inline-flex items-center shrink-0 focus:outline-none">
          <BrandLogo size="sm" />
        </a>

        <nav aria-label="Primary navigation" className="flex items-center gap-6">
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

        <div className="flex items-center gap-4 shrink-0">
          <Link
            href="/login"
            className="text-[13px] font-medium text-[#57534E] hover:text-[#18181B] transition-colors whitespace-nowrap"
          >
            Log In
          </Link>
          <Link
            href="/dashboard"
            className="whitespace-nowrap inline-flex items-center justify-center rounded-full border border-[#531B22] bg-gradient-to-b from-[#8F3843] via-[#7C2D36] to-[#65222A] hover:from-[#9A3E4A] hover:via-[#86323C] hover:to-[#6D252E] active:scale-[0.98] px-4 py-1.5 text-[13px] font-medium text-[#FAF8F5] shadow-[inset_0_1px_0_rgba(255,255,255,0.28),inset_0_-1px_0_rgba(0,0,0,0.22),0_2px_6px_rgba(74,25,32,0.24),0_1px_2px_rgba(24,24,27,0.14)] transition-all"
          >
            Create Your Wedding
          </Link>
        </div>
      </div>
    </header>
  );
}
