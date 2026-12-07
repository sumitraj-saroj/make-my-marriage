"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Check,
  Crown,
  Globe,
  ImagePlus,
  Images,
  Radio,
  ShieldAlert,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { useWorkspace } from "@/lib/workspace/store";
import { COMMON_TIMEZONES } from "@/lib/workspace/labels";
import { formatEventDateLabel } from "@/lib/workspace/helpers";
import type { MemberRole, WeddingMember } from "@/types/wedding";

export default function SettingsPage() {
  const router = useRouter();
  const {
    state,
    activeMember,
    isAuthenticated,
    updateWeddingDetails,
    uploadWeddingCoverPhoto,
    removeWeddingCoverPhoto,
    inviteMember,
    revokeMemberInvite,
    updateMemberRole,
    removeMember,
  } = useWorkspace();
  const { wedding, members, memberInvites } = state;

  const isAdmin = activeMember.role === "ADMIN";

  const [details, setDetails] = useState({
    brideName: wedding.brideName,
    groomName: wedding.groomName,
    title: wedding.title,
    weddingDate: wedding.weddingDate,
    timeZone: wedding.timeZone,
    city: wedding.location.city,
    state: wedding.location.state,
    formattedAddress: wedding.location.formattedAddress,
    description: wedding.description,
    coverDataUrl: wedding.coverDataUrl,
  });
  const [coverError, setCoverError] = useState<string | null>(null);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [detailsError, setDetailsError] = useState<string | null>(null);
  const [detailsSaved, setDetailsSaved] = useState(false);
  const [savingDetails, setSavingDetails] = useState(false);

  useEffect(() => {
    setDetails({
      brideName: wedding.brideName,
      groomName: wedding.groomName,
      title: wedding.title,
      weddingDate: wedding.weddingDate,
      timeZone: wedding.timeZone,
      city: wedding.location.city,
      state: wedding.location.state,
      formattedAddress: wedding.location.formattedAddress,
      description: wedding.description,
      coverDataUrl: wedding.coverDataUrl,
    });
  }, [wedding]);

  const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setCoverError(null);
    setUploadingCover(true);
    try {
      const res = await uploadWeddingCoverPhoto(file);
      if (!res.ok) {
        setCoverError(res.error ?? "Unable to upload cover photo.");
        return;
      }
    } finally {
      setUploadingCover(false);
    }
  };

  const handleRemoveCover = async () => {
    setCoverError(null);
    setUploadingCover(true);
    try {
      const res = await removeWeddingCoverPhoto();
      if (!res.ok) {
        setCoverError(res.error ?? "Unable to remove cover photo.");
      }
    } finally {
      setUploadingCover(false);
    }
  };

  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<MemberRole>("MANAGER");
  const [invitingMember, setInvitingMember] = useState(false);
  const [busyMemberId, setBusyMemberId] = useState<string | null>(null);
  const [busyInviteId, setBusyInviteId] = useState<string | null>(null);
  const [removeMemberTarget, setRemoveMemberTarget] = useState<WeddingMember | null>(null);
  const [memberNotice, setMemberNotice] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const handleSaveDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingDetails) return;
    setDetailsError(null);
    setSavingDetails(true);
    const res = await updateWeddingDetails({
      brideName: details.brideName.trim() || wedding.brideName,
      groomName: details.groomName.trim() || wedding.groomName,
      title: details.title.trim() || `${details.groomName} & ${details.brideName}`,
      weddingDate: details.weddingDate || wedding.weddingDate,
      timeZone: details.timeZone,
      city: details.city.trim(),
      state: details.state.trim(),
      formattedAddress:
        details.formattedAddress.trim() ||
        [details.city.trim(), details.state.trim()].filter(Boolean).join(", ") ||
        wedding.location.formattedAddress,
      description: details.description.trim(),
      coverDataUrl: details.coverDataUrl,
    });
    setSavingDetails(false);
    if (!res.ok) {
      setDetailsError(res.error ?? "Unable to save wedding profile.");
      return;
    }
    setDetailsSaved(true);
    window.setTimeout(() => setDetailsSaved(false), 2500);
  };

  const handleInviteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (invitingMember) return;
    setMemberNotice(null);
    setInvitingMember(true);
    const res = await inviteMember(inviteEmail, inviteRole);
    setInvitingMember(false);
    if (!res.ok) {
      setMemberNotice({ type: "error", text: res.error ?? "Unable to send invite." });
      return;
    }
    setMemberNotice({
      type: "success",
      text: `Invited ${inviteEmail.trim()} as Wedding ${
        inviteRole === "ADMIN" ? "Admin" : "Manager"
      }.`,
    });
    setInviteEmail("");
  };

  const pendingInvites = memberInvites.filter((inv) => inv.status === "PENDING");

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#7C2D36]">
          Workspace & Family Access
        </p>
        <h1 className="mt-1 font-serif text-3xl md:text-4xl font-medium text-[#18181B]">
          Wedding Settings
        </h1>
        <p className="mt-1 text-sm text-[#57534E]">
          Update couple details, ceremony date, and manage which family members can collaborate.
        </p>
      </div>

      {/* Quick Feature Links */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Link
          href="/website"
          className="rounded-2xl border border-[#E7E2DA] bg-white hover:border-[#7C2D36]/40 p-4 flex items-center gap-3 transition-colors"
        >
          <Globe className="w-5 h-5 text-[#7C2D36] shrink-0" />
          <div>
            <p className="text-sm font-semibold text-[#18181B]">Website & Theme</p>
            <p className="text-xs text-[#57534E]">
              {wedding.website.isPublished ? "Published" : "Draft"} · /w/{wedding.website.slug}
            </p>
          </div>
        </Link>
        <Link
          href="/photos"
          className="rounded-2xl border border-[#E7E2DA] bg-white hover:border-[#7C2D36]/40 p-4 flex items-center gap-3 transition-colors"
        >
          <Images className="w-5 h-5 text-[#B8863B] shrink-0" />
          <div>
            <p className="text-sm font-semibold text-[#18181B]">Gallery & QR</p>
            <p className="text-xs text-[#57534E]">
              {wedding.gallery.isEnabled ? "Enabled" : "Disabled"} ·{" "}
              {wedding.gallery.guestUploadEnabled ? "Guest uploads on" : "View only"}
            </p>
          </div>
        </Link>
        <Link
          href="/livestream"
          className="rounded-2xl border border-[#E7E2DA] bg-white hover:border-[#7C2D36]/40 p-4 flex items-center gap-3 transition-colors"
        >
          <Radio className="w-5 h-5 text-[#7C2D36] shrink-0" />
          <div>
            <p className="text-sm font-semibold text-[#18181B]">Livestream</p>
            <p className="text-xs text-[#57534E]">
              {wedding.livestream.videoId ? "YouTube embed active" : "Not linked yet"}
            </p>
          </div>
        </Link>
      </div>

      {/* Wedding Details Form */}
      <form
        onSubmit={handleSaveDetails}
        className="rounded-2xl border border-[#E7E2DA] bg-white p-6 space-y-5"
      >
        <div className="flex items-center justify-between border-b border-[#E7E2DA] pb-3">
          <h2 className="font-serif text-2xl font-medium text-[#18181B]">
            Wedding Profile
          </h2>
          {detailsSaved && (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-[#166534]">
              <Check className="w-4 h-4" />
              Saved changes
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label htmlFor="set-groom" className="block text-xs font-semibold text-[#18181B] mb-1">
              Groom Name
            </label>
            <input
              id="set-groom"
              type="text"
              value={details.groomName}
              onChange={(e) => setDetails((d) => ({ ...d, groomName: e.target.value }))}
              className="w-full min-h-[44px] rounded-xl border border-[#D8CEC2] bg-[#FAF8F5] px-3.5 text-sm text-[#18181B]"
            />
          </div>
          <div>
            <label htmlFor="set-bride" className="block text-xs font-semibold text-[#18181B] mb-1">
              Bride Name
            </label>
            <input
              id="set-bride"
              type="text"
              value={details.brideName}
              onChange={(e) => setDetails((d) => ({ ...d, brideName: e.target.value }))}
              className="w-full min-h-[44px] rounded-xl border border-[#D8CEC2] bg-[#FAF8F5] px-3.5 text-sm text-[#18181B]"
            />
          </div>
          <div>
            <label htmlFor="set-title" className="block text-xs font-semibold text-[#18181B] mb-1">
              Wedding Title
            </label>
            <input
              id="set-title"
              type="text"
              value={details.title}
              onChange={(e) => setDetails((d) => ({ ...d, title: e.target.value }))}
              className="w-full min-h-[44px] rounded-xl border border-[#D8CEC2] bg-[#FAF8F5] px-3.5 text-sm text-[#18181B]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label htmlFor="set-date" className="block text-xs font-semibold text-[#18181B] mb-1">
              Wedding Date
            </label>
            <input
              id="set-date"
              type="date"
              value={details.weddingDate}
              onChange={(e) => setDetails((d) => ({ ...d, weddingDate: e.target.value }))}
              className="w-full min-h-[44px] rounded-xl border border-[#D8CEC2] bg-[#FAF8F5] px-3.5 text-sm text-[#18181B]"
            />
          </div>
          <div>
            <label htmlFor="set-tz" className="block text-xs font-semibold text-[#18181B] mb-1">
              Time Zone
            </label>
            <select
              id="set-tz"
              value={details.timeZone}
              onChange={(e) => setDetails((d) => ({ ...d, timeZone: e.target.value }))}
              className="w-full h-[44px] rounded-xl border border-[#D8CEC2] bg-[#FAF8F5] px-3 text-sm text-[#18181B] leading-[42px] whitespace-nowrap overflow-hidden text-ellipsis"
            >
              {COMMON_TIMEZONES.map((tz) => (
                <option key={tz} value={tz}>
                  {tz}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="set-address" className="block text-xs font-semibold text-[#18181B] mb-1">
              Display Location
            </label>
            <input
              id="set-address"
              type="text"
              value={details.formattedAddress}
              onChange={(e) => setDetails((d) => ({ ...d, formattedAddress: e.target.value }))}
              className="w-full min-h-[44px] rounded-xl border border-[#D8CEC2] bg-[#FAF8F5] px-3.5 text-sm text-[#18181B]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="set-city" className="block text-xs font-semibold text-[#18181B] mb-1">
              City
            </label>
            <input
              id="set-city"
              type="text"
              value={details.city}
              onChange={(e) => setDetails((d) => ({ ...d, city: e.target.value }))}
              className="w-full min-h-[44px] rounded-xl border border-[#D8CEC2] bg-[#FAF8F5] px-3.5 text-sm text-[#18181B]"
            />
          </div>
          <div>
            <label htmlFor="set-state" className="block text-xs font-semibold text-[#18181B] mb-1">
              State
            </label>
            <input
              id="set-state"
              type="text"
              value={details.state}
              onChange={(e) => setDetails((d) => ({ ...d, state: e.target.value }))}
              className="w-full min-h-[44px] rounded-xl border border-[#D8CEC2] bg-[#FAF8F5] px-3.5 text-sm text-[#18181B]"
            />
          </div>
        </div>

        <div className="space-y-2">
          <span className="block text-xs font-semibold text-[#18181B]">
            Wedding Cover Photo (shown on public website)
          </span>
          <div className="flex flex-wrap items-center gap-3">
            <label className="min-h-[40px] inline-flex items-center gap-2 rounded-full border border-[#D8CEC2] bg-[#FAF8F5] hover:bg-[#F3EFE8] px-4 text-xs font-medium text-[#18181B] cursor-pointer">
              <ImagePlus className="w-4 h-4 text-[#7C2D36]" />
              {uploadingCover
                ? "Uploading..."
                : details.coverDataUrl
                  ? "Replace Cover Photo"
                  : "Upload Cover Photo"}
              <input
                type="file"
                disabled={uploadingCover}
                accept="image/jpeg,image/png,image/heic,image/heif,image/webp"
                onChange={handleCoverUpload}
                className="sr-only"
              />
            </label>
            {details.coverDataUrl && (
              <button
                type="button"
                disabled={uploadingCover}
                onClick={handleRemoveCover}
                className="min-h-[40px] inline-flex items-center gap-1.5 rounded-full border border-[#E7E2DA] bg-white hover:bg-red-50 px-3.5 text-xs font-medium text-[#991B1B] cursor-pointer disabled:opacity-50"
              >
                <X className="w-3.5 h-3.5" />
                Remove Cover
              </button>
            )}
          </div>
          {coverError && (
            <p role="alert" className="text-xs font-medium text-[#991B1B]">
              {coverError}
            </p>
          )}
          {details.coverDataUrl && (
            <div className="mt-2 overflow-hidden rounded-xl border border-[#E7E2DA] max-w-md aspect-[16/9]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={details.coverDataUrl}
                alt={`${details.title} wedding cover preview`}
                className="w-full h-full object-cover"
              />
            </div>
          )}
        </div>

        <div>
          <label htmlFor="set-desc" className="block text-xs font-semibold text-[#18181B] mb-1">
            About the Wedding
          </label>
          <textarea
            id="set-desc"
            rows={2}
            value={details.description}
            onChange={(e) => setDetails((d) => ({ ...d, description: e.target.value }))}
            className="w-full rounded-xl border border-[#D8CEC2] bg-[#FAF8F5] p-3 text-sm text-[#18181B]"
          />
        </div>

        {detailsError && (
          <p role="alert" className="text-xs font-medium text-[#991B1B]">
            {detailsError}
          </p>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={savingDetails}
            className="min-h-[44px] rounded-full bg-[#7C2D36] hover:bg-[#63222A] disabled:opacity-60 px-6 text-sm font-medium text-[#FAF8F5] cursor-pointer"
          >
            {savingDetails ? "Saving..." : "Save Wedding Profile"}
          </button>
        </div>
      </form>

      {/* Wedding Members Management (Admin-only mutations per PRD 9.3) */}
      <section className="rounded-2xl border border-[#E7E2DA] bg-white p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-[#E7E2DA] pb-3">
          <div className="flex items-center gap-2">
            <Users className="w-5 h-5 text-[#7C2D36]" />
            <div>
              <h2 className="font-serif text-2xl font-medium text-[#18181B]">
                Wedding Members & Roles
              </h2>
              <p className="text-xs text-[#57534E]">
                Admins manage family access. Managers can plan events, tasks, guests, vendors, expenses, and photos.
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D8CEC2] bg-[#FAF8F5] px-3 py-1 text-xs font-medium text-[#18181B]">
            <Crown className="w-3.5 h-3.5 text-[#B8863B]" />
            Signed in as {activeMember.name} ({activeMember.role})
          </span>
        </div>

        {!isAdmin ? (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 flex items-start gap-3 text-xs text-[#78350F]">
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
            <p>
              <strong>Admin Access Required:</strong> Wedding Managers cannot view or manage Wedding Member invitations and roles.{" "}
              {isAuthenticated
                ? "Ask a Wedding Admin in your family if you need collaborator access updated."
                : "Switch to an Admin account in the sidebar to manage family access."}
            </p>
          </div>
        ) : (
          <>
            {memberNotice && (
              <div
                role="status"
                aria-live="polite"
                className={`rounded-xl border px-4 py-3 text-xs font-medium ${
                  memberNotice.type === "error"
                    ? "border-red-200 bg-red-50 text-[#991B1B]"
                    : "border-[#B8863B]/45 bg-[#FAF8F5] text-[#18181B]"
                }`}
              >
                {memberNotice.text}
              </div>
            )}

            {/* Invite Member Form (Admin only) */}
            <form
              onSubmit={handleInviteSubmit}
              className="rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] p-4 grid grid-cols-1 sm:grid-cols-12 gap-3 sm:items-end"
            >
              <div className="sm:col-span-12 lg:col-span-5 min-w-0">
                <label htmlFor="invite-email" className="block text-xs font-semibold text-[#18181B] mb-1">
                  Invite Family Member by Email
                </label>
                <input
                  id="invite-email"
                  type="email"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="relative@example.com"
                  className="w-full min-h-[42px] rounded-xl border border-[#D8CEC2] bg-white px-3.5 text-sm text-[#18181B]"
                />
              </div>
              <div className="sm:col-span-6 lg:col-span-4 min-w-0">
                <label htmlFor="invite-role" className="block text-xs font-semibold text-[#18181B] mb-1">
                  Role
                </label>
                <div className="flex">
                  <select
                    id="invite-role"
                    value={inviteRole}
                    onChange={(e) => setInviteRole(e.target.value as MemberRole)}
                    className="w-full h-[42px] rounded-xl border border-[#D8CEC2] bg-white px-3 pr-2 text-sm text-[#18181B] leading-[40px] whitespace-nowrap overflow-hidden text-ellipsis"
                  >
                    <option value="MANAGER">Wedding Manager</option>
                    <option value="ADMIN">Wedding Admin</option>
                  </select>
                </div>
              </div>
              <button
                type="submit"
                disabled={invitingMember}
                className="sm:col-span-6 lg:col-span-3 min-h-[42px] w-full whitespace-nowrap inline-flex items-center justify-center gap-1.5 rounded-full bg-[#7C2D36] hover:bg-[#63222A] disabled:opacity-60 px-4 text-xs font-medium text-[#FAF8F5] cursor-pointer"
              >
                <UserPlus className="w-3.5 h-3.5 shrink-0" />
                {invitingMember ? "Sending..." : "Send Invite"}
              </button>
            </form>

            {/* Active Members List */}
            <div className="space-y-2.5">
              {members.map((m) => (
                <div
                  key={m.id}
                  className="rounded-xl border border-[#E7E2DA] bg-white px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold text-[#18181B]">{m.name}</p>
                      <span className="rounded-full bg-[#F3EFE8] px-2.5 py-0.5 text-[11px] font-medium text-[#57534E]">
                        {m.relation}
                      </span>
                      {m.role === "ADMIN" && (
                        <span className="rounded-full border border-[#B8863B]/45 bg-[#FAF8F5] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#7C2D36]">
                          Admin
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#57534E] tabular-nums">
                      {m.email} · Joined {formatEventDateLabel(m.joinedAt)}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <select
                      aria-label={`Role for ${m.name}`}
                      value={m.role}
                      disabled={busyMemberId === m.id}
                      onChange={async (e) => {
                        const nextRole = e.target.value as MemberRole;
                        setBusyMemberId(m.id);
                        const res = await updateMemberRole(m.id, nextRole);
                        setBusyMemberId(null);
                        setMemberNotice(
                          res.ok
                            ? { type: "success", text: `Updated ${m.name}'s role.` }
                            : { type: "error", text: res.error ?? "Cannot update role." }
                        );
                      }}
                      className="h-[38px] rounded-xl border border-[#D8CEC2] bg-[#FAF8F5] pl-3 pr-2 text-xs text-[#18181B] leading-[36px] whitespace-nowrap overflow-hidden text-ellipsis disabled:opacity-60"
                    >
                      <option value="ADMIN">Admin</option>
                      <option value="MANAGER">Manager</option>
                    </select>

                    <button
                      type="button"
                      disabled={busyMemberId === m.id}
                      onClick={() => setRemoveMemberTarget(m)}
                      aria-label={`Remove ${m.name}`}
                      className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] hover:bg-red-50 text-[#57534E] hover:text-[#991B1B] cursor-pointer disabled:opacity-60"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Pending Invites */}
            {pendingInvites.length > 0 && (
              <div className="pt-2 space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#57534E] tabular-nums">
                  Pending Member Invitations ({pendingInvites.length})
                </p>
                {pendingInvites.map((inv) => (
                  <div
                    key={inv.id}
                    className="rounded-xl border border-dashed border-[#D8CEC2] bg-[#FAF8F5] px-4 py-2.5 flex items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <span className="font-medium text-[#18181B]">{inv.email}</span>
                      <span className="text-[#57534E] tabular-nums">
                        {" "}
                        · Invited as {inv.role === "ADMIN" ? "Admin" : "Manager"} on{" "}
                        {formatEventDateLabel(inv.sentAt)}
                      </span>
                    </div>
                    <button
                      type="button"
                      disabled={busyInviteId === inv.id}
                      onClick={async () => {
                        setBusyInviteId(inv.id);
                        const res = await revokeMemberInvite(inv.id);
                        setBusyInviteId(null);
                        setMemberNotice(
                          res.ok
                            ? {
                                type: "success",
                                text: `Revoked pending invite for ${inv.email}.`,
                              }
                            : { type: "error", text: res.error ?? "Unable to revoke invite." }
                        );
                      }}
                      className="font-medium text-[#991B1B] hover:underline cursor-pointer disabled:opacity-60"
                    >
                      {busyInviteId === inv.id ? "Revoking..." : "Revoke"}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </section>

      {removeMemberTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="remove-member-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#E7E2DA] bg-white p-6 shadow-xl">
            <h2 id="remove-member-title" className="font-serif text-2xl font-medium text-[#18181B]">
              Remove {removeMemberTarget.name}?
            </h2>
            <p className="mt-2 text-sm text-[#57534E]">
              {removeMemberTarget.id === activeMember.id && isAuthenticated
                ? "You are removing your own access to this wedding. You will be signed out immediately, and any tasks assigned to you will become Unassigned."
                : "They will immediately lose access to this wedding workspace, and any tasks assigned to them will become Unassigned."}
            </p>
            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={busyMemberId === removeMemberTarget.id}
                onClick={() => setRemoveMemberTarget(null)}
                className="min-h-[44px] rounded-full border border-[#D8CEC2] bg-white px-5 text-sm font-medium text-[#18181B] cursor-pointer disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busyMemberId === removeMemberTarget.id}
                onClick={async () => {
                  const target = removeMemberTarget;
                  setBusyMemberId(target.id);
                  const res = await removeMember(target.id);
                  setBusyMemberId(null);
                  setRemoveMemberTarget(null);
                  if (!res.ok) {
                    setMemberNotice({
                      type: "error",
                      text: res.error ?? "Cannot remove member.",
                    });
                    return;
                  }
                  if (isAuthenticated && target.id === activeMember.id) {
                    router.push("/login");
                    router.refresh();
                    return;
                  }
                  setMemberNotice({
                    type: "success",
                    text: `Removed ${target.name}. Any tasks assigned to them are now Unassigned.`,
                  });
                }}
                className="min-h-[44px] rounded-full bg-[#991B1B] hover:bg-[#7F1D1D] disabled:opacity-60 px-5 text-sm font-medium text-white cursor-pointer"
              >
                {busyMemberId === removeMemberTarget.id ? "Removing..." : "Remove Member"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
