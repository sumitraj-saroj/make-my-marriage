"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Check, ExternalLink, Radio, Trash2 } from "lucide-react";
import { useWorkspace } from "@/lib/workspace/store";
import { parseYouTubeVideoId } from "@/lib/workspace/helpers";

export default function LivestreamPage() {
  const { state, updateLivestream } = useWorkspace();
  const { wedding } = state;

  const [urlInput, setUrlInput] = useState(wedding.livestream.youtubeUrl ?? "");
  const [error, setError] = useState<string | null>(null);
  const [savedText, setSavedText] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setUrlInput(wedding.livestream.youtubeUrl ?? "");
  }, [wedding.livestream.youtubeUrl]);

  const previewId = parseYouTubeVideoId(urlInput);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setError(null);
    setSavedText(null);
    setSaving(true);

    const trimmed = urlInput.trim();
    const res = await updateLivestream(trimmed || null);
    setSaving(false);
    if (!res.ok) {
      setError(res.error ?? "Please enter a valid YouTube link.");
      return;
    }

    setSavedText(
      trimmed
        ? "Saved YouTube livestream. Guests can now watch directly on your wedding website."
        : "Removed livestream link from your wedding website."
    );
  };

  const handleClear = async () => {
    if (saving) return;
    setError(null);
    setSaving(true);
    const res = await updateLivestream(null);
    setSaving(false);
    if (!res.ok) {
      setError(res.error ?? "Unable to remove livestream link.");
      return;
    }
    setUrlInput("");
    setSavedText("Removed livestream link.");
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div className="min-w-0 max-w-xl">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#7C2D36]">
            Remote Family Viewing
          </p>
          <h1 className="mt-1 font-serif text-3xl md:text-4xl font-medium text-[#18181B]">
            Wedding Livestream
          </h1>
          <p className="mt-1 text-sm text-[#57534E]">
            Paste your YouTube Live or video URL so elders and relatives abroad can join the ceremony from your wedding website.
          </p>
        </div>

        <Link
          href={`/w/${wedding.website.slug}`}
          target="_blank"
          className="min-h-[44px] shrink-0 whitespace-nowrap inline-flex items-center justify-center gap-2 rounded-full border border-[#D8CEC2] bg-white hover:bg-[#FAF8F5] px-4 text-xs font-medium text-[#7C2D36]"
        >
          View on Wedding Website
          <ExternalLink className="w-3.5 h-3.5" />
        </Link>
      </div>

      <form
        onSubmit={handleSave}
        className="rounded-2xl border border-[#E7E2DA] bg-white p-6 space-y-4"
      >
        <div className="flex items-center gap-2">
          <Radio className="w-4 h-4 text-[#7C2D36]" />
          <h2 className="font-serif text-2xl font-medium text-[#18181B]">
            YouTube Live Embed URL
          </h2>
        </div>

        <div>
          <label htmlFor="yt-url" className="block text-xs font-semibold text-[#18181B] mb-1.5">
            YouTube Link (watch?v=, youtu.be/, or youtube.com/live/...)
          </label>
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              id="yt-url"
              type="url"
              value={urlInput}
              onChange={(e) => {
                setUrlInput(e.target.value);
                setError(null);
              }}
              placeholder="https://www.youtube.com/watch?v=..."
              className="flex-1 min-h-[44px] rounded-xl border border-[#D8CEC2] bg-[#FAF8F5] px-3.5 text-sm text-[#18181B] placeholder:text-[#78716C]"
            />
            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] rounded-full bg-[#7C2D36] hover:bg-[#63222A] px-6 text-sm font-medium text-[#FAF8F5] disabled:opacity-60 cursor-pointer shrink-0"
            >
              {saving ? "Saving..." : "Save Livestream"}
            </button>
            {wedding.livestream.videoId && (
              <button
                type="button"
                disabled={saving}
                onClick={handleClear}
                className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-full border border-[#D8CEC2] bg-white hover:bg-red-50 px-4 text-xs font-medium text-[#991B1B] disabled:opacity-60 cursor-pointer shrink-0"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Remove
              </button>
            )}
          </div>
          <p className="mt-2 text-xs text-[#57534E]">
            Embedded with privacy-enhanced playback (youtube-nocookie.com). You can also fill this in anytime on wedding week.
          </p>
        </div>

        {error && (
          <p role="alert" className="text-[13px] font-medium text-[#991B1B]">
            {error}
          </p>
        )}

        {savedText && (
          <p role="status" aria-live="polite" className="inline-flex items-center gap-1.5 text-xs font-medium text-[#166534]">
            <Check className="w-4 h-4" />
            {savedText}
          </p>
        )}
      </form>

      {/* Embedded Preview */}
      <section className="rounded-2xl border border-[#E7E2DA] bg-white p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-2xl font-medium text-[#18181B]">
            Player Preview
          </h2>
          <span className="text-xs text-[#57534E] font-mono">
            {wedding.livestream.videoId
              ? `Active video ID: ${wedding.livestream.videoId}`
              : previewId
              ? `Ready to save ID: ${previewId}`
              : "No active stream"}
          </span>
        </div>

        {wedding.livestream.videoId || previewId ? (
          <div className="aspect-video w-full overflow-hidden rounded-2xl border border-[#E7E2DA] bg-[#18181B]">
            <iframe
              title={`${wedding.title} Wedding Livestream`}
              src={`https://www.youtube-nocookie.com/embed/${
                wedding.livestream.videoId ?? previewId
              }`}
              className="w-full h-full"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-[#D8CEC2] bg-[#FAF8F5] p-10 text-center space-y-3">
            <Radio className="w-8 h-8 text-[#B8863B] mx-auto" strokeWidth={1.5} />
            <p className="font-serif text-2xl font-medium text-[#18181B]">
              No livestream configured yet
            </p>
            <p className="text-xs text-[#57534E] max-w-md mx-auto">
              Paste your YouTube Live link above when your videographer creates the broadcast, or try a sample YouTube watch link to test the embedded player.
            </p>
            <button
              type="button"
              onClick={() => setUrlInput("https://www.youtube.com/watch?v=jfKfPfyJRdk")}
              className="min-h-[38px] rounded-full border border-[#D8CEC2] bg-white hover:bg-[#F3EFE8] px-4 text-xs font-medium text-[#7C2D36] cursor-pointer"
            >
              Load Sample YouTube URL
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
