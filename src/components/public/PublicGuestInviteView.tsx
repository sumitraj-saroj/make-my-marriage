"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Calendar, CheckCircle2, ExternalLink, MapPin, Sparkles } from "lucide-react";
import { useWorkspace } from "@/lib/workspace/store";
import {
  formatCoupleInitials,
  formatEventDateLabel,
  formatEventTimeLabel,
  isSafeHttpUrl,
  sortEventsChronologically,
  validateGuestRsvpInput,
} from "@/lib/workspace/helpers";
import { createInitialWorkspaceState } from "@/lib/workspace/seed";
import { JharokhaMonogram } from "@/components/landing/ArchMotif";
import type { PublicGuestInvitePayload } from "@/modules/guest/service";
import type { RsvpStatus } from "@/types/wedding";

interface PublicGuestInviteViewProps {
  token: string;
  initialPayload: PublicGuestInvitePayload;
}

export function PublicGuestInviteView({
  token,
  initialPayload,
}: PublicGuestInviteViewProps) {
  const { state, submitGuestRsvp } = useWorkspace();
  const demoSeed = useMemo(() => createInitialWorkspaceState(), []);
  const isDemoFallback = initialPayload.isDemo;

  const liveDemoGuest = useMemo(() => {
    if (!isDemoFallback) return null;
    return (
      state.guests.find((g) => g.inviteToken === token) ??
      demoSeed.guests.find((g) => g.inviteToken === token) ??
      null
    );
  }, [isDemoFallback, state.guests, demoSeed.guests, token]);

  const [rsvpState, setRsvpState] = useState(initialPayload.guest.rsvp);
  const [version, setVersion] = useState(initialPayload.guest.version);

  const effectiveRsvp = isDemoFallback && liveDemoGuest ? liveDemoGuest.rsvp : rsvpState;
  const effectiveWedding =
    isDemoFallback && state.wedding.website.slug === initialPayload.wedding.websiteSlug
      ? {
          title: state.wedding.title,
          groomName: state.wedding.groomName,
          brideName: state.wedding.brideName,
          weddingDate: state.wedding.weddingDate,
          timeZone: state.wedding.timeZone,
          location: {
            city: state.wedding.location.city || state.wedding.location.formattedAddress,
            formattedAddress: state.wedding.location.formattedAddress,
          },
          websiteSlug: state.wedding.website.slug,
        }
      : initialPayload.wedding;

  const guestName = isDemoFallback && liveDemoGuest ? liveDemoGuest.name : initialPayload.guest.name;
  const maxGuests =
    isDemoFallback && liveDemoGuest ? liveDemoGuest.maxGuests : initialPayload.guest.maxGuests;

  const invitedEvents = useMemo(() => {
    if (isDemoFallback && liveDemoGuest && state.wedding.website.slug === initialPayload.wedding.websiteSlug) {
      const allowed = new Set(liveDemoGuest.invitedEventIds);
      return sortEventsChronologically(state.events.filter((ev) => allowed.has(ev.id)));
    }
    return sortEventsChronologically(initialPayload.invitedEvents);
  }, [isDemoFallback, liveDemoGuest, state.wedding.website.slug, state.events, initialPayload]);

  const coupleInitials = formatCoupleInitials(
    effectiveWedding.groomName,
    effectiveWedding.brideName
  );

  const [choice, setChoice] = useState<Exclude<RsvpStatus, "PENDING">>(() =>
    effectiveRsvp.status === "NOT_ATTENDING" ? "NOT_ATTENDING" : "ATTENDING"
  );
  const [attendingCount, setAttendingCount] = useState<number>(() =>
    effectiveRsvp.attendingCount > 0 ? effectiveRsvp.attendingCount : 1
  );
  const [submitting, setSubmitting] = useState(false);
  const [rsvpError, setRsvpError] = useState<string | null>(null);
  const [rsvpSaved, setRsvpSaved] = useState(false);

  useEffect(() => {
    setChoice(effectiveRsvp.status === "NOT_ATTENDING" ? "NOT_ATTENDING" : "ATTENDING");
    setAttendingCount(effectiveRsvp.attendingCount > 0 ? effectiveRsvp.attendingCount : 1);
  }, [effectiveRsvp.status, effectiveRsvp.attendingCount]);

  const handleSubmitRsvp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setRsvpError(null);
    setRsvpSaved(false);

    const normalizedCount = choice === "NOT_ATTENDING" ? 0 : attendingCount;
    const validationError = validateGuestRsvpInput(choice, normalizedCount, maxGuests);
    if (validationError) {
      setRsvpError(validationError);
      return;
    }

    if (isDemoFallback) {
      const demoInStore = state.guests.some((g) => g.inviteToken === token);
      if (demoInStore) {
        const res = submitGuestRsvp(token, choice, normalizedCount);
        if (!res.ok) {
          setRsvpError(res.error ?? "Unable to record RSVP.");
          return;
        }
      } else {
        const now = new Date().toISOString();
        setRsvpState({
          status: choice,
          attendingCount: normalizedCount,
          respondedAt: rsvpState.respondedAt ?? now,
          updatedAt: now,
        });
      }
      setRsvpSaved(true);
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`/api/public/invite/${encodeURIComponent(token)}/rsvp`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: choice,
          attendingCount: normalizedCount,
          version,
        }),
      });
      const payload = (await res.json().catch(() => null)) as {
        ok?: boolean;
        data?: { rsvp: PublicGuestInvitePayload["guest"]["rsvp"]; version: number };
        error?: { message?: string };
      } | null;

      if (!res.ok || !payload?.ok || !payload.data) {
        setRsvpError(payload?.error?.message ?? "Unable to record RSVP.");
        return;
      }

      setRsvpState(payload.data.rsvp);
      setVersion(payload.data.version);
      setRsvpSaved(true);
    } catch {
      setRsvpError("Network error while saving your RSVP. Please try again.");
    } finally {
      setSubmitting(false);
    }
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
            {effectiveWedding.title}
          </h1>
          <p className="text-sm text-[#57534E]">
            Namaste <strong className="font-semibold text-[#18181B]">{guestName}</strong>, our families joyfully invite you (up to{" "}
            <span className="tabular-nums font-medium">{maxGuests}</span> guest
            {maxGuests > 1 ? "s" : ""}) to celebrate with us in {effectiveWedding.location.city}.
          </p>
          <div className="inline-flex items-center gap-2 rounded-full border border-[#E7E2DA] bg-[#FAF8F5] px-4 py-1.5 text-xs font-medium text-[#57534E] tabular-nums">
            <Calendar className="w-3.5 h-3.5 text-[#B8863B]" />
            Wedding Day: {effectiveWedding.weddingDate}
          </div>
        </section>

        {/* Events Visible Only to This Guest */}
        <section aria-labelledby="guest-events-heading" className="space-y-3">
          <h2 id="guest-events-heading" className="font-serif text-2xl font-medium text-[#18181B] tabular-nums">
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
                      {formatEventDateLabel(ev.startsAt, effectiveWedding.timeZone)} ·{" "}
                      {formatEventTimeLabel(ev.startsAt, effectiveWedding.timeZone)}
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
                  {isSafeHttpUrl(ev.mapUrl) && (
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

          {effectiveRsvp.status !== "PENDING" && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 flex items-center gap-2.5 text-xs font-medium text-[#166534]">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span className="tabular-nums">
                Current response:{" "}
                {effectiveRsvp.status === "ATTENDING"
                  ? `Attending with ${effectiveRsvp.attendingCount} guest(s)`
                  : "Unable to attend"}
              </span>
            </div>
          )}

          <form onSubmit={handleSubmitRsvp} className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                disabled={submitting}
                onClick={() => {
                  setChoice("ATTENDING");
                  setAttendingCount((c) => (c >= 1 ? c : 1));
                }}
                className={`min-h-[48px] rounded-xl border px-4 text-sm font-medium transition-colors cursor-pointer disabled:opacity-60 ${
                  choice === "ATTENDING"
                    ? "border-[#7C2D36] bg-[#7C2D36] text-[#FAF8F5]"
                    : "border-[#D8CEC2] bg-[#FAF8F5] text-[#18181B]"
                }`}
              >
                Joyfully Attending
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => setChoice("NOT_ATTENDING")}
                className={`min-h-[48px] rounded-xl border px-4 text-sm font-medium transition-colors cursor-pointer disabled:opacity-60 ${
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
                <label htmlFor="rsvp-count" className="block text-xs font-semibold text-[#18181B] mb-1.5 tabular-nums">
                  Number of guests attending (1 to {maxGuests})
                </label>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => setAttendingCount((n) => Math.max(1, n - 1))}
                    aria-label="Decrease guest count"
                    className="min-h-[44px] min-w-[44px] rounded-xl border border-[#D8CEC2] bg-[#FAF8F5] text-lg font-medium text-[#18181B] cursor-pointer disabled:opacity-60"
                  >
                    -
                  </button>
                  <input
                    id="rsvp-count"
                    type="number"
                    min={1}
                    max={maxGuests}
                    value={attendingCount}
                    onChange={(e) => setAttendingCount(Number(e.target.value))}
                    className="w-24 min-h-[44px] rounded-xl border border-[#D8CEC2] bg-[#FAF8F5] px-3 text-center text-base font-semibold text-[#18181B] tabular-nums"
                  />
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() =>
                      setAttendingCount((n) => Math.min(maxGuests, n + 1))
                    }
                    aria-label="Increase guest count"
                    className="min-h-[44px] min-w-[44px] rounded-xl border border-[#D8CEC2] bg-[#FAF8F5] text-lg font-medium text-[#18181B] cursor-pointer disabled:opacity-60"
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
                Thank you. Your RSVP has been shared with {effectiveWedding.title}&apos;s family.
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[48px] rounded-full bg-[#7C2D36] hover:bg-[#63222A] disabled:opacity-60 text-sm font-medium text-[#FAF8F5] shadow-sm cursor-pointer"
            >
              {submitting ? "Saving RSVP..." : "Confirm RSVP Response"}
            </button>
          </form>
        </section>

        <div className="text-center text-xs text-[#57534E] pb-6">
          <Link href={`/w/${effectiveWedding.websiteSlug}`} className="text-[#7C2D36] font-medium hover:underline">
            View Full Wedding Website
          </Link>
        </div>
      </div>
    </main>
  );
}
