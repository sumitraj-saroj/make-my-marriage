"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Calendar, Clock, ExternalLink, Images, MapPin, Radio, Sparkles } from "lucide-react";
import { useWorkspace } from "@/lib/workspace/store";
import { getWeddingCountdown } from "@/lib/format/countdown";
import {
  formatCoupleInitials,
  formatEventDateLabel,
  formatEventTimeLabel,
  sortEventsChronologically,
} from "@/lib/workspace/helpers";
import { createInitialWorkspaceState } from "@/lib/workspace/seed";
import { EVENT_TYPE_LABELS } from "@/lib/workspace/labels";
import { JharokhaHeaderArch, JharokhaMonogram } from "@/components/landing/ArchMotif";

export default function PublicWeddingWebsitePage() {
  const params = useParams<{ slug: string }>();
  const { state } = useWorkspace();
  const demoSeed = useMemo(() => createInitialWorkspaceState(), []);
  const isLiveMatch = params.slug === state.wedding.website.slug;
  const isDemoFallback = !isLiveMatch && params.slug === demoSeed.wedding.website.slug;

  const wedding = isDemoFallback ? demoSeed.wedding : state.wedding;
  const events = isDemoFallback ? demoSeed.events : state.events;
  const photos = isDemoFallback ? demoSeed.photos : state.photos;
  const coupleInitials = formatCoupleInitials(wedding.groomName, wedding.brideName);

  const sortedEvents = useMemo(
    () => sortEventsChronologically(events),
    [events]
  );

  if (!isLiveMatch && !isDemoFallback) {
    return (
      <main className="min-h-screen bg-[#FAF8F5] flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-2xl border border-[#E7E2DA] bg-white p-8 text-center space-y-4">
          <JharokhaMonogram initials="M & M" />
          <h1 className="font-serif text-3xl font-medium text-[#18181B]">
            Wedding website not found
          </h1>
          <p className="text-sm text-[#57534E]">
            Please check the wedding link shared by your family, or return to the sample workspace.
          </p>
          <Link
            href="/"
            className="inline-flex items-center justify-center rounded-full bg-[#7C2D36] px-6 py-3 text-sm font-medium text-[#FAF8F5]"
          >
            Back to Make My Marriage
          </Link>
        </div>
      </main>
    );
  }

  if (!wedding.website.isPublished) {
    return (
      <main className="min-h-screen bg-[#FAF8F5] flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-2xl border border-[#E7E2DA] bg-white p-8 text-center space-y-4">
          <JharokhaMonogram initials={coupleInitials} />
          <h1 className="font-serif text-3xl font-medium text-[#18181B]">
            {wedding.title}
          </h1>
          <p className="text-sm text-[#57534E]">
            This wedding website is currently set to draft mode by the couple. Check back soon for celebration details.
          </p>
          <div className="flex flex-wrap justify-center gap-2 pt-2">
            <Link
              href="/website"
              className="inline-flex items-center justify-center rounded-full border border-[#D8CEC2] bg-[#FAF8F5] px-5 py-2.5 text-xs font-medium text-[#18181B]"
            >
              Couple Dashboard Settings
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const theme = wedding.website.theme;
  const countdown = getWeddingCountdown(wedding.weddingDate, wedding.timeZone);
  const formattedDate = new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${wedding.weddingDate}T00:00:00Z`));

  const themeBg =
    theme === "minimal_elegant"
      ? "bg-white"
      : theme === "modern_celebration"
      ? "bg-[#F3EFE8]"
      : "bg-[#FAF8F5]";
  const accentColor =
    theme === "minimal_elegant"
      ? "text-[#18181B]"
      : theme === "modern_celebration"
      ? "text-[#4A1920]"
      : "text-[#7C2D36]";
  const cardSurface =
    theme === "minimal_elegant"
      ? "border-[#E4E4E7] bg-[#FAFAFA]"
      : theme === "modern_celebration"
      ? "border-[#D8CEC2] bg-white shadow-xs"
      : "border-[#E7E2DA] bg-white";

  return (
    <main className={`min-h-screen ${themeBg} text-[#18181B]`}>
      {/* Hero Banner */}
      <header className="border-b border-[#E7E2DA] bg-white/80 backdrop-blur">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-12 md:py-16 text-center space-y-5">
          {theme !== "minimal_elegant" && (
            <div className="max-w-sm mx-auto">
              <JharokhaHeaderArch />
            </div>
          )}
          <div className="inline-flex items-center gap-2 rounded-full border border-[#B8863B]/45 bg-[#FAF8F5] px-3.5 py-1 text-xs font-semibold text-[#7C2D36] tabular-nums">
            <Clock className="w-3.5 h-3.5 text-[#B8863B]" />
            <span suppressHydrationWarning>{countdown.label}</span>
          </div>

          <h1 className="font-serif text-5xl md:text-6xl font-medium tracking-tight text-[#18181B]">
            {wedding.title}
          </h1>

          <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm text-[#57534E]">
            <span className="inline-flex items-center gap-1.5 tabular-nums">
              <Calendar className="w-4 h-4 text-[#B8863B]" />
              {formattedDate}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-[#B8863B]" />
              {wedding.location.formattedAddress}
            </span>
          </div>

          {wedding.website.welcomeMessage && (
            <p className="max-w-2xl mx-auto text-sm md:text-base leading-relaxed text-[#57534E] pt-2">
              {wedding.website.welcomeMessage}
            </p>
          )}

          {wedding.coverDataUrl && (
            <div className="max-w-3xl mx-auto pt-4">
              <div className="overflow-hidden rounded-2xl border border-[#E7E2DA] aspect-[16/7] shadow-sm">
                <img
                  src={wedding.coverDataUrl}
                  alt={`${wedding.title} wedding cover`}
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          )}
        </div>
      </header>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-12 space-y-14">
        {/* Ceremony Schedule */}
        <section aria-labelledby="public-events-heading" className="space-y-6">
          <div className="text-center">
            <p className={`text-[11px] font-semibold uppercase tracking-[0.16em] ${accentColor}`}>
              Ceremonies & Celebrations
            </p>
            <h2 id="public-events-heading" className="mt-1 font-serif text-3xl md:text-4xl font-medium">
              Wedding Itinerary
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {sortedEvents.map((ev) => (
              <article
                key={ev.id}
                className={`rounded-2xl border p-6 space-y-3 ${cardSurface}`}
              >
                {ev.coverDataUrl && (
                  <div className="overflow-hidden rounded-xl border border-[#E7E2DA] aspect-[16/7]">
                    <img
                      src={ev.coverDataUrl}
                      alt={`${ev.name} cover`}
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}
                <span className={`inline-block rounded-full border border-[#B8863B]/45 bg-[#FAF8F5] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${accentColor}`}>
                  {EVENT_TYPE_LABELS[ev.type]}
                </span>
                <h3 className="font-serif text-2xl font-medium text-[#18181B]">
                  {ev.name}
                </h3>
                <div className="space-y-1.5 text-sm text-[#57534E]">
                  <p className="font-medium text-[#18181B] tabular-nums">
                    {formatEventDateLabel(ev.startsAt, wedding.timeZone)} ·{" "}
                    {formatEventTimeLabel(ev.startsAt, wedding.timeZone)}
                    {ev.endsAt
                      ? ` - ${formatEventTimeLabel(ev.endsAt, wedding.timeZone)}`
                      : ""}
                  </p>
                  <p>
                    <strong className="font-medium text-[#18181B]">{ev.venueName}</strong>
                    {ev.address ? ` · ${ev.address}` : ""}
                  </p>
                  {ev.dressCode && (
                    <p className="inline-flex items-center gap-1.5 text-xs">
                      <Sparkles className="w-3.5 h-3.5 text-[#B8863B]" />
                      Dress code: {ev.dressCode}
                    </p>
                  )}
                </div>
                {ev.description && (
                  <p className="text-xs leading-relaxed text-[#57534E] pt-1">
                    {ev.description}
                  </p>
                )}
                {ev.mapUrl && (
                  <a
                    href={ev.mapUrl}
                    target="_blank"
                    rel="noreferrer"
                    className={`inline-flex items-center gap-1 text-xs font-semibold hover:underline ${accentColor}`}
                  >
                    View Venue Directions
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </article>
            ))}
          </div>
        </section>

        {/* Livestream Section */}
        {wedding.livestream.videoId && (
          <section aria-labelledby="public-live-heading" className="space-y-4">
            <div className="text-center">
              <p className={`inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] ${accentColor}`}>
                <Radio className="w-3.5 h-3.5" />
                Join Remotely
              </p>
              <h2 id="public-live-heading" className="mt-1 font-serif text-3xl font-medium">
                Ceremony Livestream
              </h2>
            </div>
            <div className="aspect-video w-full overflow-hidden rounded-2xl border border-[#E7E2DA] bg-[#18181B] shadow-sm">
              <iframe
                title={`${wedding.title} Livestream`}
                src={`https://www.youtube-nocookie.com/embed/${wedding.livestream.videoId}`}
                className="w-full h-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
          </section>
        )}

        {/* Shared Photo Gallery Section */}
        {wedding.website.showGallery && wedding.gallery.isEnabled && (
          <section aria-labelledby="public-gallery-heading" className={`rounded-2xl border p-6 md:p-8 space-y-6 ${cardSurface}`}>
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <p className={`text-[11px] font-semibold uppercase tracking-[0.16em] ${accentColor}`}>
                  Family & Guest Photos
                </p>
                <h2 id="public-gallery-heading" className="mt-1 font-serif text-3xl font-medium">
                  Shared Wedding Gallery
                </h2>
              </div>
              <Link
                href={`/g/${wedding.gallery.shareToken}`}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-full bg-[#7C2D36] hover:bg-[#63222A] px-5 text-sm font-medium text-[#FAF8F5]"
              >
                <Images className="w-4 h-4" />
                Open Full Gallery & Upload
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
              {photos.slice(0, 4).map((photo) => (
                <div
                  key={photo.id}
                  className="rounded-xl border border-[#E7E2DA] overflow-hidden bg-white"
                >
                  {photo.dataUrl ? (
                    <div className="aspect-[4/3]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={photo.dataUrl}
                        alt={photo.title}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  ) : (
                    <div
                      className="aspect-[4/3] p-4 flex flex-col justify-end"
                      style={{
                        backgroundColor: photo.toneBg,
                        color: photo.toneInk,
                      }}
                    >
                      <p className="font-serif text-lg font-medium leading-tight">
                        {photo.title}
                      </p>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}
      </div>

      <footer className="border-t border-[#E7E2DA] bg-white py-6 px-4 text-center text-xs text-[#57534E]">
        Hosted with Make My Marriage ·{" "}
        <Link href="/dashboard" className="font-medium text-[#7C2D36] hover:underline">
          Couple Planning Workspace
        </Link>
      </footer>
    </main>
  );
}
