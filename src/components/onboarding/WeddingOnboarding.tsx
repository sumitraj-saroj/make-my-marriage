"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Check,
  Eye,
  EyeOff,
  Globe,
  Heart,
  Loader2,
  LogOut,
  MapPin,
  Sparkles,
} from "lucide-react";
import { BrandLogo } from "@/components/landing/BrandLogo";
import { isValidCalendarDate, isValidEmail } from "@/lib/workspace/helpers";
import {
  COMMON_TIMEZONES,
  WEBSITE_THEMES,
  zonedDateTimeToIso,
} from "@/lib/workspace/labels";
import { useWorkspace } from "@/lib/workspace/store";
import type { WebsiteThemeId, WeddingEvent } from "@/types/wedding";
import {
  addDaysToIsoDate,
  WeddingPreviewCard,
  type OnboardingCeremonyItem,
  type WeddingOnboardingDraft,
} from "./WeddingPreviewCard";

type StageId = "couple" | "rituals" | "style" | "account";

interface StageDefinition {
  id: StageId;
  label: string;
}

interface OnboardingUser {
  id: string;
  name: string;
  email: string;
}

interface WeddingOnboardingProps {
  mode: "authenticated" | "visitor";
  user?: OnboardingUser | null;
}

const FIELD_INPUT_CLASS =
  "min-h-[44px] w-full rounded-xl border border-[#D8CEC2] bg-[#FAF8F5]/65 px-4 py-2.5 text-sm text-[#18181B] placeholder:text-[#6B655E] focus:bg-white focus-visible:outline-none focus-visible:border-burgundy focus-visible:ring-[3px] focus-visible:ring-burgundy/20";

const CITY_PRESETS: Array<{ city: string; state: string }> = [
  { city: "Kalyan", state: "Maharashtra" },
  { city: "Mumbai", state: "Maharashtra" },
  { city: "Delhi", state: "Delhi" },
  { city: "Jaipur", state: "Rajasthan" },
  { city: "Udaipur", state: "Rajasthan" },
  { city: "Bengaluru", state: "Karnataka" },
];

const INITIAL_CEREMONIES: OnboardingCeremonyItem[] = [
  {
    type: "ROKA",
    name: "Roka",
    dayOffset: -2,
    time: "11:00",
    venueName: "",
    dressCode: "Pastel Ethnic",
    selected: false,
  },
  {
    type: "ENGAGEMENT",
    name: "Engagement",
    dayOffset: -2,
    time: "18:30",
    venueName: "",
    dressCode: "Indo-Western",
    selected: false,
  },
  {
    type: "HALDI",
    name: "Haldi",
    dayOffset: -1,
    time: "10:00",
    venueName: "",
    dressCode: "Mustard & Ivory",
    selected: true,
  },
  {
    type: "MEHENDI",
    name: "Mehendi",
    dayOffset: -1,
    time: "15:00",
    venueName: "",
    dressCode: "Green & Gold",
    selected: true,
  },
  {
    type: "SANGEET",
    name: "Sangeet",
    dayOffset: -1,
    time: "19:30",
    venueName: "",
    dressCode: "Festive Glam",
    selected: true,
  },
  {
    type: "COCKTAIL",
    name: "Cocktail",
    dayOffset: 0,
    time: "17:30",
    venueName: "",
    dressCode: "Formal Evening",
    selected: false,
  },
  {
    type: "WEDDING",
    name: "Wedding",
    dayOffset: 0,
    time: "20:00",
    venueName: "",
    dressCode: "Traditional Silk",
    selected: true,
  },
  {
    type: "RECEPTION",
    name: "Reception",
    dayOffset: 1,
    time: "19:30",
    venueName: "",
    dressCode: "Formal Evening",
    selected: false,
  },
];

const WELCOME_STARTERS = [
  "With the blessings of our families, we warmly invite you to celebrate three days of rituals, music, and togetherness.",
  "Your presence, prayers, and joy mean the world to our families as we begin this new chapter together.",
];

const DAY_OFFSET_OPTIONS = [
  { value: -2, label: "2 days before" },
  { value: -1, label: "1 day before" },
  { value: 0, label: "Wedding day" },
  { value: 1, label: "1 day after" },
];

interface ApiEnvelope<T = unknown> {
  ok: boolean;
  data?: T;
  error?: {
    message?: string;
    details?: {
      subCode?: string;
    };
  };
}

export function WeddingOnboarding({ mode, user = null }: WeddingOnboardingProps) {
  const router = useRouter();
  const reduceMotion = useReducedMotion();
  const { refreshAuth, logout, seedOnboardingEvents } = useWorkspace();

  const [sessionUser, setSessionUser] = useState<OnboardingUser | null>(user);

  const stages: StageDefinition[] = useMemo(
    () =>
      mode === "authenticated"
        ? [
            { id: "couple", label: "Couple & Date" },
            { id: "rituals", label: "Rituals" },
            { id: "style", label: "Website Style" },
          ]
        : [
            { id: "couple", label: "Couple & Date" },
            { id: "rituals", label: "Rituals" },
            { id: "style", label: "Website Style" },
            { id: "account", label: "Save & Launch" },
          ],
    [mode]
  );

  const [stageIndex, setStageIndex] = useState(0);
  const [maxReachedIndex, setMaxReachedIndex] = useState(0);

  // Couple & Celebration state
  const [brideName, setBrideName] = useState("");
  const [groomName, setGroomName] = useState("");
  const [title, setTitle] = useState("");
  const [weddingDate, setWeddingDate] = useState("");
  const [timeZone, setTimeZone] = useState("Asia/Kolkata");
  const [city, setCity] = useState("");
  const [stateName, setStateName] = useState("");

  // Rituals state
  const [ceremonies, setCeremonies] = useState<OnboardingCeremonyItem[]>(INITIAL_CEREMONIES);

  // Website Style state
  const [themeId, setThemeId] = useState<WebsiteThemeId>("classic_indian");
  const [welcomeMessage, setWelcomeMessage] = useState("");
  const [isPublished, setIsPublished] = useState(false);

  // Visitor Account state (when mode === "visitor")
  const [accountName, setAccountName] = useState(user?.name ?? "");
  const [accountEmail, setAccountEmail] = useState(user?.email ?? "");
  const [accountPassword, setAccountPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [emailAlreadyExists, setEmailAlreadyExists] = useState(false);

  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [mobilePreviewOpen, setMobilePreviewOpen] = useState(false);

  const currentStage = stages[stageIndex] ?? stages[0];
  const isLastStage = stageIndex === stages.length - 1;
  const selectedCeremonies = ceremonies.filter((c) => c.selected);
  const isUserSignedIn = Boolean(sessionUser);

  const draft: WeddingOnboardingDraft = {
    brideName,
    groomName,
    title,
    weddingDate,
    timeZone,
    city,
    stateName,
    welcomeMessage,
    themeId,
    isPublished,
    ceremonies,
  };

  const suggestedTitle =
    groomName.trim() && brideName.trim()
      ? `${groomName.trim()} & ${brideName.trim()}`
      : "e.g. Sumit & Princi";

  function validateCoupleStage(): boolean {
    if (!brideName.trim() || !groomName.trim()) {
      setErrorMessage("Please enter both the bride's and groom's names.");
      return false;
    }
    if (!isValidCalendarDate(weddingDate)) {
      setErrorMessage("Please select a valid wedding date.");
      return false;
    }
    if (city.trim().length < 2) {
      setErrorMessage("Please enter your wedding city.");
      return false;
    }
    setErrorMessage(null);
    return true;
  }

  function validateAccountStage(): boolean {
    if (isUserSignedIn) {
      setErrorMessage(null);
      return true;
    }
    if (accountName.trim().length < 2) {
      setErrorMessage("Please enter your full name (at least 2 characters).");
      return false;
    }
    if (!accountEmail.trim() || !isValidEmail(accountEmail.trim())) {
      setErrorMessage("Please enter a valid email address.");
      return false;
    }
    if (accountPassword.length < 8) {
      setErrorMessage("Password must be at least 8 characters.");
      return false;
    }
    setErrorMessage(null);
    return true;
  }

  function goToStage(nextIndex: number) {
    if (nextIndex < 0 || nextIndex >= stages.length) return;
    if (nextIndex > stageIndex && stageIndex === 0 && !validateCoupleStage()) {
      return;
    }
    setErrorMessage(null);
    setEmailAlreadyExists(false);
    setStageIndex(nextIndex);
    setMaxReachedIndex((prev) => Math.max(prev, nextIndex));
  }

  function toggleCeremony(type: OnboardingCeremonyItem["type"]) {
    setCeremonies((prev) =>
      prev.map((item) => (item.type === type ? { ...item, selected: !item.selected } : item))
    );
  }

  function updateCeremonyField(
    type: OnboardingCeremonyItem["type"],
    patch: Partial<Pick<OnboardingCeremonyItem, "dayOffset" | "time" | "venueName">>
  ) {
    setCeremonies((prev) =>
      prev.map((item) => (item.type === type ? { ...item, ...patch } : item))
    );
  }

  function buildStarterEvents(formattedAddress: string, resolvedCity: string, resolvedTitle: string): Array<Omit<WeddingEvent, "id">> {
    return selectedCeremonies.map((ceremony) => {
      const eventDate = addDaysToIsoDate(weddingDate, ceremony.dayOffset) || weddingDate;
      const startsAt = zonedDateTimeToIso(eventDate, ceremony.time || "18:00", timeZone);
      const startMs = new Date(startsAt).getTime();
      const endsAt = Number.isNaN(startMs)
        ? null
        : new Date(startMs + 3 * 60 * 60 * 1000).toISOString();
      return {
        name: ceremony.name,
        type: ceremony.type,
        startsAt,
        endsAt,
        venueName: ceremony.venueName.trim() || `${resolvedCity} Celebration Venue`,
        address: formattedAddress,
        mapUrl: null,
        description: `${ceremony.name} celebration for ${resolvedTitle}.`,
        dressCode: ceremony.dressCode,
        coverDataUrl: null,
      };
    });
  }

  async function handleLaunchWorkspace() {
    if (submitting) return;
    if (!validateCoupleStage()) {
      setStageIndex(0);
      return;
    }
    if (mode === "visitor" && !validateAccountStage()) {
      return;
    }

    setSubmitting(true);
    setErrorMessage(null);
    setEmailAlreadyExists(false);

    try {
      if (!isUserSignedIn) {
        const signupRes = await fetch("/api/auth/signup", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: accountName.trim(),
            email: accountEmail.trim(),
            password: accountPassword,
          }),
        });

        const signupPayload = (await signupRes.json().catch(() => null)) as ApiEnvelope<{
          user: OnboardingUser;
          hasWedding: boolean;
        }> | null;

        if (!signupRes.ok || !signupPayload?.ok || !signupPayload.data?.user) {
          if (signupPayload?.error?.details?.subCode === "EMAIL_ALREADY_EXISTS") {
            setEmailAlreadyExists(true);
          }
          setErrorMessage(
            signupPayload?.error?.message ||
              "Could not create your account. Please review your details and try again."
          );
          setSubmitting(false);
          return;
        }

        setSessionUser(signupPayload.data.user);
        await refreshAuth();
      }

      const formattedAddress = stateName.trim()
        ? `${city.trim()}, ${stateName.trim()}, India`
        : `${city.trim()}, India`;
      const resolvedTitle = title.trim() || `${groomName.trim()} & ${brideName.trim()}`;
      const cleanWelcome = welcomeMessage.trim();

      const weddingRes = await fetch("/api/weddings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          brideName: brideName.trim(),
          groomName: groomName.trim(),
          title: resolvedTitle,
          weddingDate,
          timeZone,
          location: {
            formattedAddress,
            city: city.trim(),
            state: stateName.trim() || null,
            country: "India",
          },
          websiteTheme: themeId,
          welcomeMessage: cleanWelcome || null,
          isPublished,
        }),
      });

      const weddingPayload = (await weddingRes.json().catch(() => null)) as ApiEnvelope<{
        wedding: {
          id: string;
          title: string;
          location: {
            formattedAddress: string;
            city: string | null;
          };
          website: {
            slug: string;
            theme: WebsiteThemeId;
            isPublished: boolean;
            welcomeMessage?: string | null;
            showGallery: boolean;
          };
        };
      }> | null;

      if (!weddingRes.ok || !weddingPayload?.ok || !weddingPayload.data?.wedding) {
        setErrorMessage(
          weddingPayload?.error?.message ||
            "Could not create your wedding workspace. Please try again."
        );
        setSubmitting(false);
        return;
      }

      await refreshAuth();
      const createdWedding = weddingPayload.data.wedding;
      const starterEvents = buildStarterEvents(
        createdWedding.location.formattedAddress,
        createdWedding.location.city ?? city.trim(),
        createdWedding.title
      );
      seedOnboardingEvents(createdWedding.id, starterEvents);

      router.push("/dashboard");
      router.refresh();
    } catch {
      setErrorMessage("Unable to reach the server right now. Please try again.");
      setSubmitting(false);
    }
  }

  async function handleLogout() {
    await logout();
    setSessionUser(null);
    router.push("/login");
    router.refresh();
  }

  function handleNextOrSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isLastStage) {
      void handleLaunchWorkspace();
      return;
    }
    goToStage(stageIndex + 1);
  }

  return (
    <div className="min-h-[100dvh] bg-[#FAF8F5] text-[#18181B] flex flex-col">
      <header className="sticky top-0 z-40 h-16 bg-[#FAF8F5]/92 backdrop-blur-md border-b border-[#E7E2DA]">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex md:grid md:grid-cols-[1fr_auto_1fr] items-center justify-between gap-3">
          <div className="flex items-center min-w-0">
            <Link href="/" className="inline-flex items-center shrink-0 focus:outline-none">
              <BrandLogo size="sm" />
            </Link>
          </div>

          <nav
            aria-label="Onboarding progress"
            className="hidden md:flex items-center justify-self-center gap-1 rounded-full border border-[#E7E2DA] bg-white p-1"
          >
            {stages.map((stage, idx) => {
              const isCurrent = idx === stageIndex;
              const isCompleted = idx < stageIndex;
              const isAccessible = idx <= maxReachedIndex;
              return (
                <button
                  key={stage.id}
                  type="button"
                  disabled={!isAccessible && idx > stageIndex}
                  onClick={() => {
                    if (isAccessible) {
                      goToStage(idx);
                    }
                  }}
                  className={`inline-flex items-center gap-1.5 px-2.5 lg:px-3.5 py-1.5 rounded-full text-xs font-medium transition-all whitespace-nowrap ${
                    isCurrent
                      ? "bg-[#7C2D36] text-[#FAF8F5]"
                      : isCompleted
                        ? "text-[#18181B] hover:bg-[#F3EFE8] cursor-pointer"
                        : isAccessible
                          ? "text-[#57534E] hover:text-[#18181B] cursor-pointer"
                          : "text-[#57534E]/60 cursor-default"
                  }`}
                >
                  {isCompleted && <Check className="w-3.5 h-3.5 text-[#7C2D36]" strokeWidth={2} />}
                  <span>{stage.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="flex items-center justify-end gap-3 shrink-0">
            {sessionUser ? (
              <div className="flex items-center gap-3">
                <span className="hidden sm:inline text-xs font-medium text-[#57534E] truncate max-w-[160px]">
                  {sessionUser.name}
                </span>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#57534E] hover:text-[#18181B] transition-colors whitespace-nowrap cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" strokeWidth={1.6} />
                  Log out
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-3 sm:gap-4">
                <Link
                  href="/dashboard"
                  className="hidden sm:inline-flex text-xs font-medium text-[#57534E] hover:text-[#7C2D36] transition-colors whitespace-nowrap"
                >
                  Explore demo
                </Link>
                <Link
                  href="/login"
                  className="inline-flex items-center rounded-full border border-[#D8CEC2] bg-white hover:bg-[#F3EFE8] px-3.5 py-1.5 text-xs font-medium text-[#18181B] transition-colors whitespace-nowrap"
                >
                  Log in
                </Link>
              </div>
            )}
          </div>
        </div>
      </header>

      <div className="md:hidden border-b border-[#E7E2DA] bg-[#F3EFE8]/75 px-4 py-2.5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto">
          {stages.map((stage, idx) => {
            const isCurrent = idx === stageIndex;
            const isCompleted = idx < stageIndex;
            return (
              <button
                key={stage.id}
                type="button"
                disabled={idx > maxReachedIndex}
                onClick={() => {
                  if (idx <= maxReachedIndex) goToStage(idx);
                }}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium whitespace-nowrap shrink-0 ${
                  isCurrent
                    ? "bg-[#7C2D36] text-[#FAF8F5]"
                    : isCompleted
                      ? "bg-white border border-[#E7E2DA] text-[#18181B]"
                      : "text-[#57534E]/75"
                }`}
              >
                {isCompleted && <Check className="w-3 h-3 text-[#7C2D36]" strokeWidth={2} />}
                <span>{stage.label}</span>
              </button>
            );
          })}
        </div>
        <button
          type="button"
          onClick={() => setMobilePreviewOpen((prev) => !prev)}
          className="shrink-0 text-[11px] font-semibold text-[#7C2D36] underline decoration-[#B8863B] underline-offset-4 whitespace-nowrap cursor-pointer"
        >
          {mobilePreviewOpen ? "Hide preview" : "Live preview"}
        </button>
      </div>

      {mobilePreviewOpen && (
        <div className="lg:hidden border-b border-[#E7E2DA] bg-[#F3EFE8] p-4">
          <WeddingPreviewCard draft={draft} />
        </div>
      )}

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          <section className="lg:col-span-7">
            <form
              onSubmit={handleNextOrSubmit}
              noValidate
              className="rounded-2xl border border-[#E7E2DA] bg-white p-5 sm:p-8 lg:p-10 shadow-[0_24px_60px_-24px_rgba(24,24,27,0.06)]"
            >
              <AnimatePresence mode="wait">
                {currentStage.id === "couple" && (
                  <motion.div
                    key="stage-couple"
                    initial={reduceMotion ? false : { opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={reduceMotion ? undefined : { opacity: 0, y: -8 }}
                    transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                  >
                    <h1 className="font-serif text-3xl sm:text-[40px] leading-[1.1] tracking-[-0.015em] font-medium text-[#18181B]">
                      Name your celebration and set the{" "}
                      <em className="italic font-normal text-[#7C2D36] pb-1 inline-block">
                        date.
                      </em>
                    </h1>
                    <p className="mt-2.5 text-sm sm:text-[15px] leading-[1.6] text-[#57534E] max-w-lg">
                      Start with the couple details, wedding date, and city. Your shared workspace
                      and guest website address adapt live as you type.
                    </p>

                    <div className="mt-7 space-y-5">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="flex flex-col gap-2">
                          <label
                            htmlFor="ob-bride"
                            className="text-[13px] font-medium text-[#18181B]"
                          >
                            Bride&apos;s name
                          </label>
                          <input
                            id="ob-bride"
                            type="text"
                            value={brideName}
                            onChange={(e) => {
                              setBrideName(e.target.value);
                              if (errorMessage) setErrorMessage(null);
                            }}
                            placeholder="e.g. Princi"
                            className={FIELD_INPUT_CLASS}
                          />
                        </div>

                        <div className="flex flex-col gap-2">
                          <label
                            htmlFor="ob-groom"
                            className="text-[13px] font-medium text-[#18181B]"
                          >
                            Groom&apos;s name
                          </label>
                          <input
                            id="ob-groom"
                            type="text"
                            value={groomName}
                            onChange={(e) => {
                              setGroomName(e.target.value);
                              if (errorMessage) setErrorMessage(null);
                            }}
                            placeholder="e.g. Sumit"
                            className={FIELD_INPUT_CLASS}
                          />
                        </div>
                      </div>

                      <div className="flex flex-col gap-2">
                        <div className="flex items-center justify-between gap-2">
                          <label
                            htmlFor="ob-title"
                            className="text-[13px] font-medium text-[#18181B]"
                          >
                            Workspace title
                          </label>
                          <span className="text-xs text-[#57534E]">Optional</span>
                        </div>
                        <input
                          id="ob-title"
                          type="text"
                          value={title}
                          onChange={(e) => setTitle(e.target.value)}
                          placeholder={suggestedTitle}
                          className={FIELD_INPUT_CLASS}
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="flex flex-col gap-2">
                          <label
                            htmlFor="ob-date"
                            className="text-[13px] font-medium text-[#18181B]"
                          >
                            Wedding date
                          </label>
                          <input
                            id="ob-date"
                            type="date"
                            value={weddingDate}
                            onChange={(e) => {
                              setWeddingDate(e.target.value);
                              if (errorMessage) setErrorMessage(null);
                            }}
                            className={`${FIELD_INPUT_CLASS} tabular-nums`}
                          />
                        </div>

                        <div className="flex flex-col gap-2">
                          <label
                            htmlFor="ob-tz"
                            className="text-[13px] font-medium text-[#18181B]"
                          >
                            Timezone
                          </label>
                          <div className="flex">
                            <select
                              id="ob-tz"
                              value={timeZone}
                              onChange={(e) => setTimeZone(e.target.value)}
                              className="h-[44px] leading-[42px] w-full rounded-xl border border-[#D8CEC2] bg-[#FAF8F5]/65 px-3.5 pr-2 text-sm text-[#18181B] whitespace-nowrap overflow-hidden text-ellipsis focus:bg-white focus-visible:outline-none focus-visible:border-burgundy focus-visible:ring-[3px] focus-visible:ring-burgundy/20"
                            >
                              {COMMON_TIMEZONES.map((tz) => (
                                <option key={tz} value={tz}>
                                  {tz}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="flex flex-col gap-2">
                          <label
                            htmlFor="ob-city"
                            className="text-[13px] font-medium text-[#18181B]"
                          >
                            Wedding city
                          </label>
                          <input
                            id="ob-city"
                            type="text"
                            value={city}
                            onChange={(e) => {
                              setCity(e.target.value);
                              if (errorMessage) setErrorMessage(null);
                            }}
                            placeholder="e.g. Kalyan"
                            className={FIELD_INPUT_CLASS}
                          />
                        </div>

                        <div className="flex flex-col gap-2">
                          <div className="flex items-center justify-between gap-2">
                            <label
                              htmlFor="ob-state"
                              className="text-[13px] font-medium text-[#18181B]"
                            >
                              State
                            </label>
                            <span className="text-xs text-[#57534E]">Optional</span>
                          </div>
                          <input
                            id="ob-state"
                            type="text"
                            value={stateName}
                            onChange={(e) => setStateName(e.target.value)}
                            placeholder="e.g. Maharashtra"
                            className={FIELD_INPUT_CLASS}
                          />
                        </div>
                      </div>

                      <div className="pt-1">
                        <div className="text-xs text-[#57534E] mb-2 flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-[#B8863B]" strokeWidth={1.6} />
                          <span>Popular celebration cities</span>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {CITY_PRESETS.map((preset) => {
                            const active =
                              city.trim().toLowerCase() === preset.city.toLowerCase();
                            return (
                              <button
                                key={preset.city}
                                type="button"
                                onClick={() => {
                                  setCity(preset.city);
                                  setStateName(preset.state);
                                  if (errorMessage) setErrorMessage(null);
                                }}
                                className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                                  active
                                    ? "border-[#7C2D36] bg-[#7C2D36]/8 text-[#7C2D36]"
                                    : "border-[#E7E2DA] bg-[#FAF8F5] text-[#57534E] hover:text-[#18181B] hover:border-[#D8CEC2]"
                                }`}
                              >
                                {preset.city}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )}

                {currentStage.id === "rituals" && (
                  <motion.div
                    key="stage-rituals"
                    initial={reduceMotion ? false : { opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={reduceMotion ? undefined : { opacity: 0, y: -8 }}
                    transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                  >
                    <h1 className="font-serif text-3xl sm:text-[40px] leading-[1.1] tracking-[-0.015em] font-medium text-[#18181B]">
                      Choose your{" "}
                      <em className="italic font-normal text-[#7C2D36] pb-1 inline-block">
                        rituals
                      </em>{" "}
                      and ceremonies.
                    </h1>
                    <p className="mt-2.5 text-sm sm:text-[15px] leading-[1.6] text-[#57534E] max-w-lg">
                      Select the functions your families are hosting. Guests will only see the
                      ceremonies they are individually invited to.
                    </p>

                    <div className="mt-6 flex flex-wrap gap-2">
                      {ceremonies.map((item) => (
                        <button
                          key={item.type}
                          type="button"
                          onClick={() => toggleCeremony(item.type)}
                          aria-pressed={item.selected}
                          className={`min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium border transition-all cursor-pointer whitespace-nowrap ${
                            item.selected
                              ? "border-[#65222A] bg-[#7C2D36] text-[#FAF8F5]"
                              : "border-[#D8CEC2] bg-[#FAF8F5] text-[#57534E] hover:text-[#18181B] hover:bg-[#F3EFE8]"
                          }`}
                        >
                          {item.selected && <Check className="w-3.5 h-3.5" strokeWidth={2} />}
                          <span>{item.name}</span>
                        </button>
                      ))}
                    </div>

                    <div className="mt-6 space-y-3">
                      {selectedCeremonies.length === 0 ? (
                        <div className="rounded-xl border border-dashed border-[#D8CEC2] bg-[#FAF8F5] p-6 text-center">
                          <CalendarDays
                            className="w-5 h-5 text-[#B8863B] mx-auto"
                            strokeWidth={1.6}
                          />
                          <p className="mt-2 text-sm font-medium text-[#18181B]">
                            No ceremonies selected yet
                          </p>
                          <p className="mt-1 text-xs text-[#57534E]">
                            Pick rituals above to pre-fill your itinerary, or continue and add
                            custom events inside your workspace.
                          </p>
                        </div>
                      ) : (
                        selectedCeremonies.map((item) => {
                          const computedDate = weddingDate
                            ? addDaysToIsoDate(weddingDate, item.dayOffset)
                            : "";
                          return (
                            <div
                              key={item.type}
                              className="rounded-xl border border-[#E7E2DA] bg-[#FAF8F5]/70 p-4 space-y-3"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                  <span className="font-serif text-xl font-medium text-[#18181B]">
                                    {item.name}
                                  </span>
                                  <span className="text-xs text-[#57534E] tabular-nums">
                                    {computedDate || "Date synced to wedding"}
                                  </span>
                                </div>
                                <span className="text-[11px] font-medium text-[#7C2D36] px-2.5 py-0.5 rounded-full border border-[#E7E2DA] bg-white">
                                  {item.dressCode}
                                </span>
                              </div>

                              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                                <div className="sm:col-span-4 flex flex-col gap-1.5">
                                  <label
                                    htmlFor={`ob-day-${item.type}`}
                                    className="text-xs font-medium text-[#57534E]"
                                  >
                                    Schedule day
                                  </label>
                                  <div className="flex">
                                    <select
                                      id={`ob-day-${item.type}`}
                                      value={item.dayOffset}
                                      onChange={(e) =>
                                        updateCeremonyField(item.type, {
                                          dayOffset: Number(e.target.value),
                                        })
                                      }
                                      className="h-[40px] leading-[38px] w-full rounded-xl border border-[#D8CEC2] bg-white px-3 pr-2 text-xs font-medium text-[#18181B] whitespace-nowrap overflow-hidden text-ellipsis focus-visible:outline-none focus-visible:border-burgundy"
                                    >
                                      {DAY_OFFSET_OPTIONS.map((opt) => (
                                        <option key={opt.value} value={opt.value}>
                                          {opt.label}
                                        </option>
                                      ))}
                                    </select>
                                  </div>
                                </div>

                                <div className="sm:col-span-3 flex flex-col gap-1.5">
                                  <label
                                    htmlFor={`ob-time-${item.type}`}
                                    className="text-xs font-medium text-[#57534E]"
                                  >
                                    Start time
                                  </label>
                                  <input
                                    id={`ob-time-${item.type}`}
                                    type="time"
                                    value={item.time}
                                    onChange={(e) =>
                                      updateCeremonyField(item.type, { time: e.target.value })
                                    }
                                    className="h-[40px] w-full rounded-xl border border-[#D8CEC2] bg-white px-3 text-xs font-medium text-[#18181B] tabular-nums focus-visible:outline-none focus-visible:border-burgundy"
                                  />
                                </div>

                                <div className="sm:col-span-5 flex flex-col gap-1.5">
                                  <label
                                    htmlFor={`ob-venue-${item.type}`}
                                    className="text-xs font-medium text-[#57534E]"
                                  >
                                    Venue (optional)
                                  </label>
                                  <input
                                    id={`ob-venue-${item.type}`}
                                    type="text"
                                    value={item.venueName}
                                    onChange={(e) =>
                                      updateCeremonyField(item.type, {
                                        venueName: e.target.value,
                                      })
                                    }
                                    placeholder={
                                      city.trim()
                                        ? `e.g. Courtyard Lawn, ${city.trim()}`
                                        : "e.g. Courtyard Lawn"
                                    }
                                    className="h-[40px] w-full rounded-xl border border-[#D8CEC2] bg-white px-3 text-xs text-[#18181B] placeholder:text-[#6B655E] focus-visible:outline-none focus-visible:border-burgundy"
                                  />
                                </div>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </motion.div>
                )}

                {currentStage.id === "style" && (
                  <motion.div
                    key="stage-style"
                    initial={reduceMotion ? false : { opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={reduceMotion ? undefined : { opacity: 0, y: -8 }}
                    transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                  >
                    <h1 className="font-serif text-3xl sm:text-[40px] leading-[1.1] tracking-[-0.015em] font-medium text-[#18181B]">
                      Tailor your wedding{" "}
                      <em className="italic font-normal text-[#7C2D36] pb-1 inline-block">
                        stationery
                      </em>{" "}
                      and welcome note.
                    </h1>
                    <p className="mt-2.5 text-sm sm:text-[15px] leading-[1.6] text-[#57534E] max-w-lg">
                      Choose a theme for your public website and invitation preview. You can switch
                      themes or edit your note anytime.
                    </p>

                    <div className="mt-6 grid grid-cols-1 gap-3">
                      {WEBSITE_THEMES.map((theme) => {
                        const selected = themeId === theme.id;
                        return (
                          <button
                            key={theme.id}
                            type="button"
                            onClick={() => setThemeId(theme.id)}
                            aria-pressed={selected}
                            className={`w-full rounded-2xl border p-4 text-left transition-all cursor-pointer flex items-start justify-between gap-4 ${
                              selected
                                ? "border-[#7C2D36] bg-[#FAF8F5] ring-1 ring-[#7C2D36]/20"
                                : "border-[#E7E2DA] bg-white hover:border-[#D8CEC2]"
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2.5">
                                <span className="font-serif text-xl font-medium text-[#18181B]">
                                  {theme.name}
                                </span>
                                {selected && (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#7C2D36] text-[11px] font-medium text-[#FAF8F5]">
                                    <Check className="w-3 h-3" strokeWidth={2} />
                                    Selected
                                  </span>
                                )}
                              </div>
                              <p className="mt-1 text-xs font-medium text-[#7C2D36]">
                                {theme.tagline}
                              </p>
                              <p className="mt-1 text-xs leading-relaxed text-[#57534E]">
                                {theme.description}
                              </p>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0 pt-1">
                              {theme.swatches.map((hex) => (
                                <span
                                  key={hex}
                                  className="w-5 h-5 rounded-full border border-[#D8CEC2]"
                                  style={{ backgroundColor: hex }}
                                  aria-hidden="true"
                                />
                              ))}
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    <div className="mt-6 flex flex-col gap-2">
                      <div className="flex items-center justify-between gap-2">
                        <label
                          htmlFor="ob-welcome"
                          className="text-[13px] font-medium text-[#18181B]"
                        >
                          Couple welcome note
                        </label>
                        <span className="text-xs text-[#57534E]">Optional</span>
                      </div>
                      <textarea
                        id="ob-welcome"
                        rows={3}
                        value={welcomeMessage}
                        onChange={(e) => setWelcomeMessage(e.target.value)}
                        placeholder={WELCOME_STARTERS[0]}
                        className="w-full rounded-xl border border-[#D8CEC2] bg-[#FAF8F5]/65 px-4 py-3 text-sm text-[#18181B] placeholder:text-[#6B655E] focus:bg-white focus-visible:outline-none focus-visible:border-burgundy focus-visible:ring-[3px] focus-visible:ring-burgundy/20"
                      />
                      <div className="flex flex-wrap items-center gap-2 pt-0.5">
                        <span className="text-xs text-[#57534E]">Try a starter note:</span>
                        {WELCOME_STARTERS.map((starter, idx) => (
                          <button
                            key={starter}
                            type="button"
                            onClick={() => setWelcomeMessage(starter)}
                            className="px-3 py-1 rounded-full border border-[#E7E2DA] bg-[#FAF8F5] hover:border-[#D8CEC2] text-xs font-medium text-[#57534E] hover:text-[#18181B] transition-colors cursor-pointer"
                          >
                            {idx === 0 ? "Warm family invite" : "Prayers & gratitude"}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="mt-6 rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] p-4 flex items-center justify-between gap-4">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 text-sm font-medium text-[#18181B]">
                          <Globe className="w-4 h-4 text-[#7C2D36] shrink-0" strokeWidth={1.6} />
                          <span>Publish wedding website right away</span>
                        </div>
                        <p className="mt-0.5 text-xs text-[#57534E]">
                          Keep off to preview privately inside your dashboard before sharing.
                        </p>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={isPublished}
                        aria-label="Publish wedding website right away"
                        onClick={() => setIsPublished((prev) => !prev)}
                        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors cursor-pointer ${
                          isPublished
                            ? "border-[#65222A] bg-[#7C2D36]"
                            : "border-[#D8CEC2] bg-[#E7E2DA]"
                        }`}
                      >
                        <span
                          className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition-transform ${
                            isPublished ? "translate-x-6" : "translate-x-1"
                          }`}
                        />
                      </button>
                    </div>
                  </motion.div>
                )}

                {currentStage.id === "account" && (
                  <motion.div
                    key="stage-account"
                    initial={reduceMotion ? false : { opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={reduceMotion ? undefined : { opacity: 0, y: -8 }}
                    transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                  >
                    <h1 className="font-serif text-3xl sm:text-[40px] leading-[1.1] tracking-[-0.015em] font-medium text-[#18181B]">
                      Save and launch your{" "}
                      <em className="italic font-normal text-[#7C2D36] pb-1 inline-block">
                        workspace.
                      </em>
                    </h1>
                    <p className="mt-2.5 text-sm sm:text-[15px] leading-[1.6] text-[#57534E] max-w-lg">
                      Create your coordinator account to save your wedding profile, starter
                      ceremonies, and guest website.
                    </p>

                    <div className="mt-6 rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                      <div className="flex items-center gap-2.5 text-[#18181B]">
                        <Heart className="w-4 h-4 text-[#7C2D36] shrink-0" strokeWidth={1.6} />
                        <span className="font-medium">
                          {title.trim() || `${groomName.trim()} & ${brideName.trim()}`}
                        </span>
                        <span className="text-[#57534E]">
                          ({selectedCeremonies.length}{" "}
                          {selectedCeremonies.length === 1 ? "ritual" : "rituals"})
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => goToStage(0)}
                        className="font-medium text-[#7C2D36] underline decoration-[#B8863B] underline-offset-4 cursor-pointer"
                      >
                        Edit details
                      </button>
                    </div>

                    {!isUserSignedIn ? (
                      <div className="mt-6 space-y-4">
                        <div className="flex flex-col gap-2">
                          <label
                            htmlFor="ob-acc-name"
                            className="text-[13px] font-medium text-[#18181B]"
                          >
                            Your full name
                          </label>
                          <input
                            id="ob-acc-name"
                            type="text"
                            autoComplete="name"
                            value={accountName}
                            onChange={(e) => {
                              setAccountName(e.target.value);
                              if (errorMessage) setErrorMessage(null);
                            }}
                            placeholder="e.g. Sumit Raj"
                            className={FIELD_INPUT_CLASS}
                          />
                        </div>

                        <div className="flex flex-col gap-2">
                          <label
                            htmlFor="ob-acc-email"
                            className="text-[13px] font-medium text-[#18181B]"
                          >
                            Email address
                          </label>
                          <input
                            id="ob-acc-email"
                            type="email"
                            autoComplete="email"
                            inputMode="email"
                            value={accountEmail}
                            onChange={(e) => {
                              setAccountEmail(e.target.value);
                              if (errorMessage) setErrorMessage(null);
                              if (emailAlreadyExists) setEmailAlreadyExists(false);
                            }}
                            placeholder="you@example.com"
                            className={FIELD_INPUT_CLASS}
                          />
                        </div>

                        <div className="flex flex-col gap-2">
                          <div className="flex items-center justify-between gap-2">
                            <label
                              htmlFor="ob-acc-password"
                              className="text-[13px] font-medium text-[#18181B]"
                            >
                              Password
                            </label>
                            <span className="text-xs text-[#57534E]">Minimum 8 characters</span>
                          </div>
                          <div className="relative">
                            <input
                              id="ob-acc-password"
                              type={showPassword ? "text" : "password"}
                              autoComplete="new-password"
                              value={accountPassword}
                              onChange={(e) => {
                                setAccountPassword(e.target.value);
                                if (errorMessage) setErrorMessage(null);
                              }}
                              placeholder="Create a password"
                              className={`${FIELD_INPUT_CLASS} pr-11`}
                            />
                            <button
                              type="button"
                              onClick={() => setShowPassword((prev) => !prev)}
                              aria-label={showPassword ? "Hide password" : "Show password"}
                              aria-pressed={showPassword}
                              className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-[#57534E] hover:text-[#18181B] hover:bg-[#F3EFE8] transition-colors cursor-pointer"
                            >
                              {showPassword ? (
                                <EyeOff className="w-4 h-4" strokeWidth={1.6} />
                              ) : (
                                <Eye className="w-4 h-4" strokeWidth={1.6} />
                              )}
                            </button>
                          </div>
                        </div>

                        <p className="text-xs text-[#57534E]">
                          Already have an account?{" "}
                          <Link
                            href="/login"
                            className="font-semibold text-[#7C2D36] underline decoration-[#B8863B] underline-offset-4"
                          >
                            Log in
                          </Link>{" "}
                          or try{" "}
                          <Link
                            href="/dashboard"
                            className="font-medium text-[#18181B] underline decoration-[#D8CEC2] underline-offset-4 hover:text-[#7C2D36]"
                          >
                            Explore demo
                          </Link>
                          .
                        </p>
                      </div>
                    ) : (
                      <div className="mt-6 rounded-xl border border-[#B8863B]/45 bg-[#FAF8F5] p-4 text-sm text-[#18181B]">
                        Signed in as <span className="font-semibold">{sessionUser?.name}</span>.
                        Click below to finish creating your wedding workspace.
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>

              <div aria-live="polite" className="mt-5">
                {errorMessage && (
                  <div
                    role="alert"
                    className="rounded-xl border border-[#B85C5A]/45 bg-[#FDF4F4] px-4 py-3 text-[13px] leading-snug text-[#9E3434] flex items-start gap-2.5"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#9E3434]" strokeWidth={1.75} />
                    <div>
                      <span>{errorMessage}</span>
                      {emailAlreadyExists && (
                        <div className="mt-1">
                          <Link
                            href="/login"
                            className="font-semibold text-[#7C2D36] underline decoration-[#B8863B] underline-offset-4"
                          >
                            Log in with your existing account
                          </Link>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div className="mt-7 pt-6 border-t border-[#E7E2DA] flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3">
                {stageIndex > 0 ? (
                  <button
                    type="button"
                    onClick={() => goToStage(stageIndex - 1)}
                    disabled={submitting}
                    className="min-h-[44px] w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full border border-[#D8CEC2] bg-[#FAF8F5] hover:bg-[#F3EFE8] active:scale-[0.99] px-5 py-2.5 text-sm font-medium text-[#18181B] transition-all whitespace-nowrap cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4 shrink-0" strokeWidth={1.6} />
                    Back
                  </button>
                ) : (
                  <Link
                    href="/dashboard"
                    className="min-h-[44px] inline-flex items-center justify-center sm:justify-start text-xs font-medium text-[#57534E] hover:text-[#7C2D36] transition-colors whitespace-nowrap"
                  >
                    Explore demo
                  </Link>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  aria-busy={submitting}
                  className="min-h-[44px] w-full sm:w-auto whitespace-nowrap inline-flex items-center justify-center gap-2 rounded-full border border-[#531B22] bg-gradient-to-b from-[#8F3843] via-[#7C2D36] to-[#65222A] hover:from-[#9A3E4A] hover:via-[#86323C] hover:to-[#6D252E] active:scale-[0.99] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-burgundy/25 disabled:opacity-70 disabled:cursor-not-allowed px-7 py-2.5 text-sm font-medium text-[#FAF8F5] shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_3px_8px_rgba(74,25,32,0.22)] transition-all cursor-pointer"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 shrink-0 animate-spin" strokeWidth={1.75} />
                      Launching workspace...
                    </>
                  ) : isLastStage ? (
                    <>
                      <Sparkles className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                      Launch Workspace
                    </>
                  ) : (
                    <>
                      Continue
                      <ArrowRight className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                    </>
                  )}
                </button>
              </div>
            </form>
          </section>

          <aside className="hidden lg:block lg:col-span-5 lg:sticky lg:top-24">
            <WeddingPreviewCard draft={draft} />
          </aside>
        </div>
      </main>
    </div>
  );
}
