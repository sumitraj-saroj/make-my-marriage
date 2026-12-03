"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Check, Copy, ExternalLink, Globe, Sparkles } from "lucide-react";
import { useWorkspace } from "@/lib/workspace/store";
import { WEBSITE_THEMES } from "@/lib/workspace/labels";
import type { WebsiteThemeId } from "@/types/wedding";

export default function WebsiteBuilderPage() {
  const { state, updateWebsiteSettings } = useWorkspace();
  const { wedding, events } = state;
  const { website } = wedding;

  const [welcomeDraft, setWelcomeDraft] = useState(website.welcomeMessage);
  const [slugDraft, setSlugDraft] = useState(website.slug);
  const [slugError, setSlugError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const [origin, setOrigin] = useState("https://makemymarriage.in");

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  useEffect(() => {
    setWelcomeDraft(website.welcomeMessage);
    setSlugDraft(website.slug);
  }, [website.welcomeMessage, website.slug]);

  const publicPath = `/w/${website.slug}`;
  const fullPublicUrl = `${origin}${publicPath}`;

  const showSaved = (text: string) => {
    setSavedNotice(text);
    window.setTimeout(() => setSavedNotice(null), 2500);
  };

  const handleSelectTheme = (themeId: WebsiteThemeId) => {
    updateWebsiteSettings({ theme: themeId });
    const theme = WEBSITE_THEMES.find((t) => t.id === themeId);
    showSaved(`Applied ${theme?.name ?? themeId} website theme.`);
  };

  const handleSaveWelcome = (e: React.FormEvent) => {
    e.preventDefault();
    updateWebsiteSettings({ welcomeMessage: welcomeDraft.trim() });
    showSaved("Updated wedding website welcome message.");
  };

  const handleSaveSlug = (e: React.FormEvent) => {
    e.preventDefault();
    setSlugError(null);
    const res = updateWebsiteSettings({ slug: slugDraft });
    if (!res.ok) {
      setSlugError(res.error ?? "Unable to update website address.");
      return;
    }
    showSaved("Updated public wedding website address.");
  };

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(fullPublicUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      showSaved(`Public website URL: ${fullPublicUrl}`);
    }
  };

  const activeTheme =
    WEBSITE_THEMES.find((t) => t.id === website.theme) ?? WEBSITE_THEMES[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
        <div className="min-w-0 max-w-xl">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#7C2D36]">
            Hosted Couple Page
          </p>
          <h1 className="mt-1 font-serif text-3xl md:text-4xl font-medium text-[#18181B]">
            Wedding Website
          </h1>
          <p className="mt-1 text-sm text-[#57534E]">
            Choose a celebration theme, edit your welcome note, and publish a clean public page for family and friends.
          </p>
        </div>

        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleCopyUrl}
            className="min-h-[44px] whitespace-nowrap inline-flex items-center gap-2 rounded-full border border-[#D8CEC2] bg-white hover:bg-[#FAF8F5] px-4 text-xs font-medium text-[#18181B] cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-[#166534]" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? "Copied Link" : "Copy Website Link"}
          </button>
          <Link
            href={publicPath}
            target="_blank"
            className="min-h-[44px] whitespace-nowrap inline-flex items-center gap-2 rounded-full bg-[#7C2D36] hover:bg-[#63222A] px-5 text-sm font-medium text-[#FAF8F5] shadow-sm"
          >
            Open Live Website
            <ExternalLink className="w-4 h-4" />
          </Link>
        </div>
      </div>

      {savedNotice && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-xl border border-[#B8863B]/45 bg-[#FAF8F5] px-4 py-3 text-sm text-[#18181B]"
        >
          {savedNotice}
        </div>
      )}

      {/* Publication & URL Status */}
      <section className="rounded-2xl border border-[#E7E2DA] bg-white p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Globe className="w-4 h-4 text-[#7C2D36]" />
              <span className="text-xs font-semibold uppercase tracking-wider text-[#57534E]">
                Permanent Website Address
              </span>
            </div>
            <p className="font-mono text-sm text-[#18181B] break-all">
              {publicPath}
            </p>
            <form onSubmit={handleSaveSlug} className="mt-2 flex flex-wrap items-center gap-2">
              <label htmlFor="website-slug-input" className="sr-only">
                Custom website address slug
              </label>
              <div className="inline-flex items-center rounded-xl border border-[#D8CEC2] bg-[#FAF8F5] px-3 min-h-[38px]">
                <span className="font-mono text-xs text-[#57534E]">/w/</span>
                <input
                  id="website-slug-input"
                  type="text"
                  value={slugDraft}
                  onChange={(e) => setSlugDraft(e.target.value)}
                  className="bg-transparent font-mono text-xs text-[#18181B] focus:outline-none min-w-[180px]"
                />
              </div>
              <button
                type="submit"
                className="min-h-[38px] rounded-full border border-[#D8CEC2] bg-white hover:bg-[#FAF8F5] px-4 text-xs font-medium text-[#18181B] cursor-pointer"
              >
                Update Slug
              </button>
            </form>
            {slugError && (
              <p role="alert" className="text-xs font-medium text-[#991B1B]">
                {slugError}
              </p>
            )}
            <p className="text-xs text-[#57534E]">
              Shareable custom link for {wedding.title}.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-2.5 rounded-full border border-[#D8CEC2] bg-[#FAF8F5] px-4 py-2 text-xs font-semibold text-[#18181B] cursor-pointer">
              <input
                type="checkbox"
                checked={website.isPublished}
                onChange={(e) => {
                  updateWebsiteSettings({ isPublished: e.target.checked });
                  showSaved(
                    e.target.checked
                      ? "Wedding website is now published for guests."
                      : "Wedding website is currently hidden (unpublished)."
                  );
                }}
                className="h-4 w-4 accent-[#7C2D36]"
              />
              <span>{website.isPublished ? "Published (Public)" : "Draft (Unpublished)"}</span>
            </label>

            <label className="inline-flex items-center gap-2.5 rounded-full border border-[#D8CEC2] bg-[#FAF8F5] px-4 py-2 text-xs font-semibold text-[#18181B] cursor-pointer">
              <input
                type="checkbox"
                checked={website.showGallery}
                onChange={(e) => {
                  updateWebsiteSettings({ showGallery: e.target.checked });
                  showSaved("Updated gallery visibility on website.");
                }}
                className="h-4 w-4 accent-[#7C2D36]"
              />
              <span>Show Shared Gallery</span>
            </label>
          </div>
        </div>
      </section>

      {/* Theme Selection */}
      <section className="space-y-3">
        <div>
          <h2 className="font-serif text-2xl font-medium text-[#18181B]">
            Choose a Website Theme
          </h2>
          <p className="text-xs text-[#57534E]">
            Three tailored editorial themes built for Indian celebrations. Switch anytime without losing content.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {WEBSITE_THEMES.map((theme) => {
            const isSelected = website.theme === theme.id;
            return (
              <button
                key={theme.id}
                type="button"
                onClick={() => handleSelectTheme(theme.id)}
                className={`text-left rounded-2xl border p-5 transition-all cursor-pointer ${
                  isSelected
                    ? "border-[#7C2D36] bg-white ring-2 ring-[#7C2D36]/15 shadow-sm"
                    : "border-[#E7E2DA] bg-white hover:border-[#D8CEC2]"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    {theme.swatches.map((hex) => (
                      <span
                        key={hex}
                        className="w-5 h-5 rounded-full border border-black/10"
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                  {isSelected && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#7C2D36] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">
                      <Check className="w-3 h-3" />
                      Active
                    </span>
                  )}
                </div>

                <h3 className="mt-4 font-serif text-2xl font-medium text-[#18181B]">
                  {theme.name}
                </h3>
                <p className="text-xs font-medium text-[#7C2D36]">{theme.tagline}</p>
                <p className="mt-2 text-xs leading-relaxed text-[#57534E]">
                  {theme.description}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Welcome Message & Summary Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form
          onSubmit={handleSaveWelcome}
          className="rounded-2xl border border-[#E7E2DA] bg-white p-6 space-y-4"
        >
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#B8863B]" />
            <h2 className="font-serif text-2xl font-medium text-[#18181B]">
              Couple Welcome Message
            </h2>
          </div>
          <div>
            <label htmlFor="welcome-msg" className="block text-xs font-semibold text-[#18181B] mb-1.5">
              Greeting shown at the top of your wedding website
            </label>
            <textarea
              id="welcome-msg"
              rows={5}
              value={welcomeDraft}
              onChange={(e) => setWelcomeDraft(e.target.value)}
              className="w-full rounded-xl border border-[#D8CEC2] bg-[#FAF8F5] p-3.5 text-sm leading-relaxed text-[#18181B]"
            />
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              className="min-h-[44px] rounded-full bg-[#7C2D36] hover:bg-[#63222A] px-6 text-sm font-medium text-[#FAF8F5] cursor-pointer"
            >
              Save Welcome Note
            </button>
          </div>
        </form>

        <section className="rounded-2xl border border-[#E7E2DA] bg-[#FAF8F5] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#57534E]">
              Live Content Summary ({activeTheme.name})
            </span>
            <Link
              href={publicPath}
              target="_blank"
              className="text-xs font-semibold text-[#7C2D36] hover:underline"
            >
              Preview Full Page
            </Link>
          </div>

          <div
            className="rounded-2xl border p-6 text-center space-y-2"
            style={{
              backgroundColor: activeTheme.swatches[0],
              borderColor: "#E7E2DA",
            }}
          >
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em]" style={{ color: activeTheme.swatches[1] }}>
              Save the Date · {wedding.location.city}
            </p>
            <h3 className="font-serif text-3xl font-medium text-[#18181B]">
              {wedding.title}
            </h3>
            <p className="text-xs text-[#57534E] max-w-md mx-auto leading-relaxed">
              {welcomeDraft || website.welcomeMessage}
            </p>
            <div className="pt-3 flex flex-wrap items-center justify-center gap-2 text-[11px] text-[#57534E] tabular-nums">
              <span>{events.length} ceremonies listed</span>
              <span>·</span>
              <span>{website.showGallery ? "Gallery visible" : "Gallery hidden"}</span>
              <span>·</span>
              <span>{wedding.livestream.videoId ? "Livestream ready" : "No livestream set"}</span>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
