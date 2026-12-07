"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Calendar, Camera, Images, Lock, MapPin, Upload, X } from "lucide-react";
import { JharokhaMonogram } from "@/components/landing/ArchMotif";
import { uploadPublicGalleryPhoto } from "@/lib/storage/upload-client";
import {
  formatCoupleInitials,
  formatEventDateLabel,
  readImageFileAsDataUrl,
} from "@/lib/workspace/helpers";
import { useWorkspace } from "@/lib/workspace/store";
import type { PublicGalleryPayload } from "@/modules/gallery/service";
import type { WeddingPhoto } from "@/types/wedding";

interface Props {
  token: string;
  initialPayload: PublicGalleryPayload;
}

export function PublicGuestGalleryView({ token, initialPayload }: Props) {
  const { state, uploadPhoto } = useWorkspace();
  const isLiveDemoWorkspace =
    initialPayload.isDemo && state.wedding.gallery.shareToken === token;

  const [selectedAlbum, setSelectedAlbum] = useState<string>("ALL");
  const [uploadAlbumId, setUploadAlbumId] = useState<string>("");
  const [uploadTitle, setUploadTitle] = useState("");
  const [guestLabel, setGuestLabel] = useState("");
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadSuccess, setUploadSuccess] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  const [remoteItems, setRemoteItems] = useState<WeddingPhoto[]>(initialPayload.items);
  const [remoteTotal, setRemoteTotal] = useState<number>(initialPayload.total);
  const [remoteNextCursor, setRemoteNextCursor] = useState<string | null>(
    initialPayload.nextCursor
  );
  const [loadingFilter, setLoadingFilter] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [lightboxPhoto, setLightboxPhoto] = useState<WeddingPhoto | null>(null);

  const weddingInfo = useMemo(() => {
    if (isLiveDemoWorkspace) {
      return {
        title: state.wedding.title,
        coupleInitials: formatCoupleInitials(
          state.wedding.groomName,
          state.wedding.brideName
        ),
        weddingDate: state.wedding.weddingDate,
        timeZone: state.wedding.timeZone,
        location: state.wedding.location.formattedAddress,
      };
    }
    return initialPayload.wedding;
  }, [initialPayload.wedding, isLiveDemoWorkspace, state.wedding]);

  const events = useMemo(() => {
    if (isLiveDemoWorkspace) {
      return state.events.map((ev) => ({ id: ev.id, name: ev.name }));
    }
    return initialPayload.events;
  }, [initialPayload.events, isLiveDemoWorkspace, state.events]);

  const eventMap = useMemo(
    () => new Map(events.map((ev) => [ev.id, ev.name])),
    [events]
  );

  const galleryEnabled = isLiveDemoWorkspace ? state.wedding.gallery.isEnabled : true;
  const guestUploadEnabled = isLiveDemoWorkspace
    ? state.wedding.gallery.guestUploadEnabled
    : initialPayload.guestUploadEnabled;

  const visiblePhotos = useMemo(() => {
    if (!isLiveDemoWorkspace) return remoteItems;
    if (selectedAlbum === "ALL") return state.photos;
    if (selectedAlbum === "OTHER") {
      return state.photos.filter((p) => p.albumEventId === null);
    }
    return state.photos.filter((p) => p.albumEventId === selectedAlbum);
  }, [isLiveDemoWorkspace, remoteItems, selectedAlbum, state.photos]);

  const displayTotal = isLiveDemoWorkspace ? visiblePhotos.length : remoteTotal;

  const fetchGalleryPage = async (albumKey: string, cursor?: string) => {
    const params = new URLSearchParams({ limit: "24" });
    if (cursor) {
      params.set("cursor", cursor);
    }
    if (albumKey === "OTHER") {
      params.set("albumEventId", "other");
    } else if (albumKey !== "ALL") {
      params.set("albumEventId", albumKey);
    }

    const res = await fetch(
      `/api/public/gallery/${encodeURIComponent(token)}?${params.toString()}`,
      { cache: "no-store" }
    );
    const payload = await res.json().catch(() => null);
    if (!res.ok || !payload?.ok) {
      return {
        ok: false as const,
        error: (payload?.error?.message as string) || "Unable to load album photos.",
      };
    }

    return {
      ok: true as const,
      items: payload.data.items as WeddingPhoto[],
      total: payload.data.total as number,
      nextCursor: (payload.data.nextCursor as string | null) ?? null,
    };
  };

  const handleAlbumChange = async (albumKey: string) => {
    setSelectedAlbum(albumKey);
    if (isLiveDemoWorkspace) return;

    setLoadingFilter(true);
    setUploadError(null);
    try {
      const pageRes = await fetchGalleryPage(albumKey);
      if (!pageRes.ok) {
        setUploadError(pageRes.error);
        return;
      }

      setRemoteItems(pageRes.items);
      setRemoteTotal(pageRes.total);
      setRemoteNextCursor(pageRes.nextCursor);
    } catch {
      setUploadError("Unable to load photos right now.");
    } finally {
      setLoadingFilter(false);
    }
  };

  const handleLoadMore = async () => {
    if (isLiveDemoWorkspace || !remoteNextCursor) return;

    setLoadingMore(true);
    setUploadError(null);
    try {
      const pageRes = await fetchGalleryPage(selectedAlbum, remoteNextCursor);
      if (!pageRes.ok) {
        setUploadError(pageRes.error);
        return;
      }

      setRemoteTotal(pageRes.total);
      setRemoteNextCursor(pageRes.nextCursor);
      setRemoteItems((prev) => {
        const seen = new Set(prev.map((item) => item.id));
        const added = pageRes.items.filter((item) => !seen.has(item.id));
        return [...prev, ...added];
      });
    } catch {
      setUploadError("Unable to load more photos.");
    } finally {
      setLoadingMore(false);
    }
  };

  const handleGuestUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files ? Array.from(e.target.files) : [];
    e.target.value = "";
    if (fileList.length === 0) return;

    setUploadError(null);
    setUploadSuccess(null);

    if (!guestUploadEnabled) {
      setUploadError("Guest uploads are currently closed by the couple.");
      return;
    }

    setUploading(true);
    let uploadedCount = 0;

    try {
      for (const file of fileList) {
        if (isLiveDemoWorkspace) {
          const readResult = await readImageFileAsDataUrl(file);
          if (!readResult.ok) {
            setUploadError(readResult.error);
            break;
          }

          const res = await uploadPhoto({
            title: uploadTitle.trim() || file.name.replace(/\.[^.]+$/, ""),
            albumEventId: uploadAlbumId || null,
            uploadedByType: "GUEST",
            uploadedByLabel: guestLabel.trim() || "Wedding Guest",
            file,
            dataUrl: readResult.dataUrl,
          });
          if (!res.ok) {
            setUploadError(res.error ?? "Unable to upload photo.");
            break;
          }
          uploadedCount += 1;
        } else {
          const res = await uploadPublicGalleryPhoto({
            token,
            file,
            albumEventId: uploadAlbumId || null,
          });
          if (!res.ok) {
            setUploadError(res.error);
            break;
          }
          uploadedCount += 1;
          const matchesFilter =
            selectedAlbum === "ALL" ||
            (selectedAlbum === "OTHER" && res.photo.albumEventId === null) ||
            res.photo.albumEventId === selectedAlbum;

          if (matchesFilter) {
            setRemoteTotal((prev) => prev + 1);
            setRemoteItems((prev) => [res.photo, ...prev]);
          }
        }
      }

      if (uploadedCount > 0) {
        setUploadTitle("");
        setUploadSuccess(
          uploadedCount === 1
            ? "Thank you! Your photo is now in the wedding album."
            : `Thank you! ${uploadedCount} photos were added to the wedding album.`
        );
      }
    } finally {
      setUploading(false);
    }
  };

  if (!galleryEnabled) {
    return (
      <main className="min-h-screen bg-[#FAF8F5] flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-2xl border border-[#E7E2DA] bg-white p-8 text-center space-y-4">
          <JharokhaMonogram initials={weddingInfo.coupleInitials} />
          <h1 className="font-serif text-3xl font-medium text-[#18181B]">
            Private gallery paused
          </h1>
          <p className="text-sm text-[#57534E]">
            This private photo gallery is currently paused by the couple.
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

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#18181B]">
      <header className="border-b border-[#E7E2DA] bg-white/95 sticky top-0 z-20 backdrop-blur">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <JharokhaMonogram initials={weddingInfo.coupleInitials} size="sm" />
            <div className="min-w-0">
              <p className="font-serif text-lg sm:text-xl font-semibold text-[#18181B] truncate">
                {weddingInfo.title}
              </p>
              <p className="text-[11px] uppercase tracking-[0.14em] text-[#7C2D36] font-semibold">
                Private Wedding Gallery
              </p>
            </div>
          </div>

          <Link
            href="/"
            className="min-h-[36px] inline-flex items-center rounded-full border border-[#D8CEC2] bg-[#FAF8F5] hover:bg-[#F3EFE8] px-3.5 text-xs font-medium text-[#18181B] shrink-0"
          >
            Make My Marriage
          </Link>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        <section className="rounded-3xl border border-[#E7E2DA] bg-white p-6 sm:p-8 shadow-sm">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7 space-y-3">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-[#B8863B]/45 bg-[#FAF8F5] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.1em] text-[#7C2D36]">
                <Lock className="w-3 h-3" />
                Shared by QR / Invite Link
              </div>
              <h1 className="font-serif text-3xl sm:text-4xl font-medium tracking-[-0.02em] text-[#18181B]">
                Share your favourite wedding moments
              </h1>
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#57534E]">
                <span className="inline-flex items-center gap-1.5 tabular-nums">
                  <Calendar className="w-3.5 h-3.5 text-[#7C2D36]" />
                  {formatEventDateLabel(weddingInfo.weddingDate, weddingInfo.timeZone)}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[#7C2D36]" />
                  {weddingInfo.location}
                </span>
              </div>
              <p className="text-sm text-[#57534E] max-w-xl">
                Browse candid photos uploaded by family and guests, and add your own pictures straight from your phone without creating an account.
              </p>
            </div>

            <div className="lg:col-span-5 rounded-2xl border border-[#E7E2DA] bg-[#FAF8F5] p-5 space-y-3">
              {guestUploadEnabled ? (
                <>
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.08em] text-[#7C2D36]">
                    <Camera className="w-4 h-4" />
                    Add Photos to Album
                  </div>

                  {isLiveDemoWorkspace && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <input
                        type="text"
                        value={guestLabel}
                        onChange={(e) => setGuestLabel(e.target.value)}
                        placeholder="Your name (optional)"
                        className="w-full min-h-[42px] rounded-xl border border-[#D8CEC2] bg-white px-3 text-sm text-[#18181B]"
                      />
                      <input
                        type="text"
                        value={uploadTitle}
                        onChange={(e) => setUploadTitle(e.target.value)}
                        placeholder="Caption (optional)"
                        className="w-full min-h-[42px] rounded-xl border border-[#D8CEC2] bg-white px-3 text-sm text-[#18181B]"
                      />
                    </div>
                  )}

                  <div className="flex">
                    <select
                      aria-label="Choose ceremony album"
                      value={uploadAlbumId}
                      onChange={(e) => setUploadAlbumId(e.target.value)}
                      className="w-full h-[42px] leading-[40px] rounded-xl border border-[#D8CEC2] bg-white pl-3 pr-2 text-sm text-[#18181B] whitespace-nowrap overflow-hidden text-ellipsis"
                    >
                      <option value="">Other / Wedding Memories</option>
                      {events.map((ev) => (
                        <option key={ev.id} value={ev.id}>
                          {ev.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <label className="min-h-[46px] w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#7C2D36] hover:bg-[#63222A] px-5 text-sm font-medium text-[#FAF8F5] shadow-sm cursor-pointer">
                    <Upload className="w-4 h-4" />
                    {uploading ? "Uploading Photos..." : "Upload Wedding Photos"}
                    <input
                      type="file"
                      multiple
                      disabled={uploading}
                      accept="image/jpeg,image/png,image/heic,image/heif,image/webp"
                      onChange={handleGuestUpload}
                      className="sr-only"
                    />
                  </label>
                  <p className="text-[11px] text-[#57534E]">
                    JPEG, PNG, HEIC, HEIF, or WebP up to 15 MB per photo. Videos are not supported.
                  </p>
                </>
              ) : (
                <div className="space-y-2 py-2">
                  <p className="text-sm font-medium text-[#18181B]">
                    Guest photo uploads are paused
                  </p>
                  <p className="text-xs text-[#57534E]">
                    You can still browse all ceremony albums shared by the couple below.
                  </p>
                </div>
              )}

              {uploadError && (
                <p role="alert" className="text-xs font-medium text-[#991B1B]">
                  {uploadError}
                </p>
              )}
              {uploadSuccess && (
                <p className="text-xs font-medium text-[#166534]">{uploadSuccess}</p>
              )}
            </div>
          </div>
        </section>

        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleAlbumChange("ALL")}
                className={`min-h-[38px] rounded-full px-4 text-xs font-medium cursor-pointer ${
                  selectedAlbum === "ALL"
                    ? "bg-[#7C2D36] text-[#FAF8F5]"
                    : "border border-[#E7E2DA] bg-white text-[#57534E] hover:text-[#18181B]"
                }`}
              >
                All Albums
              </button>
              {events.map((ev) => (
                <button
                  key={ev.id}
                  type="button"
                  onClick={() => handleAlbumChange(ev.id)}
                  className={`min-h-[38px] rounded-full px-4 text-xs font-medium cursor-pointer ${
                    selectedAlbum === ev.id
                      ? "bg-[#7C2D36] text-[#FAF8F5]"
                      : "border border-[#E7E2DA] bg-white text-[#57534E] hover:text-[#18181B]"
                  }`}
                >
                  {ev.name}
                </button>
              ))}
              <button
                type="button"
                onClick={() => handleAlbumChange("OTHER")}
                className={`min-h-[38px] rounded-full px-4 text-xs font-medium cursor-pointer ${
                  selectedAlbum === "OTHER"
                    ? "bg-[#7C2D36] text-[#FAF8F5]"
                    : "border border-[#E7E2DA] bg-white text-[#57534E] hover:text-[#18181B]"
                }`}
              >
                Other Memories
              </button>
            </div>

            <span className="text-xs font-medium text-[#57534E] tabular-nums">
              {displayTotal} photo{displayTotal === 1 ? "" : "s"}
            </span>
          </div>

          {loadingFilter ? (
            <div className="rounded-2xl border border-[#E7E2DA] bg-white p-10 text-center text-sm text-[#57534E]">
              Loading album photos...
            </div>
          ) : visiblePhotos.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#D8CEC2] bg-white p-12 text-center space-y-2">
              <Images className="w-8 h-8 text-[#B8863B] mx-auto" />
              <p className="font-serif text-xl font-medium text-[#18181B]">
                No photos in this album yet
              </p>
              <p className="text-sm text-[#57534E]">
                Be the first guest to capture a celebration memory here.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {visiblePhotos.map((photo) => {
                const albumName = photo.albumEventId
                  ? eventMap.get(photo.albumEventId) ?? "Ceremony"
                  : "Other / Wedding Memories";

                return (
                  <article
                    key={photo.id}
                    className="rounded-2xl border border-[#E7E2DA] bg-white overflow-hidden shadow-xs"
                  >
                    <button
                      type="button"
                      onClick={() => setLightboxPhoto(photo)}
                      className="w-full text-left cursor-pointer focus:outline-none"
                    >
                      {photo.dataUrl ? (
                        <div className="aspect-[4/3] bg-[#F3EFE8]">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={photo.dataUrl}
                            alt={photo.title}
                            className="w-full h-full object-cover"
                          />
                        </div>
                      ) : (
                        <div
                          className="aspect-[4/3] p-5 flex flex-col justify-between border-b"
                          style={{
                            backgroundColor: photo.toneBg,
                            borderColor: photo.toneBorder,
                            color: photo.toneInk,
                          }}
                        >
                          <span className="inline-flex self-start rounded-full border border-current/25 bg-white/75 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.08em]">
                            {albumName}
                          </span>
                          <div>
                            <p className="font-serif text-xl font-medium leading-snug">
                              {photo.title}
                            </p>
                            <p className="mt-1 text-xs opacity-80">
                              Shared by {photo.uploadedByLabel}
                            </p>
                          </div>
                        </div>
                      )}
                    </button>

                    <div className="p-3.5">
                      <p className="text-sm font-semibold text-[#18181B] truncate">
                        {photo.title}
                      </p>
                      <p className="mt-0.5 text-xs text-[#57534E] truncate">
                        {albumName} · By {photo.uploadedByLabel}
                      </p>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {!isLiveDemoWorkspace && remoteNextCursor && (
            <div className="pt-2 flex justify-center">
              <button
                type="button"
                disabled={loadingMore}
                onClick={handleLoadMore}
                className="min-h-[42px] inline-flex items-center justify-center rounded-full border border-[#D8CEC2] bg-white hover:bg-[#F3EFE8] px-6 text-xs font-medium text-[#18181B] cursor-pointer disabled:opacity-50"
              >
                {loadingMore ? "Loading..." : "Load More Photos"}
              </button>
            </div>
          )}
        </section>
      </main>

      {lightboxPhoto && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={lightboxPhoto.title}
        >
          <div className="relative max-w-3xl w-full rounded-2xl border border-[#E7E2DA] bg-white overflow-hidden shadow-xl">
            <button
              type="button"
              onClick={() => setLightboxPhoto(null)}
              aria-label="Close photo preview"
              className="absolute top-3 right-3 z-10 min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-full bg-white/95 text-[#18181B] border border-[#E7E2DA] hover:bg-[#FAF8F5] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            {lightboxPhoto.dataUrl ? (
              <div className="bg-[#18181B] max-h-[75vh] flex items-center justify-center">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={lightboxPhoto.dataUrl}
                  alt={lightboxPhoto.title}
                  className="max-h-[75vh] w-auto object-contain"
                />
              </div>
            ) : (
              <div
                className="aspect-[4/3] p-8 flex flex-col justify-between"
                style={{
                  backgroundColor: lightboxPhoto.toneBg,
                  color: lightboxPhoto.toneInk,
                }}
              >
                <span className="inline-flex self-start rounded-full border border-current/25 bg-white/80 px-3 py-1 text-xs font-semibold uppercase tracking-[0.08em]">
                  {lightboxPhoto.albumEventId
                    ? eventMap.get(lightboxPhoto.albumEventId) ?? "Ceremony"
                    : "Other / Wedding Memories"}
                </span>
                <div>
                  <p className="font-serif text-3xl font-medium">{lightboxPhoto.title}</p>
                  <p className="mt-2 text-sm opacity-85">
                    Shared by {lightboxPhoto.uploadedByLabel}
                  </p>
                </div>
              </div>
            )}
            <div className="p-4 border-t border-[#E7E2DA] flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#18181B] truncate">
                  {lightboxPhoto.title}
                </p>
                <p className="text-xs text-[#57534E]">
                  Shared by {lightboxPhoto.uploadedByLabel}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
