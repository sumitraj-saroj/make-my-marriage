"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import QRCode from "qrcode";
import {
  Camera,
  Check,
  Copy,
  Download,
  ExternalLink,
  Images,
  Printer,
  QrCode,
  ShieldCheck,
  Trash2,
  Upload,
} from "lucide-react";
import { useWorkspace } from "@/lib/workspace/store";
import {
  formatCoupleInitials,
  getImageExtensionFromMime,
} from "@/lib/workspace/helpers";
import { JharokhaMonogram } from "@/components/landing/ArchMotif";
import type { WeddingPhoto } from "@/types/wedding";

function escapeSvgText(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function buildSeededPhotoSvg(photo: WeddingPhoto, albumName: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="900" viewBox="0 0 1200 900">
  <rect width="1200" height="900" fill="${escapeSvgText(photo.toneBg)}"/>
  <rect x="36" y="36" width="1128" height="828" rx="28" fill="none" stroke="${escapeSvgText(photo.toneBorder)}" stroke-width="4"/>
  <text x="84" y="128" font-family="Georgia, serif" font-size="28" letter-spacing="4" fill="${escapeSvgText(photo.toneInk)}">${escapeSvgText(albumName.toUpperCase())}</text>
  <text x="84" y="450" font-family="Georgia, serif" font-size="60" fill="${escapeSvgText(photo.toneInk)}">${escapeSvgText(photo.title)}</text>
  <text x="84" y="520" font-family="sans-serif" font-size="28" fill="${escapeSvgText(photo.toneInk)}" opacity="0.8">${escapeSvgText(photo.uploadedByType === "GUEST" ? "Guest upload" : "Family album")} - ${escapeSvgText(photo.uploadedByLabel)}</text>
</svg>`;
}

export default function PhotosPage() {
  const {
    state,
    activeMember,
    isAuthenticated,
    authenticatedGalleryUrl,
    photosAllTotal,
    photosNextCursor,
    selectPhotoAlbum,
    loadMorePhotos,
    uploadPhoto,
    downloadPhoto,
    deletePhoto,
    updateGallerySettings,
  } = useWorkspace();
  const { wedding, events, photos } = state;

  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [loadingAlbum, setLoadingAlbum] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [deletingPhotoId, setDeletingPhotoId] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<"GALLERY" | "QR" | "SETTINGS">("GALLERY");
  const [albumFilter, setAlbumFilter] = useState<string>("ALL");

  const [uploadTitle, setUploadTitle] = useState("");
  const [uploadAlbumId, setUploadAlbumId] = useState<string>("");
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [qrSvg, setQrSvg] = useState<string>("");
  const [qrPngUrl, setQrPngUrl] = useState<string>("");
  const [copiedLink, setCopiedLink] = useState(false);

  const [origin, setOrigin] = useState("https://makemymarriage.in");

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  let fullGalleryUrl = "";
  let galleryPath: string | null = null;
  if (isAuthenticated) {
    if (authenticatedGalleryUrl) {
      fullGalleryUrl = authenticatedGalleryUrl;
      try {
        galleryPath = new URL(authenticatedGalleryUrl).pathname;
      } catch {
        galleryPath = null;
      }
    }
  } else if (wedding.gallery.shareToken) {
    galleryPath = `/g/${wedding.gallery.shareToken}`;
    fullGalleryUrl = `${origin}${galleryPath}`;
  }

  useEffect(() => {
    if (!fullGalleryUrl) {
      setQrSvg("");
      setQrPngUrl("");
      return;
    }
    let active = true;
    QRCode.toString(fullGalleryUrl, {
      type: "svg",
      margin: 2,
      width: 220,
      color: { dark: "#18181B", light: "#FAF8F5" },
    })
      .then((svg) => {
        if (active) setQrSvg(svg);
      })
      .catch(() => {
        if (active) setQrSvg("");
      });

    QRCode.toDataURL(fullGalleryUrl, {
      margin: 2,
      width: 640,
      color: { dark: "#18181B", light: "#FAF8F5" },
    })
      .then((url) => {
        if (active) setQrPngUrl(url);
      })
      .catch(() => {
        if (active) setQrPngUrl("");
      });

    return () => {
      active = false;
    };
  }, [fullGalleryUrl]);

  const eventMap = useMemo(
    () => new Map(events.map((ev) => [ev.id, ev])),
    [events]
  );

  const filteredPhotos = useMemo(() => {
    if (albumFilter === "ALL") return photos;
    if (albumFilter === "OTHER") return photos.filter((p) => p.albumEventId === null);
    return photos.filter((p) => p.albumEventId === albumFilter);
  }, [photos, albumFilter]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploadError(null);
    setNotice(null);

    setUploadingPhoto(true);
    try {
      const res = await uploadPhoto({
        title: uploadTitle.trim() || file.name.replace(/\.[^.]+$/, ""),
        albumEventId: uploadAlbumId || null,
        uploadedByType: "MEMBER",
        uploadedByLabel: activeMember.name,
        file,
      });
      if (!res.ok) {
        setUploadError(res.error ?? "Unable to upload photo.");
      } else {
        setUploadTitle("");
        setNotice("Photo added to the shared wedding gallery.");
      }
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleDownloadPhoto = async (photo: WeddingPhoto, albumName: string) => {
    const slugTitle =
      photo.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "") || "wedding-photo";

    const res = await downloadPhoto(photo.id);
    if (!res.ok) {
      setUploadError(res.error ?? "Unable to prepare photo download link.");
      return;
    }

    if (res.url) {
      const ext = getImageExtensionFromMime(photo.mimeType);
      const a = document.createElement("a");
      a.href = res.url;
      a.download = `${slugTitle}.${ext}`;
      a.rel = "noopener noreferrer";
      a.click();
      return;
    }

    const svg = buildSeededPhotoSvg(photo, albumName);
    const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${slugTitle}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleAlbumFilterChange = async (nextAlbum: string) => {
    setAlbumFilter(nextAlbum);
    setUploadError(null);
    setLoadingAlbum(true);
    try {
      const res = await selectPhotoAlbum(nextAlbum);
      if (!res.ok) {
        setUploadError(res.error ?? "Unable to filter album photos.");
      }
    } finally {
      setLoadingAlbum(false);
    }
  };

  const handleDeletePhoto = async (photoId: string) => {
    setUploadError(null);
    setDeletingPhotoId(photoId);
    try {
      const res = await deletePhoto(photoId);
      if (!res.ok) {
        setUploadError(res.error ?? "Unable to delete photo.");
      }
    } finally {
      setDeletingPhotoId(null);
    }
  };

  const handleLoadMore = async () => {
    setUploadError(null);
    setLoadingMore(true);
    try {
      const res = await loadMorePhotos();
      if (!res.ok) {
        setUploadError(res.error ?? "Unable to load more photos.");
      }
    } finally {
      setLoadingMore(false);
    }
  };

  const handleDownloadSvg = () => {
    if (!qrSvg) return;
    const blob = new Blob([qrSvg], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${wedding.website.slug}-gallery-qr.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopyGalleryLink = async () => {
    try {
      await navigator.clipboard.writeText(fullGalleryUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      setNotice(`Gallery link: ${fullGalleryUrl}`);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div className="min-w-0 max-w-xl">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#7C2D36]">
            Shared Memories
          </p>
          <h1 className="mt-1 font-serif text-3xl md:text-4xl font-medium text-[#18181B]">
            Photos & QR Gallery
          </h1>
          <p className="mt-1 text-sm text-[#57534E]">
            Organise photos by ceremony album and share a printable QR card so guests can upload candid moments without an account.
          </p>
        </div>

        {galleryPath ? (
          <Link
            href={galleryPath}
            target="_blank"
            className="min-h-[44px] shrink-0 whitespace-nowrap inline-flex items-center justify-center gap-2 rounded-full border border-[#D8CEC2] bg-white hover:bg-[#FAF8F5] px-4 text-xs font-medium text-[#7C2D36]"
          >
            Open Guest Gallery
            <ExternalLink className="w-3.5 h-3.5" />
          </Link>
        ) : null}
      </div>

      {notice && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-xl border border-[#B8863B]/45 bg-[#FAF8F5] px-4 py-3 text-sm text-[#18181B] flex items-center justify-between"
        >
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-xs font-medium text-[#57534E] cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-[#E7E2DA] pb-3">
        {(
          [
            { id: "GALLERY", label: `Gallery (${photosAllTotal})`, icon: Images },
            { id: "QR", label: "QR Code & Print Card", icon: QrCode },
            { id: "SETTINGS", label: "Guest Upload Settings", icon: ShieldCheck },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`min-h-[40px] inline-flex items-center gap-2 rounded-full px-4 text-xs font-medium transition-colors cursor-pointer ${
                active
                  ? "bg-[#7C2D36] text-[#FAF8F5]"
                  : "bg-white border border-[#E7E2DA] text-[#57534E] hover:bg-[#FAF8F5]"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab 1: Gallery */}
      {activeTab === "GALLERY" && (
        <div className="space-y-5">
          {/* Upload Panel */}
          <section className="rounded-2xl border border-[#E7E2DA] bg-white p-5 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 md:items-end">
              {!isAuthenticated && (
                <div className="md:col-span-6 min-w-0">
                  <label htmlFor="photo-title" className="block text-xs font-semibold text-[#18181B] mb-1.5">
                    Caption (optional)
                  </label>
                  <input
                    id="photo-title"
                    type="text"
                    value={uploadTitle}
                    onChange={(e) => setUploadTitle(e.target.value)}
                    placeholder="e.g. Haldi ceremony family portrait"
                    className="w-full h-[44px] rounded-xl border border-[#D8CEC2] bg-[#FAF8F5] px-3.5 text-sm text-[#18181B] focus-visible:outline-none focus-visible:border-[#7C2D36] focus-visible:ring-[3px] focus-visible:ring-[#7C2D36]/20"
                  />
                </div>
              )}

              <div className={`${isAuthenticated ? "md:col-span-9" : "md:col-span-3"} min-w-0`}>
                <label htmlFor="photo-album" className="block text-xs font-semibold text-[#18181B] mb-1.5">
                  Album
                </label>
                <div className="flex">
                  <select
                    id="photo-album"
                    value={uploadAlbumId}
                    onChange={(e) => setUploadAlbumId(e.target.value)}
                    className="w-full h-[44px] rounded-xl border border-[#D8CEC2] bg-[#FAF8F5] pl-3 pr-2 text-sm text-[#18181B] leading-[42px] whitespace-nowrap overflow-hidden text-ellipsis focus-visible:outline-none focus-visible:border-[#7C2D36] focus-visible:ring-[3px] focus-visible:ring-[#7C2D36]/20 cursor-pointer"
                  >
                    <option value="">Other / Wedding Memories</option>
                    {events.map((ev) => (
                      <option key={ev.id} value={ev.id}>
                        {ev.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <label className="md:col-span-3 h-[44px] inline-flex items-center justify-center gap-2 rounded-full bg-[#7C2D36] hover:bg-[#63222A] px-5 text-sm font-medium text-[#FAF8F5] shadow-sm cursor-pointer shrink-0 whitespace-nowrap">
                <Upload className="w-4 h-4" />
                {uploadingPhoto ? "Uploading..." : "Upload Photo"}
                <input
                  type="file"
                  disabled={uploadingPhoto}
                  accept="image/jpeg,image/png,image/heic,image/heif,image/webp"
                  onChange={handleFileChange}
                  className="sr-only"
                />
              </label>
            </div>
            <p className="text-[11px] text-[#57534E]">
              Supports JPEG, PNG, HEIC, HEIF, and WebP photos up to 15 MB each. Videos are not uploaded here; use Livestream for ceremony video.
            </p>
            {uploadError && (
              <p role="alert" className="text-[13px] font-medium text-[#991B1B]">
                {uploadError}
              </p>
            )}
          </section>

          {/* Album Filter Chips */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={loadingAlbum}
              onClick={() => handleAlbumFilterChange("ALL")}
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium cursor-pointer disabled:opacity-60 ${
                albumFilter === "ALL"
                  ? "bg-[#7C2D36] text-white"
                  : "bg-white border border-[#E7E2DA] text-[#57534E]"
              }`}
            >
              All Albums ({photosAllTotal})
            </button>
            {events.map((ev) => (
              <button
                key={ev.id}
                type="button"
                disabled={loadingAlbum}
                onClick={() => handleAlbumFilterChange(ev.id)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-medium cursor-pointer disabled:opacity-60 ${
                  albumFilter === ev.id
                    ? "bg-[#7C2D36] text-white"
                    : "bg-white border border-[#E7E2DA] text-[#57534E]"
                }`}
              >
                {ev.name}
                {!isAuthenticated
                  ? ` (${photos.filter((p) => p.albumEventId === ev.id).length})`
                  : ""}
              </button>
            ))}
            <button
              type="button"
              disabled={loadingAlbum}
              onClick={() => handleAlbumFilterChange("OTHER")}
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium cursor-pointer disabled:opacity-60 ${
                albumFilter === "OTHER"
                  ? "bg-[#7C2D36] text-white"
                  : "bg-white border border-[#E7E2DA] text-[#57534E]"
              }`}
            >
              Other / Wedding Memories
              {!isAuthenticated
                ? ` (${photos.filter((p) => p.albumEventId === null).length})`
                : ""}
            </button>
          </div>

          {/* Photo Grid */}
          {loadingAlbum ? (
            <div className="rounded-2xl border border-[#E7E2DA] bg-white p-10 text-center text-sm text-[#57534E]">
              Loading album photos...
            </div>
          ) : filteredPhotos.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#D8CEC2] bg-white p-10 text-center">
              <Camera className="w-8 h-8 text-[#B8863B] mx-auto mb-3" strokeWidth={1.5} />
              <h2 className="font-serif text-2xl font-medium text-[#18181B]">
                No photos in this album yet
              </h2>
              <p className="mt-1 text-sm text-[#57534E]">
                Upload a photo above or share your QR code with wedding guests.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredPhotos.map((photo) => {
                const albumName = photo.albumEventId
                  ? eventMap.get(photo.albumEventId)?.name ?? "Ceremony"
                  : "Other / Wedding Memories";

                return (
                  <article
                    key={photo.id}
                    className="rounded-2xl border border-[#E7E2DA] bg-white overflow-hidden flex flex-col"
                  >
                    {photo.dataUrl ? (
                      <div className="aspect-[4/3] bg-[#FAF8F5] overflow-hidden">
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
                        <span className="inline-flex self-start rounded-full border border-current/25 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider">
                          {albumName}
                        </span>
                        <div>
                          <p className="font-serif text-xl font-medium leading-snug">
                            {photo.title}
                          </p>
                          <p className="mt-1 text-[11px] opacity-80">
                            {photo.uploadedByType === "GUEST" ? "Guest upload" : "Family album"} ·{" "}
                            {photo.uploadedByLabel}
                          </p>
                        </div>
                      </div>
                    )}

                    <div className="p-4 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#18181B] truncate">
                          {photo.title}
                        </p>
                        <p className="text-xs text-[#57534E] truncate">
                          {albumName} · by {photo.uploadedByLabel}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleDownloadPhoto(photo, albumName)}
                          aria-label={`Download ${photo.title}`}
                          className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] hover:bg-[#F3EFE8] text-[#57534E] cursor-pointer"
                        >
                          <Download className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          disabled={deletingPhotoId === photo.id}
                          onClick={() => handleDeletePhoto(photo.id)}
                          aria-label={`Delete ${photo.title}`}
                          className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] hover:bg-red-50 text-[#57534E] hover:text-[#991B1B] cursor-pointer disabled:opacity-50"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {isAuthenticated && photosNextCursor && (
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
        </div>
      )}

      {/* Tab 2: QR Code & Print Card */}
      {activeTab === "QR" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <section className="rounded-2xl border border-[#E7E2DA] bg-white p-6 space-y-5">
            <div>
              <h2 className="font-serif text-2xl font-medium text-[#18181B]">
                Shareable Wedding Gallery QR
              </h2>
              <p className="mt-1 text-sm text-[#57534E]">
                Display this card at venue welcome tables, photo booths, or dinner menus so guests scan and add photos in one tap.
              </p>
            </div>

            <div className="rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] p-3.5 space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#57534E]">
                Private Gallery URL
              </p>
              <p className="font-mono text-xs text-[#18181B] break-all">
                {fullGalleryUrl || "Loading private gallery link..."}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleCopyGalleryLink}
                disabled={!fullGalleryUrl}
                className="min-h-[44px] inline-flex items-center gap-2 rounded-full border border-[#D8CEC2] bg-white hover:bg-[#FAF8F5] disabled:opacity-50 px-4 text-xs font-medium text-[#18181B] cursor-pointer"
              >
                {copiedLink ? <Check className="w-3.5 h-3.5 text-[#166534]" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedLink ? "Copied URL" : "Copy Link"}
              </button>

              <button
                type="button"
                onClick={handleDownloadSvg}
                disabled={!qrSvg}
                className="min-h-[44px] inline-flex items-center gap-2 rounded-full border border-[#D8CEC2] bg-white hover:bg-[#FAF8F5] px-4 text-xs font-medium text-[#18181B] cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-[#7C2D36]" />
                Download SVG
              </button>

              {qrPngUrl && (
                <a
                  href={qrPngUrl}
                  download={`${wedding.website.slug}-gallery-qr.png`}
                  className="min-h-[44px] inline-flex items-center gap-2 rounded-full border border-[#D8CEC2] bg-white hover:bg-[#FAF8F5] px-4 text-xs font-medium text-[#18181B]"
                >
                  <Download className="w-3.5 h-3.5 text-[#7C2D36]" />
                  Download PNG
                </a>
              )}

              <button
                type="button"
                onClick={() => window.print()}
                className="min-h-[44px] inline-flex items-center gap-2 rounded-full bg-[#7C2D36] hover:bg-[#63222A] px-5 text-xs font-medium text-[#FAF8F5] cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                Print Table Card
              </button>
            </div>
          </section>

          {/* Printable Standee Preview */}
          <section className="rounded-2xl border border-[#B8863B]/45 bg-[#FAF8F5] p-8 flex flex-col items-center text-center shadow-sm print:shadow-none">
            <JharokhaMonogram initials={formatCoupleInitials(wedding.groomName, wedding.brideName)} />
            <p className="mt-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#7C2D36]">
              Share Our Wedding Memories
            </p>
            <h3 className="mt-1 font-serif text-3xl font-medium text-[#18181B]">
              {wedding.title}
            </h3>
            <p className="mt-1 text-xs text-[#57534E]">
              {wedding.location.formattedAddress}
            </p>

            <div className="my-5 rounded-2xl border border-[#E7E2DA] bg-white p-4 shadow-xs">
              {qrSvg ? (
                <div
                  className="w-[180px] h-[180px] [&>svg]:w-full [&>svg]:h-full"
                  dangerouslySetInnerHTML={{ __html: qrSvg }}
                />
              ) : (
                <div className="w-[180px] h-[180px] flex items-center justify-center text-xs text-[#57534E]">
                  Generating QR...
                </div>
              )}
            </div>

            <p className="text-sm font-semibold text-[#18181B]">
              Scan to View & Upload Photos
            </p>
            <p className="mt-1 text-xs text-[#57534E] max-w-xs">
              No app or account needed. Pick an event album and upload candid celebration pictures straight from your phone.
            </p>
          </section>
        </div>
      )}

      {/* Tab 3: Guest Upload Settings */}
      {activeTab === "SETTINGS" && (
        <section className="rounded-2xl border border-[#E7E2DA] bg-white p-6 space-y-5 max-w-2xl">
          <div>
            <h2 className="font-serif text-2xl font-medium text-[#18181B]">
              Gallery Access & Moderation Rules
            </h2>
            <p className="mt-1 text-sm text-[#57534E]">
              Control whether your private gallery link is active and whether guests can add photos during the wedding.
            </p>
          </div>

          <div className="space-y-3">
            <label className="flex items-start gap-3 rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] p-4 cursor-pointer">
              <input
                type="checkbox"
                checked={wedding.gallery.isEnabled}
                onChange={async (e) => {
                  const checked = e.target.checked;
                  const res = await updateGallerySettings({ isEnabled: checked });
                  if (!res.ok) {
                    setNotice(res.error ?? "Unable to update gallery setting.");
                    return;
                  }
                  setNotice(
                    checked
                      ? "Shared wedding gallery enabled."
                      : "Shared wedding gallery disabled for guests."
                  );
                }}
                className="mt-0.5 h-4 w-4 accent-[#7C2D36]"
              />
              <div>
                <p className="text-sm font-semibold text-[#18181B]">
                  Enable shared wedding gallery
                </p>
                <p className="text-xs text-[#57534E]">
                  When turned off, visitors opening the QR link see a quiet pause message instead of wedding photos.
                </p>
              </div>
            </label>

            <label className="flex items-start gap-3 rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] p-4 cursor-pointer">
              <input
                type="checkbox"
                checked={wedding.gallery.guestUploadEnabled}
                onChange={async (e) => {
                  const checked = e.target.checked;
                  const res = await updateGallerySettings({ guestUploadEnabled: checked });
                  if (!res.ok) {
                    setNotice(res.error ?? "Unable to update guest upload setting.");
                    return;
                  }
                  setNotice(
                    checked
                      ? "Guest photo uploads enabled."
                      : "Guest uploads paused (view-only mode)."
                  );
                }}
                className="mt-0.5 h-4 w-4 accent-[#7C2D36]"
              />
              <div>
                <p className="text-sm font-semibold text-[#18181B]">
                  Allow guests to upload photos via QR / link
                </p>
                <p className="text-xs text-[#57534E]">
                  Guests can view and upload image files up to 15 MB into ceremony albums. Only family wedding members can delete photos.
                </p>
              </div>
            </label>
          </div>
        </section>
      )}
    </div>
  );
}
