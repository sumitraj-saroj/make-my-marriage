import React from "react";
import { Navbar } from "@/components/landing/Navbar";
import { HeroWorkspace } from "@/components/landing/HeroWorkspace";
import { FeatureStage } from "@/components/landing/FeatureStage";
import { GuestExperienceDiptych } from "@/components/landing/GuestExperienceDiptych";
import { ThemeShowcase } from "@/components/landing/ThemeShowcase";
import { FaqAndFooter } from "@/components/landing/FaqAndFooter";

export default function HomePage() {
  return (
    <div className="min-h-[100dvh] bg-[#FAF8F5] text-[#18181B]">
      <Navbar />
      <main>
        <HeroWorkspace />
        <FeatureStage />
        <GuestExperienceDiptych />
        <ThemeShowcase />
        <FaqAndFooter />
      </main>
    </div>
  );
}
