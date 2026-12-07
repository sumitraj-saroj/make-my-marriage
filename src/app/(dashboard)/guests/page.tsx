"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  BellRing,
  Check,
  Copy,
  ExternalLink,
  FileSpreadsheet,
  Mail,
  MessageCircle,
  Pencil,
  Plus,
  Search,
  Send,
  Trash2,
  Upload,
  Users,
  X,
} from "lucide-react";
import { useWorkspace } from "@/lib/workspace/store";
import {
  buildWhatsAppShareUrl,
  formatEventDateLabel,
  isValidEmail,
  parseGuestCsv,
  type CsvColumnMapping,
  type ParsedGuestCsvRow,
} from "@/lib/workspace/helpers";
import { RefreshCw } from "lucide-react";
import { RSVP_STATUS_LABELS } from "@/lib/workspace/labels";
import type { RsvpStatus, WeddingGuest } from "@/types/wedding";

interface GuestFormState {
  name: string;
  email: string;
  phone: string;
  maxGuests: string;
  invitedEventIds: string[];
  notes: string;
}

const SAMPLE_CSV = `Name,Email,Phone,Max Guests
Vikram Joshi,vikram.joshi@example.com,+91 98201 11223,3
Sneha & Karan Deshmukh,sneha.d@example.com,+91 98195 44556,2
Ramesh Kulkarni,,+91 97690 88776,4`;

export default function GuestsPage() {
  const {
    state,
    isAuthenticated,
    addGuest,
    updateGuest,
    deleteGuest,
    importGuestsFromCsv,
    getGuestInvitationLink,
    sendSingleInvite,
    sendSingleReminder,
    sendBulkInvites,
    sendPendingReminders,
    fetchEmailBatchStatus,
    retryEmailBatch,
  } = useWorkspace();

  const [searchQuery, setSearchQuery] = useState("");
  const [rsvpFilter, setRsvpFilter] = useState<RsvpStatus | "ALL">("ALL");
  const [eventFilter, setEventFilter] = useState<string>("ALL");
  const [sentFilter, setSentFilter] = useState<"ALL" | "SENT" | "NOT_SENT">("ALL");

  const [notice, setNotice] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [savingGuest, setSavingGuest] = useState(false);
  const [importingCsv, setImportingCsv] = useState(false);
  const [bulkBusy, setBulkBusy] = useState<"invites" | "reminders" | null>(null);
  const [busyGuestId, setBusyGuestId] = useState<string | null>(null);
  const [activeBatch, setActiveBatch] = useState<{
    batchId: string;
    total: number;
    pending: number;
    processing: number;
    sent: number;
    failed: number;
    cancelled: number;
    completed: boolean;
  } | null>(null);
  const [refreshingBatch, setRefreshingBatch] = useState(false);

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingGuest, setEditingGuest] = useState<WeddingGuest | null>(null);
  const [form, setForm] = useState<GuestFormState>({
    name: "",
    email: "",
    phone: "",
    maxGuests: "2",
    invitedEventIds: [],
    notes: "",
  });
  const [formError, setFormError] = useState<string | null>(null);

  // CSV Import modal state
  const [isCsvOpen, setIsCsvOpen] = useState(false);
  const [csvText, setCsvText] = useState("");
  const [csvDefaultEventIds, setCsvDefaultEventIds] = useState<string[]>([]);
  const [csvColumnOverrides, setCsvColumnOverrides] = useState<Partial<CsvColumnMapping>>({});

  const eventMap = useMemo(
    () => new Map(state.events.map((ev) => [ev.id, ev])),
    [state.events]
  );

  const [origin, setOrigin] = useState("https://makemymarriage.in");

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  const stats = useMemo(() => {
    const total = state.guests.length;
    const attending = state.guests.filter((g) => g.rsvp.status === "ATTENDING").length;
    const pending = state.guests.filter((g) => g.rsvp.status === "PENDING").length;
    const notAttending = state.guests.filter((g) => g.rsvp.status === "NOT_ATTENDING").length;
    const attendingPeople = state.guests.reduce((s, g) => s + g.rsvp.attendingCount, 0);
    const maxCapacity = state.guests.reduce((s, g) => s + g.maxGuests, 0);
    return { total, attending, pending, notAttending, attendingPeople, maxCapacity };
  }, [state.guests]);

  const filteredGuests = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return state.guests.filter((g) => {
      if (q) {
        const hay = `${g.name} ${g.email ?? ""} ${g.phone ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (rsvpFilter !== "ALL" && g.rsvp.status !== rsvpFilter) return false;
      if (eventFilter !== "ALL" && !g.invitedEventIds.includes(eventFilter)) return false;
      if (sentFilter === "SENT" && !g.invitation.sentAt) return false;
      if (sentFilter === "NOT_SENT" && Boolean(g.invitation.sentAt)) return false;
      return true;
    });
  }, [state.guests, searchQuery, rsvpFilter, eventFilter, sentFilter]);

  const csvParsed = useMemo(() => {
    if (!csvText.trim()) {
      return {
        headers: [] as string[],
        mapping: { nameIdx: -1, emailIdx: -1, phoneIdx: -1, maxIdx: -1 },
        rows: [] as ParsedGuestCsvRow[],
        headerError: null,
      };
    }
    return parseGuestCsv(csvText, csvColumnOverrides);
  }, [csvText, csvColumnOverrides]);

  const openAddGuest = () => {
    setEditingGuest(null);
    setForm({
      name: "",
      email: "",
      phone: "",
      maxGuests: "2",
      invitedEventIds: state.events.map((ev) => ev.id),
      notes: "",
    });
    setFormError(null);
    setIsFormOpen(true);
  };

  const openEditGuest = (guest: WeddingGuest) => {
    setEditingGuest(guest);
    setForm({
      name: guest.name,
      email: guest.email ?? "",
      phone: guest.phone ?? "",
      maxGuests: String(guest.maxGuests),
      invitedEventIds: [...guest.invitedEventIds],
      notes: guest.notes,
    });
    setFormError(null);
    setIsFormOpen(true);
  };

  const toggleFormEvent = (eventId: string) => {
    setForm((prev) => ({
      ...prev,
      invitedEventIds: prev.invitedEventIds.includes(eventId)
        ? prev.invitedEventIds.filter((id) => id !== eventId)
        : [...prev.invitedEventIds, eventId],
    }));
  };

  const handleSaveGuest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingGuest) return;
    setFormError(null);

    if (!form.name.trim()) {
      setFormError("Please enter the guest or family name.");
      return;
    }

    const parsedMax = Number(form.maxGuests);
    if (!Number.isInteger(parsedMax) || parsedMax < 1 || parsedMax > 10000) {
      setFormError("Maximum guests must be a whole number of at least 1.");
      return;
    }

    if (form.email.trim() && !isValidEmail(form.email)) {
      setFormError("Please enter a valid email address or leave email blank.");
      return;
    }

    const payload = {
      name: form.name.trim(),
      email: form.email.trim() || null,
      phone: form.phone.trim() || null,
      maxGuests: parsedMax,
      invitedEventIds: form.invitedEventIds,
      notes: form.notes.trim(),
    };

    setSavingGuest(true);
    try {
      if (editingGuest) {
        const res = await updateGuest(editingGuest.id, payload);
        if (!res.ok) {
          setFormError(res.error ?? "Unable to update guest.");
          return;
        }
        setNotice({ type: "success", text: `Updated ${payload.name}.` });
      } else {
        const res = await addGuest(payload);
        if (!res.ok) {
          setFormError(res.error ?? "Unable to add guest.");
          return;
        }
        setNotice({ type: "success", text: `Added ${payload.name} to guest list.` });
      }

      setIsFormOpen(false);
      setEditingGuest(null);
    } finally {
      setSavingGuest(false);
    }
  };

  const handleCopyInvite = async (guest: WeddingGuest) => {
    const linkRes = await getGuestInvitationLink(guest.id);
    if (!linkRes.ok || !linkRes.invitationUrl) {
      setNotice({ type: "error", text: linkRes.error ?? "Unable to fetch invite link." });
      return;
    }
    const inviteUrl = linkRes.invitationUrl;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopiedId(guest.id);
      setNotice({ type: "success", text: `Copied private invite link for ${guest.name}.` });
      window.setTimeout(() => setCopiedId((id) => (id === guest.id ? null : id)), 2000);
    } catch {
      setNotice({ type: "success", text: `Invite link: ${inviteUrl}` });
    }
  };

  const handleOpenInvitationLink = async (
    guest: WeddingGuest,
    kind: "whatsapp" | "preview"
  ) => {
    setBusyGuestId(guest.id);
    try {
      const linkRes = await getGuestInvitationLink(guest.id);
      if (!linkRes.ok) {
        setNotice({ type: "error", text: linkRes.error ?? "Unable to fetch invite link." });
        return;
      }
      const targetUrl =
        kind === "whatsapp" ? linkRes.whatsappShareUrl : linkRes.invitationUrl;
      if (targetUrl) {
        window.open(targetUrl, "_blank", "noopener,noreferrer");
      }
    } finally {
      setBusyGuestId(null);
    }
  };

  const handleCsvFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setCsvText(reader.result);
        setCsvColumnOverrides({});
      }
    };
    reader.readAsText(file);
  };

  const openCsvModal = () => {
    setCsvText("");
    setCsvColumnOverrides({});
    setCsvDefaultEventIds(state.events.map((ev) => ev.id));
    setIsCsvOpen(true);
  };

  const handleConfirmCsvImport = async () => {
    if (importingCsv || csvParsed.headerError || csvParsed.rows.length === 0) return;
    setImportingCsv(true);
    try {
      const result = await importGuestsFromCsv(csvParsed.rows, csvDefaultEventIds);
      if (!result.ok) {
        setNotice({ type: "error", text: result.error ?? "Unable to import guests." });
        return;
      }
      setIsCsvOpen(false);
      setNotice({
        type: "success",
        text: `Imported ${result.createdCount} guest(s)${
          result.skippedCount > 0 ? ` (${result.skippedCount} row(s) skipped due to validation or duplicate email)` : ""
        }.`,
      });
    } finally {
      setImportingCsv(false);
    }
  };

  const handleRefreshBatch = async (batchId: string) => {
    setRefreshingBatch(true);
    try {
      const statusRes = await fetchEmailBatchStatus(batchId);
      if (statusRes.ok && statusRes.batch) {
        setActiveBatch(statusRes.batch);
      } else if (!statusRes.ok) {
        setNotice({ type: "error", text: statusRes.error ?? "Unable to refresh batch status." });
      }
    } finally {
      setRefreshingBatch(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
        <div className="min-w-0 max-w-xl">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#7C2D36]">
            Invitations & RSVPs
          </p>
          <h1 className="mt-1 font-serif text-3xl md:text-4xl font-medium text-[#18181B]">
            Guests & RSVP Tracking
          </h1>
          <p className="mt-1 text-sm text-[#57534E]">
            Invite households per ceremony, track live headcounts, and share private links by email or WhatsApp.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={openCsvModal}
            className="min-h-[44px] whitespace-nowrap inline-flex items-center gap-2 rounded-full border border-[#D8CEC2] bg-white hover:bg-[#FAF8F5] px-4 text-xs font-medium text-[#18181B] cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4 text-[#7C2D36]" />
            Import CSV
          </button>
          <button
            type="button"
            disabled={bulkBusy !== null}
            onClick={async () => {
              setBulkBusy("invites");
              try {
                const res = await sendBulkInvites();
                if (!res.ok) {
                  setNotice({ type: "error", text: res.error ?? "Unable to queue bulk invitations." });
                  return;
                }
                setNotice({
                  type: "success",
                  text: `Queued ${res.queuedCount} email invitation(s)${
                    res.skippedNoEmail > 0
                      ? ` (${res.skippedNoEmail} guest(s) have no email; share via WhatsApp instead)`
                      : ""
                  }.`,
                });
                if (res.batchId && res.queuedCount > 0) {
                  void handleRefreshBatch(res.batchId);
                }
              } finally {
                setBulkBusy(null);
              }
            }}
            className="min-h-[44px] whitespace-nowrap inline-flex items-center gap-2 rounded-full border border-[#D8CEC2] bg-white hover:bg-[#FAF8F5] disabled:opacity-60 px-4 text-xs font-medium text-[#18181B] cursor-pointer"
          >
            <Send className="w-3.5 h-3.5 text-[#7C2D36]" />
            {bulkBusy === "invites" ? "Queueing..." : "Send Bulk Invites"}
          </button>
          <button
            type="button"
            disabled={bulkBusy !== null}
            onClick={async () => {
              setBulkBusy("reminders");
              try {
                const res = await sendPendingReminders();
                if (!res.ok) {
                  setNotice({ type: "error", text: res.error ?? "Unable to queue reminders." });
                  return;
                }
                setNotice({
                  type: "success",
                  text: `Queued ${res.queuedCount} RSVP reminder(s)${
                    res.skippedNoEmail > 0
                      ? ` (${res.skippedNoEmail} pending guest(s) have no email)`
                      : ""
                  }.`,
                });
                if (res.batchId && res.queuedCount > 0) {
                  void handleRefreshBatch(res.batchId);
                }
              } finally {
                setBulkBusy(null);
              }
            }}
            className="min-h-[44px] whitespace-nowrap inline-flex items-center gap-2 rounded-full border border-[#D8CEC2] bg-white hover:bg-[#FAF8F5] disabled:opacity-60 px-4 text-xs font-medium text-[#18181B] cursor-pointer"
          >
            <BellRing className="w-3.5 h-3.5 text-[#B8863B]" />
            {bulkBusy === "reminders" ? "Queueing..." : "Send Reminders"}
          </button>
          <button
            type="button"
            onClick={openAddGuest}
            className="min-h-[44px] whitespace-nowrap inline-flex items-center gap-2 rounded-full bg-[#7C2D36] hover:bg-[#63222A] px-5 text-sm font-medium text-[#FAF8F5] shadow-sm cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add Guest
          </button>
        </div>
      </div>

      {notice && (
        <div
          role="status"
          aria-live="polite"
          className={`rounded-xl border px-4 py-3 text-sm flex items-center justify-between gap-3 ${
            notice.type === "error"
              ? "border-red-200 bg-red-50 text-[#991B1B]"
              : "border-[#B8863B]/45 bg-[#FAF8F5] text-[#18181B]"
          }`}
        >
          <span>{notice.text}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            aria-label="Dismiss message"
            className="text-xs font-medium text-[#57534E] hover:text-[#18181B] cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {activeBatch && isAuthenticated && (
        <div className="rounded-xl border border-[#E7E2DA] bg-white px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="space-y-0.5 tabular-nums">
            <p className="font-semibold text-[#18181B]">
              Email Campaign Queue ({activeBatch.completed ? "Completed" : "In Progress"})
            </p>
            <p className="text-[#57534E]">
              Total {activeBatch.total} · Sent {activeBatch.sent} · Pending{" "}
              {activeBatch.pending + activeBatch.processing} · Failed {activeBatch.failed}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={refreshingBatch}
              onClick={() => handleRefreshBatch(activeBatch.batchId)}
              className="min-h-[36px] inline-flex items-center gap-1.5 rounded-full border border-[#D8CEC2] bg-[#FAF8F5] px-3 font-medium text-[#18181B] disabled:opacity-60 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshingBatch ? "animate-spin" : ""}`} />
              Refresh Status
            </button>
            {activeBatch.failed > 0 && (
              <button
                type="button"
                onClick={async () => {
                  const res = await retryEmailBatch(activeBatch.batchId);
                  if (!res.ok) {
                    setNotice({ type: "error", text: res.error ?? "Unable to retry failed jobs." });
                    return;
                  }
                  setNotice({
                    type: "success",
                    text: `Requeued ${res.requeuedCount ?? 0} failed email(s).`,
                  });
                  void handleRefreshBatch(activeBatch.batchId);
                }}
                className="min-h-[36px] rounded-full bg-[#7C2D36] px-3.5 font-medium text-[#FAF8F5] cursor-pointer"
              >
                Retry Failed
              </button>
            )}
          </div>
        </div>
      )}

      {/* Summary Cards */}
      <section className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="rounded-2xl border border-[#E7E2DA] bg-white p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#57534E]">
            Invitations
          </p>
          <p className="mt-1 font-serif text-3xl font-medium text-[#18181B] tabular-nums">
            {stats.total}
          </p>
        </div>
        <div className="rounded-2xl border border-[#E7E2DA] bg-white p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#57534E]">
            Attending
          </p>
          <p className="mt-1 font-serif text-3xl font-medium text-[#166534] tabular-nums">
            {stats.attending}
          </p>
        </div>
        <div className="rounded-2xl border border-[#E7E2DA] bg-white p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#57534E]">
            Pending
          </p>
          <p className="mt-1 font-serif text-3xl font-medium text-[#B8863B] tabular-nums">
            {stats.pending}
          </p>
        </div>
        <div className="rounded-2xl border border-[#E7E2DA] bg-white p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#57534E]">
            Not Attending
          </p>
          <p className="mt-1 font-serif text-3xl font-medium text-[#57534E] tabular-nums">
            {stats.notAttending}
          </p>
        </div>
        <div className="col-span-2 lg:col-span-1 rounded-2xl border border-[#E7E2DA] bg-white p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#57534E]">
            Confirmed Headcount
          </p>
          <p className="mt-1 font-serif text-3xl font-medium text-[#7C2D36] tabular-nums">
            {stats.attendingPeople}
            <span className="text-sm font-sans text-[#57534E]"> / {stats.maxCapacity}</span>
          </p>
        </div>
      </section>

      {/* Filters */}
      <section className="rounded-2xl border border-[#E7E2DA] bg-white p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-center">
        <div className="relative">
          <label htmlFor="guest-search" className="sr-only">
            Search guests
          </label>
          <Search className="w-4 h-4 text-[#78716C] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            id="guest-search"
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by name, email, or phone..."
            className="block w-full h-[42px] rounded-xl border border-[#D8CEC2] bg-[#FAF8F5] pl-10 pr-3 text-sm text-[#18181B] placeholder:text-[#78716C]"
          />
        </div>

        <div className="flex">
          <label htmlFor="guest-rsvp-filter" className="sr-only">
            Filter by RSVP status
          </label>
          <select
            id="guest-rsvp-filter"
            value={rsvpFilter}
            onChange={(e) => setRsvpFilter(e.target.value as RsvpStatus | "ALL")}
            className="w-full h-[42px] rounded-xl border border-[#D8CEC2] bg-[#FAF8F5] px-3 text-sm text-[#18181B] leading-[40px] whitespace-nowrap overflow-hidden text-ellipsis"
          >
            <option value="ALL">All RSVP Statuses</option>
            <option value="ATTENDING">Attending</option>
            <option value="PENDING">Pending</option>
            <option value="NOT_ATTENDING">Not Attending</option>
          </select>
        </div>

        <div className="flex">
          <label htmlFor="guest-event-filter" className="sr-only">
            Filter by invited event
          </label>
          <select
            id="guest-event-filter"
            value={eventFilter}
            onChange={(e) => setEventFilter(e.target.value)}
            className="w-full h-[42px] rounded-xl border border-[#D8CEC2] bg-[#FAF8F5] px-3 text-sm text-[#18181B] leading-[40px] whitespace-nowrap overflow-hidden text-ellipsis"
          >
            <option value="ALL">All Events</option>
            {state.events.map((ev) => (
              <option key={ev.id} value={ev.id}>
                Invited to {ev.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex">
          <label htmlFor="guest-sent-filter" className="sr-only">
            Filter by invitation sent status
          </label>
          <select
            id="guest-sent-filter"
            value={sentFilter}
            onChange={(e) => setSentFilter(e.target.value as "ALL" | "SENT" | "NOT_SENT")}
            className="w-full h-[42px] rounded-xl border border-[#D8CEC2] bg-[#FAF8F5] px-3 text-sm text-[#18181B] leading-[40px] whitespace-nowrap overflow-hidden text-ellipsis"
          >
            <option value="ALL">All Invitations</option>
            <option value="SENT">Invite Sent</option>
            <option value="NOT_SENT">Not Sent Yet</option>
          </select>
        </div>
      </section>

      {/* Guest List */}
      <div className="space-y-3">
        {filteredGuests.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#D8CEC2] bg-white p-10 text-center">
            <Users className="w-8 h-8 text-[#B8863B] mx-auto mb-3" strokeWidth={1.5} />
            <h2 className="font-serif text-2xl font-medium text-[#18181B]">
              No guests match these filters
            </h2>
            <p className="mt-1 text-sm text-[#57534E]">
              Adjust your search or add a new guest household above.
            </p>
          </div>
        ) : (
          filteredGuests.map((guest) => {
            const inviteUrl = `${origin}/invite/${guest.inviteToken ?? ""}`;
            const whatsappUrl = buildWhatsAppShareUrl(
              guest.name,
              state.wedding.title,
              inviteUrl
            );

            return (
              <article
                key={guest.id}
                className="rounded-2xl border border-[#E7E2DA] bg-white p-5 space-y-4"
              >
                <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h2 className="font-serif text-2xl font-medium text-[#18181B]">
                        {guest.name}
                      </h2>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold tabular-nums ${
                          guest.rsvp.status === "ATTENDING"
                            ? "bg-emerald-50 text-[#166534] border border-emerald-200"
                            : guest.rsvp.status === "NOT_ATTENDING"
                            ? "bg-stone-100 text-[#57534E] border border-stone-200"
                            : "bg-amber-50 text-[#854D0E] border border-amber-200"
                        }`}
                      >
                        {RSVP_STATUS_LABELS[guest.rsvp.status]}
                        {guest.rsvp.status === "ATTENDING"
                          ? ` · ${guest.rsvp.attendingCount} of ${guest.maxGuests}`
                          : ` · Max ${guest.maxGuests}`}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#57534E]">
                      <span>{guest.email ? guest.email : "No email (WhatsApp link only)"}</span>
                      {guest.phone && <span className="tabular-nums">{guest.phone}</span>}
                      <span className="tabular-nums">
                        {guest.invitation.sentAt
                          ? `Sent ${formatEventDateLabel(guest.invitation.sentAt)}`
                          : "Invite not sent yet"}
                      </span>
                      {guest.invitation.openedAt && (
                        <span className="text-[#166534] font-medium">Opened invite</span>
                      )}
                      {guest.invitation.reminderCount > 0 && (
                        <span className="tabular-nums">
                          {guest.invitation.reminderCount} reminder(s) sent
                        </span>
                      )}
                    </div>

                    {/* Invited Ceremonies */}
                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      {guest.invitedEventIds.length === 0 ? (
                        <span className="text-xs italic text-[#78716C]">
                          No events selected yet
                        </span>
                      ) : (
                        guest.invitedEventIds.map((evId) => {
                          const ev = eventMap.get(evId);
                          if (!ev) return null;
                          return (
                            <span
                              key={evId}
                              className="rounded-full border border-[#E7E2DA] bg-[#FAF8F5] px-2.5 py-0.5 text-[11px] font-medium text-[#57534E]"
                            >
                              {ev.name}
                            </span>
                          );
                        })
                      )}
                    </div>

                    {guest.notes && (
                      <p className="text-xs text-[#57534E] italic">Note: {guest.notes}</p>
                    )}
                  </div>

                  {/* Guest Actions */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={busyGuestId === guest.id}
                      onClick={async () => {
                        setBusyGuestId(guest.id);
                        try {
                          const res = await sendSingleInvite(guest.id);
                          setNotice(
                            res.ok
                              ? { type: "success", text: `Invitation emailed to ${guest.name}.` }
                              : { type: "error", text: res.error ?? "Unable to send email." }
                          );
                        } finally {
                          setBusyGuestId(null);
                        }
                      }}
                      className="min-h-[38px] inline-flex items-center gap-1.5 rounded-full border border-[#D8CEC2] bg-[#FAF8F5] hover:bg-[#F3EFE8] disabled:opacity-60 px-3.5 text-xs font-medium text-[#18181B] cursor-pointer"
                    >
                      <Mail className="w-3.5 h-3.5 text-[#7C2D36]" />
                      {busyGuestId === guest.id
                        ? "Working..."
                        : guest.invitation.sentAt
                        ? "Resend Email"
                        : "Send Email"}
                    </button>

                    {guest.rsvp.status === "PENDING" && guest.invitation.sentAt && (
                      <button
                        type="button"
                        disabled={busyGuestId === guest.id}
                        onClick={async () => {
                          setBusyGuestId(guest.id);
                          try {
                            const res = await sendSingleReminder(guest.id);
                            setNotice(
                              res.ok
                                ? { type: "success", text: `Reminder emailed to ${guest.name}.` }
                                : { type: "error", text: res.error ?? "Unable to send reminder." }
                            );
                          } finally {
                            setBusyGuestId(null);
                          }
                        }}
                        className="min-h-[38px] inline-flex items-center gap-1.5 rounded-full border border-[#D8CEC2] bg-[#FAF8F5] hover:bg-[#F3EFE8] disabled:opacity-60 px-3.5 text-xs font-medium text-[#18181B] cursor-pointer"
                      >
                        <BellRing className="w-3.5 h-3.5 text-[#B8863B]" />
                        Remind
                      </button>
                    )}

                    {isAuthenticated ? (
                      <button
                        type="button"
                        disabled={busyGuestId === guest.id}
                        onClick={() => handleOpenInvitationLink(guest, "whatsapp")}
                        className="min-h-[38px] inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 disabled:opacity-60 px-3.5 text-xs font-medium text-[#166534] cursor-pointer"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        Share on WhatsApp
                      </button>
                    ) : (
                      <a
                        href={whatsappUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="min-h-[38px] inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 px-3.5 text-xs font-medium text-[#166534]"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        Share on WhatsApp
                      </a>
                    )}

                    <button
                      type="button"
                      disabled={busyGuestId === guest.id}
                      onClick={() => handleCopyInvite(guest)}
                      className="min-h-[38px] inline-flex items-center gap-1.5 rounded-full border border-[#E7E2DA] bg-white hover:bg-[#FAF8F5] disabled:opacity-60 px-3 text-xs font-medium text-[#57534E] cursor-pointer"
                    >
                      {copiedId === guest.id ? (
                        <Check className="w-3.5 h-3.5 text-[#166534]" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      {copiedId === guest.id ? "Copied" : "Copy Link"}
                    </button>

                    {isAuthenticated ? (
                      <button
                        type="button"
                        disabled={busyGuestId === guest.id}
                        onClick={() => handleOpenInvitationLink(guest, "preview")}
                        className="min-h-[38px] inline-flex items-center gap-1 rounded-full border border-[#E7E2DA] bg-white hover:bg-[#FAF8F5] disabled:opacity-60 px-3 text-xs font-medium text-[#7C2D36] cursor-pointer"
                      >
                        Preview
                        <ExternalLink className="w-3 h-3" />
                      </button>
                    ) : (
                      <Link
                        href={`/invite/${guest.inviteToken ?? ""}`}
                        target="_blank"
                        className="min-h-[38px] inline-flex items-center gap-1 rounded-full border border-[#E7E2DA] bg-white hover:bg-[#FAF8F5] px-3 text-xs font-medium text-[#7C2D36]"
                      >
                        Preview
                        <ExternalLink className="w-3 h-3" />
                      </Link>
                    )}

                    <button
                      type="button"
                      onClick={() => openEditGuest(guest)}
                      aria-label={`Edit ${guest.name}`}
                      className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] hover:bg-[#F3EFE8] text-[#57534E] cursor-pointer"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      disabled={busyGuestId === guest.id}
                      onClick={async () => {
                        setBusyGuestId(guest.id);
                        try {
                          const res = await deleteGuest(guest.id);
                          setNotice(
                            res.ok
                              ? { type: "success", text: `Removed ${guest.name} from guest list.` }
                              : { type: "error", text: res.error ?? "Unable to remove guest." }
                          );
                        } finally {
                          setBusyGuestId(null);
                        }
                      }}
                      aria-label={`Delete ${guest.name}`}
                      className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] hover:bg-red-50 text-[#57534E] hover:text-[#991B1B] disabled:opacity-60 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })
        )}
      </div>

      {/* Add / Edit Guest Modal */}
      {isFormOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="guest-modal-title"
        >
          <div className="w-full max-w-xl rounded-2xl border border-[#E7E2DA] bg-white p-6 shadow-xl my-auto">
            <div className="flex items-center justify-between border-b border-[#E7E2DA] pb-3">
              <h2 id="guest-modal-title" className="font-serif text-2xl font-medium text-[#18181B]">
                {editingGuest ? `Edit ${editingGuest.name}` : "Add Guest Household"}
              </h2>
              <button
                type="button"
                onClick={() => setIsFormOpen(false)}
                aria-label="Close guest dialog"
                className="p-2 rounded-lg text-[#57534E] hover:bg-[#F3EFE8] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveGuest} className="mt-4 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="guest-name" className="block text-xs font-semibold text-[#18181B] mb-1">
                    Guest / Family Name *
                  </label>
                  <input
                    id="guest-name"
                    type="text"
                    value={form.name}
                    onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                    placeholder="e.g. Sharma Family"
                    className="w-full min-h-[44px] rounded-xl border border-[#D8CEC2] bg-[#FAF8F5] px-3.5 text-sm text-[#18181B]"
                  />
                </div>
                <div>
                  <label htmlFor="guest-max" className="block text-xs font-semibold text-[#18181B] mb-1">
                    Max Allowed Guests *
                  </label>
                  <input
                    id="guest-max"
                    type="number"
                    min={1}
                    max={10000}
                    value={form.maxGuests}
                    onChange={(e) => setForm((f) => ({ ...f, maxGuests: e.target.value }))}
                    className="w-full min-h-[44px] rounded-xl border border-[#D8CEC2] bg-[#FAF8F5] px-3.5 text-sm text-[#18181B] tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="guest-email" className="block text-xs font-semibold text-[#18181B] mb-1">
                    Email (optional for WhatsApp-only)
                  </label>
                  <input
                    id="guest-email"
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                    placeholder="family@example.com"
                    className="w-full min-h-[44px] rounded-xl border border-[#D8CEC2] bg-[#FAF8F5] px-3.5 text-sm text-[#18181B]"
                  />
                </div>
                <div>
                  <label htmlFor="guest-phone" className="block text-xs font-semibold text-[#18181B] mb-1">
                    Phone / WhatsApp Number
                  </label>
                  <input
                    id="guest-phone"
                    type="tel"
                    value={form.phone}
                    onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                    placeholder="+91 98200 12345"
                    className="w-full min-h-[44px] rounded-xl border border-[#D8CEC2] bg-[#FAF8F5] px-3.5 text-sm text-[#18181B]"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-xs font-semibold text-[#18181B]">
                    Invited Ceremonies
                  </span>
                  <div className="flex gap-3 text-xs">
                    <button
                      type="button"
                      onClick={() =>
                        setForm((f) => ({
                          ...f,
                          invitedEventIds: state.events.map((ev) => ev.id),
                        }))
                      }
                      className="text-[#7C2D36] font-medium hover:underline cursor-pointer"
                    >
                      Select all
                    </button>
                    <button
                      type="button"
                      onClick={() => setForm((f) => ({ ...f, invitedEventIds: [] }))}
                      className="text-[#57534E] hover:underline cursor-pointer"
                    >
                      Clear
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] p-3">
                  {state.events.map((ev) => {
                    const checked = form.invitedEventIds.includes(ev.id);
                    return (
                      <label
                        key={ev.id}
                        className="flex items-center gap-2 text-xs text-[#18181B] cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleFormEvent(ev.id)}
                          className="h-4 w-4 accent-[#7C2D36]"
                        />
                        <span>{ev.name}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div>
                <label htmlFor="guest-notes" className="block text-xs font-semibold text-[#18181B] mb-1">
                  Family Notes
                </label>
                <input
                  id="guest-notes"
                  type="text"
                  value={form.notes}
                  onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                  placeholder="e.g. Groom's maternal uncle, Mumbai"
                  className="w-full min-h-[44px] rounded-xl border border-[#D8CEC2] bg-[#FAF8F5] px-3.5 text-sm text-[#18181B]"
                />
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
                  className="min-h-[44px] rounded-full border border-[#D8CEC2] bg-white px-5 text-sm font-medium text-[#18181B] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingGuest}
                  className="min-h-[44px] rounded-full bg-[#7C2D36] hover:bg-[#63222A] disabled:opacity-60 px-6 text-sm font-medium text-[#FAF8F5] cursor-pointer"
                >
                  {savingGuest
                    ? "Saving..."
                    : editingGuest
                    ? "Save Guest"
                    : "Add Guest"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CSV Import Modal */}
      {isCsvOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="csv-modal-title"
        >
          <div className="w-full max-w-2xl rounded-2xl border border-[#E7E2DA] bg-white p-6 shadow-xl my-auto space-y-4">
            <div className="flex items-center justify-between border-b border-[#E7E2DA] pb-3">
              <div>
                <h2 id="csv-modal-title" className="font-serif text-2xl font-medium text-[#18181B]">
                  Import Guest List from CSV
                </h2>
                <p className="text-xs text-[#57534E]">
                  Columns supported: Name, Email, Phone, Max Guests (up to 500 rows per import).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsCsvOpen(false)}
                aria-label="Close CSV dialog"
                className="p-2 rounded-lg text-[#57534E] hover:bg-[#F3EFE8] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <label className="min-h-[40px] inline-flex items-center gap-2 rounded-full border border-[#D8CEC2] bg-[#FAF8F5] hover:bg-[#F3EFE8] px-4 text-xs font-medium text-[#18181B] cursor-pointer">
                <Upload className="w-3.5 h-3.5 text-[#7C2D36]" />
                Choose .csv File
                <input
                  type="file"
                  accept=".csv,text/csv"
                  onChange={handleCsvFileUpload}
                  className="sr-only"
                />
              </label>
              <button
                type="button"
                onClick={() => {
                  setCsvText(SAMPLE_CSV);
                  setCsvColumnOverrides({});
                }}
                className="min-h-[40px] rounded-full border border-[#D8CEC2] bg-white hover:bg-[#FAF8F5] px-4 text-xs font-medium text-[#7C2D36] cursor-pointer"
              >
                Load Sample CSV
              </button>
            </div>

            <div>
              <label htmlFor="csv-textarea" className="block text-xs font-semibold text-[#18181B] mb-1">
                CSV Content
              </label>
              <textarea
                id="csv-textarea"
                rows={5}
                value={csvText}
                onChange={(e) => {
                  setCsvText(e.target.value);
                  setCsvColumnOverrides({});
                }}
                placeholder={`Name,Email,Phone,Max Guests\nArjun Mehta,arjun@example.com,+91 98200 12345,3`}
                className="w-full rounded-xl border border-[#D8CEC2] bg-[#FAF8F5] p-3 font-mono text-xs text-[#18181B]"
              />
            </div>

            {csvParsed.headers.length > 0 && (
              <div className="rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] p-3.5 space-y-2.5">
                <span className="block text-xs font-semibold text-[#18181B]">
                  Map CSV Columns
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {(
                    [
                      { key: "nameIdx", label: "Name *", allowSkip: false },
                      { key: "emailIdx", label: "Email", allowSkip: true },
                      { key: "phoneIdx", label: "Phone", allowSkip: true },
                      { key: "maxIdx", label: "Max Guests", allowSkip: true },
                    ] as const
                  ).map(({ key, label, allowSkip }) => (
                    <div key={key}>
                      <label
                        htmlFor={`csv-map-${key}`}
                        className="block text-[11px] font-medium text-[#57534E] mb-1"
                      >
                        {label}
                      </label>
                      <select
                        id={`csv-map-${key}`}
                        value={csvParsed.mapping[key]}
                        onChange={(e) =>
                          setCsvColumnOverrides((prev) => ({
                            ...prev,
                            [key]: Number(e.target.value),
                          }))
                        }
                        className="w-full h-[38px] rounded-xl border border-[#D8CEC2] bg-white pl-2.5 pr-2 text-xs text-[#18181B] leading-[36px] whitespace-nowrap overflow-hidden text-ellipsis"
                      >
                        {allowSkip ? (
                          <option value={-1}>Skip / None</option>
                        ) : (
                          <option value={-1}>Select column...</option>
                        )}
                        {csvParsed.headers.map((header, idx) => (
                          <option key={`${header}-${idx}`} value={idx}>
                            {header || `Column ${idx + 1}`}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div>
              <span className="block text-xs font-semibold text-[#18181B] mb-1.5">
                Assign imported guests to events:
              </span>
              <div className="flex flex-wrap gap-2">
                {state.events.map((ev) => {
                  const checked = csvDefaultEventIds.includes(ev.id);
                  return (
                    <label
                      key={ev.id}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#E7E2DA] bg-[#FAF8F5] px-3 py-1 text-xs cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setCsvDefaultEventIds((prev) =>
                            prev.includes(ev.id)
                              ? prev.filter((id) => id !== ev.id)
                              : [...prev, ev.id]
                          )
                        }
                        className="accent-[#7C2D36]"
                      />
                      <span>{ev.name}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            {csvParsed.headerError && (
              <p role="alert" className="text-xs font-medium text-[#991B1B]">
                {csvParsed.headerError}
              </p>
            )}

            {csvParsed.rows.length > 0 && (
              <div className="max-h-44 overflow-y-auto rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] p-3 space-y-1.5 text-xs">
                {csvParsed.rows.map((row) => (
                  <div
                    key={row.rowNumber}
                    className="flex items-center justify-between gap-2 border-b border-[#E7E2DA]/60 pb-1 last:border-b-0 last:pb-0"
                  >
                    <span className="truncate font-medium text-[#18181B] tabular-nums">
                      Row {row.rowNumber}: {row.name || "(empty)"} · Max {row.maxGuests}
                    </span>
                    {row.error ? (
                      <span className="text-[#991B1B] font-medium shrink-0">{row.error}</span>
                    ) : (
                      <span className="text-[#166534] font-medium shrink-0">Valid</span>
                    )}
                  </div>
                ))}
              </div>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[#E7E2DA]">
              <button
                type="button"
                onClick={() => setIsCsvOpen(false)}
                className="min-h-[44px] rounded-full border border-[#D8CEC2] bg-white px-5 text-sm font-medium text-[#18181B] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={
                  importingCsv ||
                  Boolean(csvParsed.headerError) ||
                  csvParsed.rows.filter((r) => !r.error).length === 0
                }
                onClick={handleConfirmCsvImport}
                className="min-h-[44px] rounded-full bg-[#7C2D36] hover:bg-[#63222A] disabled:opacity-50 px-6 text-sm font-medium text-[#FAF8F5] cursor-pointer"
              >
                {importingCsv
                  ? "Importing..."
                  : `Import ${csvParsed.rows.filter((r) => !r.error).length} Valid Guest(s)`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
