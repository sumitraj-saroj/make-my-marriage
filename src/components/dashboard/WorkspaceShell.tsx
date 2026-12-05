"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Calendar,
  CalendarDays,
  CheckSquare,
  ExternalLink,
  Globe,
  Images,
  IndianRupee,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  QrCode,
  RotateCcw,
  Settings,
  Store,
  Users,
  Video,
  X,
} from "lucide-react";
import { BrandLogo } from "@/components/landing/BrandLogo";
import { useWorkspace, type ServerWorkspaceAuth } from "@/lib/workspace/store";
import { getWeddingCountdown } from "@/lib/format/countdown";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/events", label: "Events", icon: CalendarDays },
  { href: "/tasks", label: "Tasks", icon: CheckSquare },
  { href: "/guests", label: "Guests", icon: Users },
  { href: "/expenses", label: "Expenses", icon: IndianRupee },
  { href: "/vendors", label: "Vendors", icon: Store },
  { href: "/website", label: "Wedding Website", icon: Globe },
  { href: "/photos", label: "Photos", icon: Images },
  { href: "/livestream", label: "Live Stream", icon: Video },
  { href: "/settings", label: "Settings", icon: Settings },
] as const;

export function WorkspaceShell({
  children,
  serverAuth = null,
}: {
  children: React.ReactNode;
  serverAuth?: ServerWorkspaceAuth | null;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const {
    state,
    collectionsReady,
    isAuthenticated,
    authUser,
    authenticatedGalleryUrl,
    hydrateFromServerAuth,
    logout,
    activeMember,
    setActiveMemberId,
    resetDemoData,
  } = useWorkspace();

  useEffect(() => {
    if (serverAuth && state.wedding.id !== serverAuth.wedding.id) {
      hydrateFromServerAuth(serverAuth);
    }
  }, [serverAuth, state.wedding.id, hydrateFromServerAuth]);

  const waitingForServerAuthSync = Boolean(
    serverAuth && (state.wedding.id !== serverAuth.wedding.id || !collectionsReady)
  );

  const wedding = waitingForServerAuthSync && serverAuth ? serverAuth.wedding : state.wedding;
  const members = state.members;
  const effectiveIsAuthenticated = serverAuth ? true : isAuthenticated;
  const effectiveAuthUser = authUser ?? serverAuth?.user ?? null;
  const effectiveRole =
    serverAuth && waitingForServerAuthSync ? serverAuth.membership.role : activeMember.role;

  let gallerySharePath: string | null = null;
  if (effectiveIsAuthenticated) {
    if (authenticatedGalleryUrl) {
      try {
        gallerySharePath = new URL(authenticatedGalleryUrl).pathname;
      } catch {
        gallerySharePath = null;
      }
    }
  } else if (state.wedding.gallery.shareToken) {
    gallerySharePath = `/g/${state.wedding.gallery.shareToken}`;
  }

  const countdown = getWeddingCountdown(wedding.weddingDate, wedding.timeZone);

  const formattedWeddingDate = new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${wedding.weddingDate}T00:00:00Z`));

  const currentNav = NAV_ITEMS.find((item) => pathname.startsWith(item.href)) ?? NAV_ITEMS[0];

  const sidebarContent = (
    <div className="flex flex-col h-full justify-between">
      <div>
        <div className="px-5 h-16 border-b border-[#E7E2DA] flex items-center justify-between">
          <Link href="/" className="inline-flex items-center focus:outline-none">
            <BrandLogo size="sm" />
          </Link>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close navigation menu"
            className="md:hidden p-1.5 rounded-lg text-[#57534E] hover:text-[#18181B]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4">
          <div className="rounded-xl border border-[#E7E2DA] bg-white p-3.5">
            <div className="flex items-center gap-3">
              <div
                aria-hidden="true"
                className="w-9 h-9 rounded-lg border border-[#DFD3BF] bg-gradient-to-b from-[#FAF6EE] to-[#F1EADE] p-0.5 shrink-0"
              >
                <div className="w-full h-full rounded-[6px] border border-[#B8863B]/45 flex items-center justify-center font-serif text-[11px] font-medium text-[#7C2D36]">
                  {wedding.groomName.charAt(0)}
                  <span className="italic text-[#B8863B] mx-0.5">&amp;</span>
                  {wedding.brideName.charAt(0)}
                </div>
              </div>
              <div className="min-w-0">
                <div className="font-serif text-[18px] leading-tight font-medium text-[#18181B] truncate">
                  {wedding.title}
                </div>
                <div className="mt-0.5 text-[11px] text-[#57534E] flex items-center gap-1.5 tabular-nums truncate">
                  <Calendar className="w-3 h-3 text-[#B8863B] shrink-0" />
                  <span>{formattedWeddingDate}</span>
                </div>
              </div>
            </div>
            <div className="mt-2.5 pt-2.5 border-t border-[#E7E2DA] flex items-center justify-between gap-2 text-[11px]">
              <span className="inline-flex items-center gap-1 text-[#57534E] truncate">
                <MapPin className="w-3 h-3 text-[#B8863B] shrink-0" />
                <span className="truncate">{wedding.location.city}</span>
              </span>
              <span
                suppressHydrationWarning
                className="font-semibold text-[#7C2D36] tabular-nums whitespace-nowrap"
              >
                {countdown.label}
              </span>
            </div>
          </div>

          <nav aria-label="Wedding workspace navigation" className="mt-4 space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[13.5px] font-medium transition-colors ${
                    isActive
                      ? "bg-white text-[#7C2D36] border border-[#E7E2DA] shadow-[0_1px_2px_rgba(24,24,27,0.04)]"
                      : "text-[#57534E] hover:text-[#18181B] hover:bg-white/60 border border-transparent"
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      isActive ? "text-[#7C2D36]" : "text-[#57534E]"
                    }`}
                    strokeWidth={1.65}
                  />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>
      </div>

      <div className="p-4 border-t border-[#E7E2DA] space-y-3">
        {effectiveIsAuthenticated && effectiveAuthUser ? (
          <div className="rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] p-3">
            <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#57534E]">
              Signed in as
            </div>
            <div className="mt-1 flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#18181B] truncate">
                {effectiveAuthUser.name}
              </span>
              <span className="inline-flex items-center px-2 py-0.5 rounded-full border border-[#B8863B]/40 bg-white text-[10px] font-semibold text-[#7C2D36] shrink-0">
                {effectiveRole === "ADMIN" ? "Admin" : "Manager"}
              </span>
            </div>
            <p className="mt-1 text-[11px] text-[#57534E] truncate">{effectiveAuthUser.email}</p>
          </div>
        ) : (
          <div className="rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] p-3">
            <label
              htmlFor="workspace-role-switcher"
              className="block text-[10px] font-semibold uppercase tracking-[0.12em] text-[#57534E]"
            >
              Demo view as
            </label>
            <select
              id="workspace-role-switcher"
              value={activeMember.id}
              onChange={(e) => setActiveMemberId(e.target.value)}
              className="mt-1.5 w-full h-[34px] rounded-lg border border-[#D8CEC2] bg-white px-2.5 text-xs font-medium text-[#18181B] leading-[32px] whitespace-nowrap overflow-hidden text-ellipsis focus-visible:outline-none focus-visible:border-burgundy"
            >
              {members.map((member) => (
                <option key={member.id} value={member.id}>
                  {member.name} ({member.role === "ADMIN" ? "Admin" : "Manager"})
                </option>
              ))}
            </select>
            <p className="mt-1.5 text-[11px] text-[#57534E]">
              {activeMember.role === "ADMIN"
                ? "Full access including Wedding Members."
                : "Full planning access. Member admin restricted."}
            </p>
          </div>
        )}

        <div className="flex items-center justify-between gap-2 px-1 text-xs">
          {!effectiveIsAuthenticated ? (
            <button
              type="button"
              onClick={resetDemoData}
              className="inline-flex items-center gap-1.5 text-[#57534E] hover:text-[#7C2D36] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.6} />
              Reset demo
            </button>
          ) : (
            <span className="text-[11px] text-[#57534E]">Live session</span>
          )}
          <button
            type="button"
            onClick={async () => {
              await logout();
              router.push("/login");
              router.refresh();
            }}
            className="inline-flex items-center gap-1.5 text-[#57534E] hover:text-[#18181B] transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" strokeWidth={1.6} />
            Log out
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-[100dvh] bg-[#FAF8F5] text-[#18181B] flex">
      <aside className="hidden md:block w-[264px] shrink-0 bg-[#F3EFE8] border-r border-[#E7E2DA] sticky top-0 h-[100dvh] overflow-y-auto">
        {sidebarContent}
      </aside>

      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-[#18181B]/35 backdrop-blur-[1px]"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-[280px] max-w-[85vw] bg-[#F3EFE8] border-r border-[#E7E2DA] h-full overflow-y-auto">
            {sidebarContent}
          </aside>
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-16 bg-[#FAF8F5]/92 backdrop-blur-md border-b border-[#E7E2DA] px-4 md:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="md:hidden h-10 w-10 inline-flex items-center justify-center rounded-lg border border-[#E7E2DA] bg-white text-[#18181B] shrink-0 cursor-pointer"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <div className="font-serif text-xl md:text-2xl font-medium text-[#18181B] truncate">
                {currentNav.label}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <Link
              href={gallerySharePath ?? "/photos"}
              target={gallerySharePath ? "_blank" : undefined}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-[#E7E2DA] bg-white hover:bg-[#F3EFE8] px-3.5 py-1.5 text-xs font-medium text-[#18181B] transition-colors whitespace-nowrap"
            >
              <QrCode className="w-3.5 h-3.5 text-[#7C2D36]" strokeWidth={1.6} />
              Guest Gallery
            </Link>
            <Link
              href={`/w/${wedding.website.slug}`}
              target="_blank"
              className="inline-flex items-center gap-1.5 rounded-full border border-[#65222A] bg-burgundy hover:bg-[#6B252D] px-3.5 py-1.5 text-xs font-medium text-[#FAF8F5] transition-colors whitespace-nowrap"
            >
              <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.6} />
              Wedding Site
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 md:p-8 max-w-6xl w-full mx-auto">
          {waitingForServerAuthSync ? (
            <div
              className="space-y-6 animate-pulse motion-reduce:animate-none"
              aria-busy="true"
              aria-label="Loading wedding workspace"
            >
              <div className="h-36 rounded-2xl border border-[#E7E2DA] bg-white" />
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div className="h-28 rounded-2xl border border-[#E7E2DA] bg-white" />
                <div className="h-28 rounded-2xl border border-[#E7E2DA] bg-white" />
                <div className="h-28 rounded-2xl border border-[#E7E2DA] bg-white" />
              </div>
            </div>
          ) : (
            children
          )}
        </main>
      </div>
    </div>
  );
}
