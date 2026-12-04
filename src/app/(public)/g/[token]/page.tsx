"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Camera, Check, Lock, Upload } from "lucide-react";
import { useWorkspace } from "@/lib/workspace/store";
import {
  createPhotoRecord,
  formatCoupleInitials,
  readImageFileAsDataUrl,
} from "@/lib/workspace/helpers";
import { createInitialWorkspaceState } from "@/lib/workspace/seed";
import { JharokhaMonogram } from "@/components/landing/ArchMotif";

export default function GuestPublicGalleryPage() {
  const params = useParams<{ token: string }>();
  const { state, uploadPhoto } = useWorkspace();
  const demoSeed = useMemo(() => createInitialWorkspaceState(), []);
  const isLiveMatch = params.token === state.wedding.gallery.shareToken;
  const isDemoFallback = !isLiveMatch && params.token === demoSeed.wedding.gallery.shareToken;

  const wedding = isDemoFallback ? demoSeed.wedding : state.wedding;
  const events = isDemoFallback ? demoSeed.events : state.events;
  const [demoExtraPhotos, setDemoExtraPhotos] = useState<typeof demoSeed.photos>([]);
  const photos = isDemoFallback ? [...demoExtraPhotos, ...demoSeed.photos] : state.photos;
  const coupleInitials = formatCoupleInitials(wedding.groomName, wedding.brideName);

  const [albumFilter, setAlbumFilter] = useState<string>("ALL");
  const [guestName, setGuestName] = useState("");
  const [caption, setCaption] = useState("");
  const [uploadAlbumId, setUploadAlbumId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const eventMap = useMemo(
    () => new Map(events.map((ev) => [ev.id, ev])),
    [events]
  );

  const filteredPhotos = useMemo(() => {
    if (albumFilter === "ALL") return photos;
    if (albumFilter === "OTHER") return photos.filter((p) => p.albumEventId === null);
    return photos.filter((p) => p.albumEventId === albumFilter);
  }, [photos, albumFilter]);

  if (!isLiveMatch && !isDemoFallback) {
    return (
      <main className="min-h-screen bg-[#FAF8F5] flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-2xl border border-[#E7E2DA] bg-white p-8 text-center space-y-4">
          <JharokhaMonogram initials="M & M" />
          <h1 className="font-serif text-3xl font-medium text-[#18181B]">
            Gallery link not found
          </h1>
          <p className="text-sm text-[#57534E]">
            Please scan the QR card at the wedding venue or ask the family for the shared photo link.
          </p>
        </div>
      </main>
    );
  }

  if (!wedding.gallery.isEnabled) {
    return (
      <main className="min-h-screen bg-[#FAF8F5] flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-2xl border border-[#E7E2DA] bg-white p-8 text-center space-y-4">
          <Lock className="w-8 h-8 text-[#7C2D36] mx-auto" />
          <h1 className="font-serif text-3xl font-medium text-[#18181B]">
            Shared Gallery Paused
          </h1>
          <p className="text-sm text-[#57534E]">
            {wedding.title}&apos;s family has temporarily turned off access to the shared gallery.
          </p>
        </div>
      </main>
    );
  }

  const handleGuestUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError(null);
    setSuccessMsg(null);

    const readResult = await readImageFileAsDataUrl(file);
    if (!readResult.ok) {
      setError(readResult.error);
      return;
    }

    if (isDemoFallback) {
      const demoPhoto = createPhotoRecord({
        title: caption,
        albumEventId: uploadAlbumId || null,
        uploadedByType: "GUEST",
        uploadedByLabel: guestName.trim() || "Wedding Guest",
        file,
        dataUrl: readResult.dataUrl,
        paletteIndex: photos.length,
      });
      setDemoExtraPhotos((prev) => [demoPhoto, ...prev]);
      setCaption("");
      setSuccessMsg("Your photo is now live in the couple's wedding gallery.");
      return;
    }

    const res = uploadPhoto({
      title: caption.trim() || file.name.replace(/\.[^.]+$/, ""),
      albumEventId: uploadAlbumId || null,
      uploadedByType: "GUEST",
      uploadedByLabel: guestName.trim() || "Wedding Guest",
      file,
      dataUrl: readResult.dataUrl,
    });

    if (!res.ok) {
      setError(res.error ?? "Unable to upload photo.");
    } else {
      setCaption("");
      setSuccessMsg("Your photo is now live in the couple's wedding gallery.");
    }
  };

  return (
    <main className="min-h-screen bg-[#FAF8F5] py-8 px-4 sm:px-6 text-[#18181B]">
      <div className="max-w-4xl mx-auto space-y-8">
        <header className="text-center space-y-3">
          <div className="flex justify-center">
            <JharokhaMonogram initials={coupleInitials} />
          </div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#7C2D36]">
            Shared Wedding Photo Album
          </p>
          <h1 className="font-serif text-4xl font-medium text-[#18181B]">
            {wedding.title}
          </h1>
          <p className="text-sm text-[#57534E] max-w-lg mx-auto">
            Browse ceremony highlights and add photos you captured at the wedding. No account required.
          </p>
        </header>

        {/* Guest Upload Section */}
        {wedding.gallery.guestUploadEnabled ? (
          <section className="rounded-2xl border border-[#B8863B]/45 bg-white p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Camera className="w-4 h-4 text-[#7C2D36]" />
              <h2 className="font-serif text-2xl font-medium text-[#18181B]">
                Share a Photo with the Couple
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
              <div>
                <label htmlFor="guest-uploader-name" className="block text-xs font-semibold text-[#18181B] mb-1.5">
                  Your Name (optional)
                </label>
                <input
                  id="guest-uploader-name"
                  type="text"
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  placeholder="e.g. Meera Mausi"
                  className="w-full h-[44px] rounded-xl border border-[#D8CEC2] bg-[#FAF8F5] px-3.5 text-sm text-[#18181B] focus-visible:outline-none focus-visible:border-[#7C2D36] focus-visible:ring-[3px] focus-visible:ring-[#7C2D36]/20"
                />
              </div>
              <div>
                <label htmlFor="guest-photo-album" className="block text-xs font-semibold text-[#18181B] mb-1.5">
                  Ceremony Album
                </label>
                <select
                  id="guest-photo-album"
                  value={uploadAlbumId}
                  onChange={(e) => setUploadAlbumId(e.target.value)}
                  className="w-full h-[44px] rounded-xl border border-[#D8CEC2] bg-[#FAF8F5] px-3 text-sm text-[#18181B] leading-[42px] whitespace-nowrap overflow-hidden text-ellipsis focus-visible:outline-none focus-visible:border-[#7C2D36] focus-visible:ring-[3px] focus-visible:ring-[#7C2D36]/20 cursor-pointer"
                >
                  <option value="">Other / Wedding Memories</option>
                  {events.map((ev) => (
                    <option key={ev.id} value={ev.id}>
                      {ev.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="guest-photo-caption" className="block text-xs font-semibold text-[#18181B] mb-1.5">
                  Caption (optional)
                </label>
                <input
                  id="guest-photo-caption"
                  type="text"
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  placeholder="e.g. Baraat arrival!"
                  className="w-full h-[44px] rounded-xl border border-[#D8CEC2] bg-[#FAF8F5] px-3.5 text-sm text-[#18181B] focus-visible:outline-none focus-visible:border-[#7C2D36] focus-visible:ring-[3px] focus-visible:ring-[#7C2D36]/20"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <p className="text-[11px] text-[#57534E]">
                Images only (JPEG, PNG, HEIC, WebP) up to 15 MB.
              </p>
              <label className="min-h-[46px] inline-flex items-center justify-center gap-2 rounded-full bg-[#7C2D36] hover:bg-[#63222A] px-6 text-sm font-medium text-[#FAF8F5] cursor-pointer">
                <Upload className="w-4 h-4" />
                Choose & Upload Photo
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/heic,image/heif,image/webp"
                  onChange={handleGuestUpload}
                  className="sr-only"
                />
              </label>
            </div>

            {error && (
              <p role="alert" className="text-[13px] font-medium text-[#991B1B]">
                {error}
              </p>
            )}
            {successMsg && (
              <p role="status" className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#166534]">
                <Check className="w-4 h-4" />
                {successMsg}
              </p>
            )}
          </section>
        ) : (
          <div className="rounded-xl border border-[#E7E2DA] bg-white px-4 py-3 text-xs text-[#57534E] text-center">
            Guest photo uploads are currently closed; browsing mode is active.
          </div>
        )}

        {/* Album Filter */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setAlbumFilter("ALL")}
            className={`rounded-full px-3.5 py-1.5 text-xs font-medium cursor-pointer ${
              albumFilter === "ALL"
                ? "bg-[#7C2D36] text-white"
                : "bg-white border border-[#E7E2DA] text-[#57534E]"
            }`}
          >
            All Photos ({photos.length})
          </button>
          {events.map((ev) => (
            <button
              key={ev.id}
              type="button"
              onClick={() => setAlbumFilter(ev.id)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium cursor-pointer ${
                albumFilter === ev.id
                  ? "bg-[#7C2D36] text-white"
                  : "bg-white border border-[#E7E2DA] text-[#57534E]"
              }`}
            >
              {ev.name}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setAlbumFilter("OTHER")}
            className={`rounded-full px-3.5 py-1.5 text-xs font-medium cursor-pointer ${
              albumFilter === "OTHER"
                ? "bg-[#7C2D36] text-white"
                : "bg-white border border-[#E7E2DA] text-[#57534E]"
            }`}
          >
            Other / Wedding Memories
          </button>
        </div>

        {/* Read-only Guest Photo Grid (no delete/bulk download per PRD 9.20) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredPhotos.map((photo) => {
            const albumName = photo.albumEventId
              ? eventMap.get(photo.albumEventId)?.name ?? "Ceremony"
              : "Other / Wedding Memories";

            return (
              <article
                key={photo.id}
                className="rounded-2xl border border-[#E7E2DA] bg-white overflow-hidden"
              >
                {photo.dataUrl ? (
                  <div className="aspect-[4/3] bg-[#FAF8F5]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={photo.dataUrl}
                      alt={photo.title}
                      className="w-full h-full object-cover"
                    />
                  </div>
                ) : (
                  <div
                    className="aspect-[4/3] p-5 flex flex-col justify-between"
                    style={{
                      backgroundColor: photo.toneBg,
                      color: photo.toneInk,
                    }}
                  >
                    <span className="inline-flex self-start rounded-full border border-current/25 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider">
                      {albumName}
                    </span>
                    <p className="font-serif text-xl font-medium leading-snug">
                      {photo.title}
                    </p>
                  </div>
                )}

                <div className="p-4">
                  <p className="text-sm font-semibold text-[#18181B]">{photo.title}</p>
                  <p className="text-xs text-[#57534E]">
                    {albumName} · shared by {photo.uploadedByLabel}
                  </p>
                </div>
              </article>
            );
          })}
        </div>

        <footer className="text-center text-xs text-[#57534E] pb-6">
          <Link href={`/w/${wedding.website.slug}`} className="text-[#7C2D36] font-medium hover:underline">
            Return to {wedding.title}&apos;s Wedding Website
          </Link>
        </footer>
      </div>
    </main>
  );
}
