"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import {
  Calendar,
  Clock,
  ExternalLink,
  Eye,
  Images,
  MapPin,
  Radio,
  Sparkles,
} from "lucide-react";
import { useWorkspace } from "@/lib/workspace/store";
import { getWeddingCountdown } from "@/lib/format/countdown";
import {
  formatCoupleInitials,
  formatEventDateLabel,
  formatEventTimeLabel,
  isSafeHttpUrl,
  sortEventsChronologically,
} from "@/lib/workspace/helpers";
import { EVENT_TYPE_LABELS } from "@/lib/workspace/labels";
import { JharokhaHeaderArch, JharokhaMonogram } from "@/components/landing/ArchMotif";
import type { WeddingEvent, WeddingPhoto, WeddingProfile } from "@/types/wedding";

interface PublicWeddingWebsiteViewProps {
  initialWedding: WeddingProfile;
  initialEvents: WeddingEvent[];
  initialPhotos: WeddingPhoto[];
  isDemo: boolean;
  isDraftPreview: boolean;
}

export function PublicWeddingWebsiteView({
  initialWedding,
  initialEvents,
  initialPhotos,
  isDemo,
  isDraftPreview,
}: PublicWeddingWebsiteViewProps) {
  const { state, isAuthenticated } = useWorkspace();

  const useLiveDemoState =
    isDemo &&
    !isAuthenticated &&
    state.wedding.website.slug === initialWedding.website.slug;

  const wedding = useLiveDemoState ? state.wedding : initialWedding;
  const events = useLiveDemoState ? state.events : initialEvents;
  const photos = useLiveDemoState ? state.photos : initialPhotos;

  const coupleInitials = formatCoupleInitials(wedding.groomName, wedding.brideName);
  const sortedEvents = useMemo(
    () => sortEventsChronologically(events),
    [events]
  );

  if (!wedding.website.isPublished && !isDraftPreview) {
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
      {isDraftPreview && (
        <div className="border-b border-[#B8863B]/35 bg-[#7C2D36] text-[#FAF8F5] px-4 py-2.5 text-xs">
          <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <Eye className="w-3.5 h-3.5" />
              Private draft preview. Only signed-in wedding planners can see this page until you publish it.
            </span>
            <Link
              href="/website"
              className="font-semibold underline underline-offset-4 hover:text-[#F3EFE8]"
            >
              Website Settings
            </Link>
          </div>
        </div>
      )}

      {/* Hero Banner */}
      <header className="border-b border-[#E7E2DA] bg-white/80 backdrop-blur">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-12 md:py-16 text-center space-y-5">
          {theme !== "minimal_elegant" && (
            <div className="max-w-sm mx-auto flex justify-center">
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
                {/* eslint-disable-next-line @next/next/no-img-element */}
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

          {sortedEvents.length === 0 ? (
            <div className={`rounded-2xl border p-8 text-center text-sm text-[#57534E] ${cardSurface}`}>
              Ceremony details are being finalized and will appear here soon.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {sortedEvents.map((ev) => (
                <article
                  key={ev.id}
                  className={`rounded-2xl border p-6 space-y-3 ${cardSurface}`}
                >
                  {ev.coverDataUrl && (
                    <div className="overflow-hidden rounded-xl border border-[#E7E2DA] aspect-[16/7]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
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
                  {isSafeHttpUrl(ev.mapUrl) && (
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
          )}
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
              {wedding.gallery.shareToken && (
                <Link
                  href={`/g/${wedding.gallery.shareToken}`}
                  className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-full bg-[#7C2D36] hover:bg-[#63222A] px-5 text-sm font-medium text-[#FAF8F5]"
                >
                  <Images className="w-4 h-4" />
                  Open Full Gallery & Upload
                </Link>
              )}
            </div>

            {photos.length > 0 ? (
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
            ) : (
              <p className="rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] px-4 py-5 text-sm text-[#57534E] text-center">
                Shared family and guest photos will appear here once uploaded.
              </p>
            )}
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
