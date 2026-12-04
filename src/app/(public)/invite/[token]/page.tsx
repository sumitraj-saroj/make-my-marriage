"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Calendar, CheckCircle2, ExternalLink, MapPin, Sparkles } from "lucide-react";
import { useWorkspace } from "@/lib/workspace/store";
import {
  formatCoupleInitials,
  formatEventDateLabel,
  formatEventTimeLabel,
  sortEventsChronologically,
  validateGuestRsvpInput,
} from "@/lib/workspace/helpers";
import { createInitialWorkspaceState } from "@/lib/workspace/seed";
import { JharokhaMonogram } from "@/components/landing/ArchMotif";
import type { RsvpStatus } from "@/types/wedding";

export default function GuestPrivateInvitePage() {
  const params = useParams<{ token: string }>();
  const { state, markInviteOpened, submitGuestRsvp } = useWorkspace();
  const demoSeed = useMemo(() => createInitialWorkspaceState(), []);

  const liveGuest = useMemo(
    () => state.guests.find((g) => g.inviteToken === params.token) ?? null,
    [state.guests, params.token]
  );
  const demoGuest = useMemo(
    () => (liveGuest ? null : demoSeed.guests.find((g) => g.inviteToken === params.token) ?? null),
    [liveGuest, demoSeed.guests, params.token]
  );

  const isDemoFallback = Boolean(demoGuest);
  const [demoRsvpOverride, setDemoRsvpOverride] = useState<{
    status: Exclude<RsvpStatus, "PENDING">;
    attendingCount: number;
    respondedAt: string;
    updatedAt: string;
  } | null>(null);

  const wedding = isDemoFallback ? demoSeed.wedding : state.wedding;
  const events = isDemoFallback ? demoSeed.events : state.events;
  const baseGuest = liveGuest ?? demoGuest;
  const guest =
    baseGuest && isDemoFallback && demoRsvpOverride
      ? { ...baseGuest, rsvp: demoRsvpOverride }
      : baseGuest;
  const coupleInitials = formatCoupleInitials(wedding.groomName, wedding.brideName);

  const invitedEvents = useMemo(() => {
    if (!guest) return [];
    const allowed = new Set(guest.invitedEventIds);
    return sortEventsChronologically(events.filter((ev) => allowed.has(ev.id)));
  }, [events, guest]);

  const [choice, setChoice] = useState<Exclude<RsvpStatus, "PENDING">>(() =>
    guest?.rsvp.status === "NOT_ATTENDING" ? "NOT_ATTENDING" : "ATTENDING"
  );
  const [attendingCount, setAttendingCount] = useState<number>(() => {
    if (!guest) return 1;
    return guest.rsvp.attendingCount > 0 ? guest.rsvp.attendingCount : 1;
  });
  const [rsvpError, setRsvpError] = useState<string | null>(null);
  const [rsvpSaved, setRsvpSaved] = useState(false);

  useEffect(() => {
    if (!guest) return;
    setChoice(guest.rsvp.status === "NOT_ATTENDING" ? "NOT_ATTENDING" : "ATTENDING");
    setAttendingCount(guest.rsvp.attendingCount > 0 ? guest.rsvp.attendingCount : 1);
  }, [guest?.id, guest?.rsvp.status, guest?.rsvp.attendingCount]);

  useEffect(() => {
    if (guest && !isDemoFallback && !guest.invitation.openedAt) {
      markInviteOpened(guest.inviteToken);
    }
  }, [guest, isDemoFallback, markInviteOpened]);

  if (!guest) {
    return (
      <main className="min-h-screen bg-[#FAF8F5] flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-2xl border border-[#E7E2DA] bg-white p-8 text-center space-y-4">
          <JharokhaMonogram initials="M & M" />
          <h1 className="font-serif text-3xl font-medium text-[#18181B]">
            Invitation link unavailable
          </h1>
          <p className="text-sm text-[#57534E]">
            We could not find this private wedding invitation link. Please ask the couple or family for an updated link.
          </p>
          <Link
            href="/"
            className="inline-flex items-center justify-center rounded-full bg-[#7C2D36] px-6 py-3 text-sm font-medium text-[#FAF8F5]"
          >
            Go to Home
          </Link>
        </div>
      </main>
    );
  }

  const handleSubmitRsvp = (e: React.FormEvent) => {
    e.preventDefault();
    setRsvpError(null);
    setRsvpSaved(false);

    if (isDemoFallback) {
      const validationError = validateGuestRsvpInput(
        choice,
        choice === "NOT_ATTENDING" ? 0 : attendingCount,
        guest.maxGuests
      );
      if (validationError) {
        setRsvpError(validationError);
        return;
      }
      const now = new Date().toISOString();
      setDemoRsvpOverride({
        status: choice,
        attendingCount: choice === "ATTENDING" ? attendingCount : 0,
        respondedAt: guest.rsvp.respondedAt ?? now,
        updatedAt: now,
      });
      setRsvpSaved(true);
      return;
    }

    const res = submitGuestRsvp(
      guest.inviteToken,
      choice,
      choice === "NOT_ATTENDING" ? 0 : attendingCount
    );
    if (!res.ok) {
      setRsvpError(res.error ?? "Unable to record RSVP.");
      return;
    }

    setRsvpSaved(true);
  };

  return (
    <main className="min-h-screen bg-[#FAF8F5] py-10 px-4 sm:px-6 text-[#18181B]">
      <div className="max-w-2xl mx-auto space-y-8">
        {/* Invitation Header Card */}
        <section className="rounded-2xl border border-[#B8863B]/45 bg-white p-7 sm:p-10 text-center space-y-4 shadow-xs">
          <div className="flex justify-center">
            <JharokhaMonogram initials={coupleInitials} />
          </div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#7C2D36]">
            Personal Wedding Invitation
          </p>
          <h1 className="font-serif text-4xl sm:text-5xl font-medium text-[#18181B]">
            {wedding.title}
          </h1>
          <p className="text-sm text-[#57534E]">
            Namaste <strong className="font-semibold text-[#18181B]">{guest.name}</strong>, our families joyfully invite you (up to{" "}
            <span className="tabular-nums font-medium">{guest.maxGuests}</span> guest
            {guest.maxGuests > 1 ? "s" : ""}) to celebrate with us in {wedding.location.city}.
          </p>
          <div className="inline-flex items-center gap-2 rounded-full border border-[#E7E2DA] bg-[#FAF8F5] px-4 py-1.5 text-xs font-medium text-[#57534E] tabular-nums">
            <Calendar className="w-3.5 h-3.5 text-[#B8863B]" />
            Wedding Day: {wedding.weddingDate}
          </div>
        </section>

        {/* Events Visible Only to This Guest */}
        <section aria-labelledby="guest-events-heading" className="space-y-3">
          <h2 id="guest-events-heading" className="font-serif text-2xl font-medium text-[#18181B]">
            Your Invited Celebrations ({invitedEvents.length})
          </h2>

          {invitedEvents.length === 0 ? (
            <div className="rounded-2xl border border-[#E7E2DA] bg-white p-6 text-sm text-[#57534E]">
              Event schedule will be updated here shortly.
            </div>
          ) : (
            <div className="space-y-3">
              {invitedEvents.map((ev) => (
                <article
                  key={ev.id}
                  className="rounded-2xl border border-[#E7E2DA] bg-white p-5 space-y-2"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                    <h3 className="font-serif text-2xl font-medium text-[#18181B]">
                      {ev.name}
                    </h3>
                    <span className="text-xs font-semibold text-[#7C2D36] tabular-nums">
                      {formatEventDateLabel(ev.startsAt, wedding.timeZone)} ·{" "}
                      {formatEventTimeLabel(ev.startsAt, wedding.timeZone)}
                    </span>
                  </div>
                  <p className="flex items-start gap-2 text-xs text-[#57534E]">
                    <MapPin className="w-3.5 h-3.5 text-[#B8863B] shrink-0 mt-0.5" />
                    <span>
                      <strong className="text-[#18181B]">{ev.venueName}</strong>
                      {ev.address ? ` · ${ev.address}` : ""}
                    </span>
                  </p>
                  {ev.dressCode && (
                    <p className="flex items-center gap-2 text-xs text-[#57534E]">
                      <Sparkles className="w-3.5 h-3.5 text-[#B8863B] shrink-0" />
                      Dress code: {ev.dressCode}
                    </p>
                  )}
                  {ev.mapUrl && (
                    <a
                      href={ev.mapUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#7C2D36] hover:underline"
                    >
                      Open Venue Map
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>

        {/* Zero-Login RSVP Form */}
        <section className="rounded-2xl border border-[#E7E2DA] bg-white p-6 sm:p-8 space-y-5">
          <div>
            <h2 className="font-serif text-3xl font-medium text-[#18181B]">
              Kindly Respond (RSVP)
            </h2>
            <p className="mt-1 text-xs text-[#57534E]">
              No account or password needed. You can return to this private link anytime to update your headcount.
            </p>
          </div>

          {guest.rsvp.status !== "PENDING" && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 flex items-center gap-2.5 text-xs font-medium text-[#166534]">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>
                Current response:{" "}
                {guest.rsvp.status === "ATTENDING"
                  ? `Attending with ${guest.rsvp.attendingCount} guest(s)`
                  : "Unable to attend"}
              </span>
            </div>
          )}

          <form onSubmit={handleSubmitRsvp} className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  setChoice("ATTENDING");
                  setAttendingCount((c) => (c >= 1 ? c : 1));
                }}
                className={`min-h-[48px] rounded-xl border px-4 text-sm font-medium transition-colors cursor-pointer ${
                  choice === "ATTENDING"
                    ? "border-[#7C2D36] bg-[#7C2D36] text-[#FAF8F5]"
                    : "border-[#D8CEC2] bg-[#FAF8F5] text-[#18181B]"
                }`}
              >
                Joyfully Attending
              </button>
              <button
                type="button"
                onClick={() => setChoice("NOT_ATTENDING")}
                className={`min-h-[48px] rounded-xl border px-4 text-sm font-medium transition-colors cursor-pointer ${
                  choice === "NOT_ATTENDING"
                    ? "border-[#18181B] bg-[#18181B] text-white"
                    : "border-[#D8CEC2] bg-[#FAF8F5] text-[#18181B]"
                }`}
              >
                Regretfully Unable to Attend
              </button>
            </div>

            {choice === "ATTENDING" && (
              <div>
                <label htmlFor="rsvp-count" className="block text-xs font-semibold text-[#18181B] mb-1.5">
                  Number of guests attending (1 to {guest.maxGuests})
                </label>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setAttendingCount((n) => Math.max(1, n - 1))}
                    aria-label="Decrease guest count"
                    className="min-h-[44px] min-w-[44px] rounded-xl border border-[#D8CEC2] bg-[#FAF8F5] text-lg font-medium text-[#18181B] cursor-pointer"
                  >
                    -
                  </button>
                  <input
                    id="rsvp-count"
                    type="number"
                    min={1}
                    max={guest.maxGuests}
                    value={attendingCount}
                    onChange={(e) => setAttendingCount(Number(e.target.value))}
                    className="w-24 min-h-[44px] rounded-xl border border-[#D8CEC2] bg-[#FAF8F5] px-3 text-center text-base font-semibold text-[#18181B] tabular-nums"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setAttendingCount((n) => Math.min(guest.maxGuests, n + 1))
                    }
                    aria-label="Increase guest count"
                    className="min-h-[44px] min-w-[44px] rounded-xl border border-[#D8CEC2] bg-[#FAF8F5] text-lg font-medium text-[#18181B] cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </div>
            )}

            {rsvpError && (
              <p role="alert" className="text-[13px] font-medium text-[#991B1B]">
                {rsvpError}
              </p>
            )}

            {rsvpSaved && (
              <p role="status" aria-live="polite" className="text-xs font-semibold text-[#166534]">
                Thank you. Your RSVP has been shared with {wedding.title}&apos;s family.
              </p>
            )}

            <button
              type="submit"
              className="w-full min-h-[48px] rounded-full bg-[#7C2D36] hover:bg-[#63222A] text-sm font-medium text-[#FAF8F5] shadow-sm cursor-pointer"
            >
              Confirm RSVP Response
            </button>
          </form>
        </section>

        <div className="text-center text-xs text-[#57534E] pb-6">
          <Link href={`/w/${wedding.website.slug}`} className="text-[#7C2D36] font-medium hover:underline">
            View Full Wedding Website
          </Link>
        </div>
      </div>
    </main>
  );
}
