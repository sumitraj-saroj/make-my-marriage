"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Calendar,
  Clock,
  ExternalLink,
  ImagePlus,
  MapPin,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { useWorkspace } from "@/lib/workspace/store";
import {
  formatEventDateLabel,
  formatEventTimeLabel,
  isSafeHttpUrl,
  readImageFileAsDataUrl,
  sortEventsChronologically,
  toLocalDateInputValue,
  toLocalTimeInputValue,
} from "@/lib/workspace/helpers";
import {
  EVENT_PRESET_TYPES,
  EVENT_TYPE_LABELS,
  zonedDateTimeToIso,
} from "@/lib/workspace/labels";
import type { EventType, WeddingEvent } from "@/types/wedding";

interface EventFormState {
  name: string;
  type: EventType;
  startDate: string;
  startTime: string;
  endDate: string;
  endTime: string;
  venueName: string;
  address: string;
  mapUrl: string;
  dressCode: string;
  description: string;
  coverDataUrl: string | null;
}

function makeEmptyForm(defaultDate: string): EventFormState {
  return {
    name: "",
    type: "CUSTOM",
    startDate: defaultDate,
    startTime: "18:00",
    endDate: defaultDate,
    endTime: "22:00",
    venueName: "",
    address: "",
    mapUrl: "",
    dressCode: "",
    description: "",
    coverDataUrl: null,
  };
}

export default function EventsPage() {
  const {
    state,
    isAuthenticated,
    addEvent,
    updateEvent,
    uploadEventCoverPhoto,
    removeEventCoverPhoto,
    getEventDeleteImpact,
    fetchEventDeleteImpact,
    deleteEvent,
  } = useWorkspace();
  const timeZone = state.wedding.timeZone;
  const [uploadingCover, setUploadingCover] = useState(false);

  const sortedEvents = useMemo(
    () => sortEventsChronologically(state.events),
    [state.events]
  );

  const [typeFilter, setTypeFilter] = useState<EventType | "ALL">("ALL");
  const filteredEvents = useMemo(
    () =>
      typeFilter === "ALL"
        ? sortedEvents
        : sortedEvents.filter((ev) => ev.type === typeFilter),
    [sortedEvents, typeFilter]
  );

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<EventFormState>(() =>
    makeEmptyForm(state.wedding.weddingDate)
  );
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [remoteDeleteImpact, setRemoteDeleteImpact] = useState<Awaited<
    ReturnType<typeof fetchEventDeleteImpact>
  > | null>(null);
  const [loadingDeleteImpact, setLoadingDeleteImpact] = useState(false);
  const [deleteImpactError, setDeleteImpactError] = useState<string | null>(null);

  const openCreateForm = (presetType?: EventType) => {
    const base = makeEmptyForm(state.wedding.weddingDate);
    if (presetType) {
      base.type = presetType;
      base.name = presetType === "CUSTOM" ? "" : EVENT_TYPE_LABELS[presetType];
    }
    setEditingId(null);
    setForm(base);
    setFormError(null);
    setIsFormOpen(true);
  };

  const openEditForm = (ev: WeddingEvent) => {
    setEditingId(ev.id);
    setForm({
      name: ev.name,
      type: ev.type,
      startDate: toLocalDateInputValue(ev.startsAt, timeZone),
      startTime: toLocalTimeInputValue(ev.startsAt, timeZone),
      endDate: ev.endsAt
        ? toLocalDateInputValue(ev.endsAt, timeZone)
        : toLocalDateInputValue(ev.startsAt, timeZone),
      endTime: ev.endsAt ? toLocalTimeInputValue(ev.endsAt, timeZone) : "",
      venueName: ev.venueName,
      address: ev.address,
      mapUrl: ev.mapUrl ?? "",
      dressCode: ev.dressCode,
      description: ev.description,
      coverDataUrl: ev.coverDataUrl ?? null,
    });
    setFormError(null);
    setIsFormOpen(true);
  };

  const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setFormError(null);

    if (editingId) {
      setUploadingCover(true);
      try {
        const res = await uploadEventCoverPhoto(editingId, file);
        if (!res.ok) {
          setFormError(res.error ?? "Unable to upload cover image.");
        }
      } finally {
        setUploadingCover(false);
      }
      return;
    }

    const result = await readImageFileAsDataUrl(file);
    if (!result.ok) {
      setFormError(result.error);
      return;
    }
    setForm((f) => ({ ...f, coverDataUrl: result.dataUrl }));
  };

  const handleRemoveCover = async () => {
    setFormError(null);
    if (editingId) {
      setUploadingCover(true);
      try {
        const res = await removeEventCoverPhoto(editingId);
        if (!res.ok) {
          setFormError(res.error ?? "Unable to remove cover image.");
          return;
        }
      } finally {
        setUploadingCover(false);
      }
    }
    setForm((f) => ({ ...f, coverDataUrl: null }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!form.name.trim()) {
      setFormError("Please enter an event name.");
      return;
    }
    if (!form.startDate || !form.startTime) {
      setFormError("Please select a valid start date and time.");
      return;
    }
    if (!form.venueName.trim()) {
      setFormError("Please enter the venue name.");
      return;
    }

    const startsAt = zonedDateTimeToIso(form.startDate, form.startTime, timeZone);
    const endsAt =
      form.endDate && form.endTime
        ? zonedDateTimeToIso(form.endDate, form.endTime, timeZone)
        : null;

    const payload = {
      name: form.name.trim(),
      type: form.type,
      startsAt,
      endsAt,
      venueName: form.venueName.trim(),
      address: form.address.trim() || state.wedding.location.formattedAddress,
      mapUrl: form.mapUrl.trim() || null,
      dressCode: form.dressCode.trim(),
      description: form.description.trim(),
      coverDataUrl: form.coverDataUrl,
    };

    setSaving(true);
    try {
      const result = editingId
        ? await updateEvent(editingId, payload)
        : await addEvent(payload);

      if (!result.ok) {
        setFormError(result.error ?? "Unable to save event.");
        return;
      }

      setIsFormOpen(false);
      setEditingId(null);
    } finally {
      setSaving(false);
    }
  };

  const deleteTarget = useMemo(
    () => state.events.find((ev) => ev.id === confirmDeleteId) ?? null,
    [state.events, confirmDeleteId]
  );

  const previewCoverUrl = useMemo(() => {
    if (editingId) {
      return state.events.find((ev) => ev.id === editingId)?.coverDataUrl ?? null;
    }
    return form.coverDataUrl;
  }, [editingId, state.events, form.coverDataUrl]);

  const syncDeleteImpact = useMemo(
    () => (confirmDeleteId ? getEventDeleteImpact(confirmDeleteId) : null),
    [confirmDeleteId, getEventDeleteImpact]
  );

  useEffect(() => {
    if (!confirmDeleteId || !isAuthenticated) {
      setRemoteDeleteImpact(null);
      setDeleteError(null);
      setDeleteImpactError(null);
      setLoadingDeleteImpact(false);
      return;
    }

    let cancelled = false;
    setLoadingDeleteImpact(true);
    setDeleteError(null);
    setDeleteImpactError(null);
    void fetchEventDeleteImpact(confirmDeleteId)
      .then((impact) => {
        if (!cancelled) {
          setRemoteDeleteImpact(impact);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setRemoteDeleteImpact(null);
          setDeleteImpactError(
            err instanceof Error ? err.message : "Unable to load delete impact counts."
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingDeleteImpact(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [confirmDeleteId, isAuthenticated, fetchEventDeleteImpact]);

  const deleteImpact = isAuthenticated
    ? remoteDeleteImpact ?? syncDeleteImpact
    : syncDeleteImpact;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div className="min-w-0 max-w-xl">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#7C2D36]">
            Celebration Schedule
          </p>
          <h1 className="mt-1 font-serif text-3xl md:text-4xl font-medium text-[#18181B]">
            Wedding Events
          </h1>
          <p className="mt-1 text-sm text-[#57534E]">
            Plan every ceremony in chronological order with venues, dress codes, and guest access.
          </p>
        </div>

        <button
          type="button"
          onClick={() => openCreateForm()}
          className="min-h-[44px] shrink-0 whitespace-nowrap inline-flex items-center justify-center gap-2 rounded-full bg-[#7C2D36] hover:bg-[#63222A] active:scale-[0.98] px-5 py-2.5 text-sm font-medium text-[#FAF8F5] shadow-sm transition-all cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Add Event
        </button>
      </div>

      {/* Quick Ceremony Preset Bar */}
      <section className="rounded-2xl border border-[#E7E2DA] bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-[#57534E] mr-1">
              Quick add ceremony:
            </span>
            {EVENT_PRESET_TYPES.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => openCreateForm(preset)}
                className="inline-flex items-center justify-center gap-1 whitespace-nowrap rounded-full border border-[#D8CEC2] bg-[#FAF8F5] hover:bg-[#F3EFE8] hover:border-[#7C2D36]/40 px-3 py-1.5 text-xs font-medium leading-none text-[#18181B] transition-colors cursor-pointer"
              >
                <Plus className="w-3 h-3 shrink-0 text-[#7C2D36]" strokeWidth={2.2} />
                <span>{EVENT_TYPE_LABELS[preset]}</span>
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <label htmlFor="event-type-filter" className="text-xs font-medium text-[#57534E]">
              Filter:
            </label>
            <select
              id="event-type-filter"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as EventType | "ALL")}
              className="h-[36px] w-auto rounded-xl border border-[#D8CEC2] bg-[#FAF8F5] pl-3 pr-1.5 text-xs font-medium text-[#18181B] leading-[34px] whitespace-nowrap overflow-hidden text-ellipsis focus-visible:outline-none focus-visible:border-[#7C2D36] focus-visible:ring-3 focus-visible:ring-[#7C2D36]/20 cursor-pointer"
            >
              <option value="ALL">All Events ({state.events.length})</option>
              {EVENT_PRESET_TYPES.map((t) => (
                <option key={t} value={t}>
                  {EVENT_TYPE_LABELS[t]}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {/* Event Cards */}
      {filteredEvents.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#D8CEC2] bg-white p-10 text-center">
          <Calendar className="w-8 h-8 text-[#B8863B] mx-auto mb-3" strokeWidth={1.5} />
          <h2 className="font-serif text-2xl font-medium text-[#18181B]">
            No events matching this filter
          </h2>
          <p className="mt-1 text-sm text-[#57534E]">
            Add a ceremony or switch your filter back to view the full wedding schedule.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredEvents.map((ev) => {
            const invitedCount = state.guests.filter((g) =>
              g.invitedEventIds.includes(ev.id)
            ).length;
            const linkedTasks = state.tasks.filter((t) => t.eventId === ev.id).length;

            return (
              <article
                key={ev.id}
                className="rounded-2xl border border-[#E7E2DA] bg-white p-5 flex flex-col justify-between gap-4 hover:border-[#D8CEC2] transition-colors"
              >
                <div>
                  {ev.coverDataUrl && (
                    <div className="mb-3 overflow-hidden rounded-xl border border-[#E7E2DA] aspect-[16/7]">
                      <img
                        src={ev.coverDataUrl}
                        alt={`${ev.name} cover`}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )}
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="inline-flex items-center rounded-full border border-[#B8863B]/45 bg-[#FAF8F5] px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#7C2D36]">
                        {EVENT_TYPE_LABELS[ev.type]}
                      </span>
                      <h2 className="mt-2 font-serif text-2xl font-medium text-[#18181B]">
                        {ev.name}
                      </h2>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditForm(ev)}
                        aria-label={`Edit ${ev.name}`}
                        className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] hover:bg-[#F3EFE8] text-[#57534E] hover:text-[#18181B] transition-colors cursor-pointer"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(ev.id)}
                        aria-label={`Delete ${ev.name}`}
                        className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] hover:bg-red-50 text-[#57534E] hover:text-[#991B1B] transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="mt-3 space-y-1.5 text-sm text-[#57534E]">
                    <p className="flex items-center gap-2 tabular-nums text-[#18181B] font-medium">
                      <Clock className="w-4 h-4 text-[#B8863B] shrink-0" />
                      <span>
                        {formatEventDateLabel(ev.startsAt, timeZone)} ·{" "}
                        {formatEventTimeLabel(ev.startsAt, timeZone)}
                        {ev.endsAt
                          ? ` - ${formatEventTimeLabel(ev.endsAt, timeZone)}`
                          : ""}
                      </span>
                    </p>
                    <p className="flex items-start gap-2">
                      <MapPin className="w-4 h-4 text-[#B8863B] shrink-0 mt-0.5" />
                      <span>
                        <strong className="font-medium text-[#18181B]">
                          {ev.venueName}
                        </strong>
                        {ev.address ? ` · ${ev.address}` : ""}
                      </span>
                    </p>
                    {ev.dressCode && (
                      <p className="flex items-center gap-2">
                        <Sparkles className="w-4 h-4 text-[#B8863B] shrink-0" />
                        <span>Dress code: {ev.dressCode}</span>
                      </p>
                    )}
                  </div>

                  {ev.description && (
                    <p className="mt-3 text-xs leading-relaxed text-[#57534E] border-t border-[#F3EFE8] pt-3">
                      {ev.description}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E7E2DA] pt-3 text-xs text-[#57534E]">
                  <div className="flex items-center gap-3 tabular-nums">
                    <span>{invitedCount} households invited</span>
                    <span>·</span>
                    <span>{linkedTasks} tasks</span>
                  </div>
                  {isSafeHttpUrl(ev.mapUrl) && (
                    <a
                      href={ev.mapUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-[#7C2D36] hover:underline"
                    >
                      Open Map
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Create / Edit Modal */}
      {isFormOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="event-modal-title"
        >
          <div className="w-full max-w-xl rounded-2xl border border-[#E7E2DA] bg-white p-6 shadow-xl my-auto">
            <div className="flex items-center justify-between border-b border-[#E7E2DA] pb-3">
              <h2 id="event-modal-title" className="font-serif text-2xl font-medium text-[#18181B]">
                {editingId ? "Edit Wedding Event" : "Add Wedding Event"}
              </h2>
              <button
                type="button"
                onClick={() => setIsFormOpen(false)}
                aria-label="Close event dialog"
                className="p-2 rounded-lg text-[#57534E] hover:bg-[#F3EFE8] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="ev-name" className="block text-xs font-semibold text-[#18181B] mb-1">
                    Event Name *
                  </label>
                  <input
                    id="ev-name"
                    type="text"
                    value={form.name}
                    onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                    placeholder="e.g. Mehendi Afternoon"
                    className="w-full min-h-[44px] rounded-xl border border-[#D8CEC2] bg-[#FAF8F5] px-3.5 text-sm text-[#18181B] placeholder:text-[#78716C] focus-visible:outline-none focus-visible:border-[#7C2D36] focus-visible:ring-3 focus-visible:ring-[#7C2D36]/20"
                  />
                </div>
                <div>
                  <label htmlFor="ev-type" className="block text-xs font-semibold text-[#18181B] mb-1">
                    Event Type
                  </label>
                  <select
                    id="ev-type"
                    value={form.type}
                    onChange={(e) => setForm((f) => ({ ...f, type: e.target.value as EventType }))}
                    className="w-full h-[44px] rounded-xl border border-[#D8CEC2] bg-[#FAF8F5] px-3.5 text-sm text-[#18181B] leading-[42px] whitespace-nowrap overflow-hidden text-ellipsis focus-visible:outline-none focus-visible:border-[#7C2D36] focus-visible:ring-3 focus-visible:ring-[#7C2D36]/20"
                  >
                    {EVENT_PRESET_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {EVENT_TYPE_LABELS[t]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label htmlFor="ev-start-date" className="block text-xs font-semibold text-[#18181B] mb-1">
                    Start Date *
                  </label>
                  <input
                    id="ev-start-date"
                    type="date"
                    value={form.startDate}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        startDate: e.target.value,
                        endDate: f.endDate || e.target.value,
                      }))
                    }
                    className="w-full min-h-[44px] rounded-xl border border-[#D8CEC2] bg-[#FAF8F5] px-3 text-sm text-[#18181B] focus-visible:outline-none focus-visible:border-[#7C2D36] focus-visible:ring-3 focus-visible:ring-[#7C2D36]/20"
                  />
                </div>
                <div>
                  <label htmlFor="ev-start-time" className="block text-xs font-semibold text-[#18181B] mb-1">
                    Start Time *
                  </label>
                  <input
                    id="ev-start-time"
                    type="time"
                    value={form.startTime}
                    onChange={(e) => setForm((f) => ({ ...f, startTime: e.target.value }))}
                    className="w-full min-h-[44px] rounded-xl border border-[#D8CEC2] bg-[#FAF8F5] px-3 text-sm text-[#18181B] focus-visible:outline-none focus-visible:border-[#7C2D36] focus-visible:ring-3 focus-visible:ring-[#7C2D36]/20"
                  />
                </div>
                <div>
                  <label htmlFor="ev-end-date" className="block text-xs font-semibold text-[#18181B] mb-1">
                    End Date
                  </label>
                  <input
                    id="ev-end-date"
                    type="date"
                    value={form.endDate}
                    onChange={(e) => setForm((f) => ({ ...f, endDate: e.target.value }))}
                    className="w-full min-h-[44px] rounded-xl border border-[#D8CEC2] bg-[#FAF8F5] px-3 text-sm text-[#18181B] focus-visible:outline-none focus-visible:border-[#7C2D36] focus-visible:ring-3 focus-visible:ring-[#7C2D36]/20"
                  />
                </div>
                <div>
                  <label htmlFor="ev-end-time" className="block text-xs font-semibold text-[#18181B] mb-1">
                    End Time
                  </label>
                  <input
                    id="ev-end-time"
                    type="time"
                    value={form.endTime}
                    onChange={(e) => setForm((f) => ({ ...f, endTime: e.target.value }))}
                    className="w-full min-h-[44px] rounded-xl border border-[#D8CEC2] bg-[#FAF8F5] px-3 text-sm text-[#18181B] focus-visible:outline-none focus-visible:border-[#7C2D36] focus-visible:ring-3 focus-visible:ring-[#7C2D36]/20"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="ev-venue" className="block text-xs font-semibold text-[#18181B] mb-1">
                    Venue Name *
                  </label>
                  <input
                    id="ev-venue"
                    type="text"
                    value={form.venueName}
                    onChange={(e) => setForm((f) => ({ ...f, venueName: e.target.value }))}
                    placeholder="e.g. Royal Regency Lawn"
                    className="w-full min-h-[44px] rounded-xl border border-[#D8CEC2] bg-[#FAF8F5] px-3.5 text-sm text-[#18181B] placeholder:text-[#78716C] focus-visible:outline-none focus-visible:border-[#7C2D36] focus-visible:ring-3 focus-visible:ring-[#7C2D36]/20"
                  />
                </div>
                <div>
                  <label htmlFor="ev-dress" className="block text-xs font-semibold text-[#18181B] mb-1">
                    Dress Code
                  </label>
                  <input
                    id="ev-dress"
                    type="text"
                    value={form.dressCode}
                    onChange={(e) => setForm((f) => ({ ...f, dressCode: e.target.value }))}
                    placeholder="e.g. Yellow & Marigold"
                    className="w-full min-h-[44px] rounded-xl border border-[#D8CEC2] bg-[#FAF8F5] px-3.5 text-sm text-[#18181B] placeholder:text-[#78716C] focus-visible:outline-none focus-visible:border-[#7C2D36] focus-visible:ring-3 focus-visible:ring-[#7C2D36]/20"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="ev-address" className="block text-xs font-semibold text-[#18181B] mb-1">
                  Venue Address
                </label>
                <input
                  id="ev-address"
                  type="text"
                  value={form.address}
                  onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
                  placeholder="Street, area, city"
                  className="w-full min-h-[44px] rounded-xl border border-[#D8CEC2] bg-[#FAF8F5] px-3.5 text-sm text-[#18181B] placeholder:text-[#78716C] focus-visible:outline-none focus-visible:border-[#7C2D36] focus-visible:ring-3 focus-visible:ring-[#7C2D36]/20"
                />
              </div>

              <div>
                <label htmlFor="ev-map" className="block text-xs font-semibold text-[#18181B] mb-1">
                  Google Maps Link (optional)
                </label>
                <input
                  id="ev-map"
                  type="url"
                  value={form.mapUrl}
                  onChange={(e) => setForm((f) => ({ ...f, mapUrl: e.target.value }))}
                  placeholder="https://maps.google.com/?q=..."
                  className="w-full min-h-[44px] rounded-xl border border-[#D8CEC2] bg-[#FAF8F5] px-3.5 text-sm text-[#18181B] placeholder:text-[#78716C] focus-visible:outline-none focus-visible:border-[#7C2D36] focus-visible:ring-3 focus-visible:ring-[#7C2D36]/20"
                />
              </div>

              <div>
                <label htmlFor="ev-desc" className="block text-xs font-semibold text-[#18181B] mb-1">
                  Description & Notes
                </label>
                <textarea
                  id="ev-desc"
                  rows={2}
                  value={form.description}
                  onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                  placeholder="Timings, rituals, or helpful details for guests..."
                  className="w-full rounded-xl border border-[#D8CEC2] bg-[#FAF8F5] p-3 text-sm text-[#18181B] placeholder:text-[#78716C] focus-visible:outline-none focus-visible:border-[#7C2D36] focus-visible:ring-3 focus-visible:ring-[#7C2D36]/20"
                />
              </div>

              <div className="space-y-2">
                <span className="block text-xs font-semibold text-[#18181B]">
                  Cover Image (optional)
                </span>
                {isAuthenticated && !editingId ? (
                  <p className="rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] px-3.5 py-2.5 text-xs text-[#57534E]">
                    Save this ceremony first, then click Edit on its card to upload a cover photo.
                  </p>
                ) : (
                  <>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <label className="min-h-[38px] inline-flex items-center gap-2 rounded-full border border-[#D8CEC2] bg-[#FAF8F5] hover:bg-[#F3EFE8] px-3.5 text-xs font-medium text-[#18181B] cursor-pointer">
                        <ImagePlus className="w-3.5 h-3.5 text-[#7C2D36]" />
                        {uploadingCover
                          ? "Uploading..."
                          : previewCoverUrl
                            ? "Replace Cover Image"
                            : "Upload Cover Image"}
                        <input
                          type="file"
                          disabled={uploadingCover}
                          accept="image/jpeg,image/png,image/heic,image/heif,image/webp"
                          onChange={handleCoverUpload}
                          className="sr-only"
                        />
                      </label>
                      {previewCoverUrl && (
                        <button
                          type="button"
                          disabled={uploadingCover}
                          onClick={handleRemoveCover}
                          className="min-h-[38px] inline-flex items-center gap-1 rounded-full border border-[#E7E2DA] bg-white hover:bg-red-50 px-3 text-xs font-medium text-[#991B1B] cursor-pointer disabled:opacity-50"
                        >
                          <X className="w-3.5 h-3.5" />
                          Remove
                        </button>
                      )}
                    </div>
                    {previewCoverUrl && (
                      <div className="overflow-hidden rounded-xl border border-[#E7E2DA] max-w-xs aspect-[16/8]">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={previewCoverUrl}
                          alt="Event cover preview"
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}
                  </>
                )}
              </div>

              {formError && (
                <p role="alert" className="text-[13px] font-medium text-[#991B1B]">
                  {formError}
                </p>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[#E7E2DA]">
                <button
                  type="button"
                  onClick={() => setIsFormOpen(false)}
                  className="min-h-[44px] rounded-full border border-[#D8CEC2] bg-white hover:bg-[#FAF8F5] px-5 text-sm font-medium text-[#18181B] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="min-h-[44px] rounded-full bg-[#7C2D36] hover:bg-[#63222A] px-6 text-sm font-medium text-[#FAF8F5] disabled:opacity-60 cursor-pointer"
                >
                  {saving
                    ? "Saving..."
                    : editingId
                    ? "Save Changes"
                    : "Save Event"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Cascade Delete Confirmation */}
      {deleteTarget && deleteImpact && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-event-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#E7E2DA] bg-white p-6 shadow-xl">
            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-full bg-red-50 text-[#991B1B] shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h2 id="delete-event-title" className="font-serif text-2xl font-medium text-[#18181B]">
                  Delete {deleteTarget.name}?
                </h2>
                <p className="mt-1 text-sm text-[#57534E]">
                  Deleting this event updates related records across your wedding workspace:
                </p>
              </div>
            </div>

            <ul className="mt-4 rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] p-3.5 space-y-1.5 text-xs text-[#18181B] tabular-nums">
              <li>• {deleteImpact.invitedGuestsCount} guest invitation(s) will have this ceremony removed</li>
              <li>• {deleteImpact.tasksCount} task(s) will remain and change to general wedding tasks</li>
              <li>• {deleteImpact.expensesCount} expense(s) will remain and unlink from this ceremony</li>
              <li>• {deleteImpact.photosCount} gallery photo(s) will move to Other / Wedding Memories</li>
              <li>• {deleteImpact.vendorsCount} vendor(s) will unlink from this ceremony</li>
            </ul>

            {loadingDeleteImpact && (
              <p className="mt-3 text-xs text-[#57534E]">
                Checking linked tasks, guests, expenses, vendors, and photos...
              </p>
            )}

            {(deleteImpactError || deleteError) && (
              <p
                role="alert"
                className="mt-3 rounded-xl border border-[#7C2D36]/30 bg-[#7C2D36]/5 px-3 py-2 text-xs text-[#7C2D36]"
              >
                {deleteError ?? deleteImpactError}
              </p>
            )}

            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={deleting}
                onClick={() => {
                  setConfirmDeleteId(null);
                  setDeleteError(null);
                  setDeleteImpactError(null);
                }}
                className="min-h-[44px] rounded-full border border-[#D8CEC2] bg-white hover:bg-[#FAF8F5] px-5 text-sm font-medium text-[#18181B] disabled:opacity-60 cursor-pointer"
              >
                Keep Event
              </button>
              <button
                type="button"
                disabled={deleting || loadingDeleteImpact || Boolean(deleteImpactError)}
                onClick={async () => {
                  setDeleting(true);
                  setDeleteError(null);
                  try {
                    const result = await deleteEvent(deleteTarget.id);
                    if (!result.ok) {
                      setDeleteError(result.error ?? "Unable to delete event.");
                      return;
                    }
                    setConfirmDeleteId(null);
                  } finally {
                    setDeleting(false);
                  }
                }}
                className="min-h-[44px] rounded-full bg-[#991B1B] hover:bg-[#7F1D1D] px-5 text-sm font-medium text-white disabled:opacity-60 cursor-pointer"
              >
                {deleting ? "Deleting..." : "Delete Event"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
