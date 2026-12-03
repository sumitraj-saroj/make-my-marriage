"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Loader2, LogOut } from "lucide-react";
import { COMMON_TIMEZONES } from "@/lib/workspace/labels";
import { useWorkspace } from "@/lib/workspace/store";

interface CreateWeddingFormProps {
  userName: string;
}

interface CreateWeddingResponse {
  ok: boolean;
  error?: {
    message?: string;
  };
}

export function CreateWeddingForm({ userName }: CreateWeddingFormProps) {
  const router = useRouter();
  const { refreshAuth, logout } = useWorkspace();

  const [brideName, setBrideName] = useState("");
  const [groomName, setGroomName] = useState("");
  const [title, setTitle] = useState("");
  const [weddingDate, setWeddingDate] = useState("");
  const [timeZone, setTimeZone] = useState("Asia/Kolkata");
  const [city, setCity] = useState("");
  const [stateName, setStateName] = useState("");
  const [description, setDescription] = useState("");

  const [fieldError, setFieldError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const suggestedTitle =
    groomName.trim() && brideName.trim()
      ? `${groomName.trim()} & ${brideName.trim()}`
      : "e.g. Sumit & Princi";

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    if (!brideName.trim() || !groomName.trim()) {
      setFieldError("Please enter both the bride's and groom's names.");
      return;
    }
    if (!weddingDate) {
      setFieldError("Please select your wedding date.");
      return;
    }
    if (!city.trim()) {
      setFieldError("Please enter your wedding city.");
      return;
    }

    setFieldError(null);
    setSubmitting(true);

    const formattedAddress = stateName.trim()
      ? `${city.trim()}, ${stateName.trim()}, India`
      : `${city.trim()}, India`;

    try {
      const response = await fetch("/api/weddings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          brideName: brideName.trim(),
          groomName: groomName.trim(),
          title: title.trim() || `${groomName.trim()} & ${brideName.trim()}`,
          description: description.trim() || undefined,
          weddingDate,
          timeZone,
          location: {
            formattedAddress,
            city: city.trim(),
            state: stateName.trim() || null,
            country: "India",
          },
        }),
      });

      const payload = (await response.json().catch(() => null)) as CreateWeddingResponse | null;
      if (!response.ok || !payload?.ok) {
        setFieldError(payload?.error?.message || "Could not create your wedding workspace.");
        setSubmitting(false);
        return;
      }

      await refreshAuth();
      router.push("/dashboard");
      router.refresh();
    } catch {
      setFieldError("Unable to reach the server right now. Please try again.");
      setSubmitting(false);
    }
  }

  async function handleLogout() {
    await logout();
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="w-full max-w-[500px] rounded-2xl border border-[#E7E2DA] bg-white p-5 sm:p-7 md:p-9 shadow-[0_24px_60px_-24px_rgba(24,24,27,0.08)]">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#7C2D36]">
            Welcome, {userName}
          </p>
          <h1 className="mt-1.5 font-serif text-[30px] md:text-[36px] leading-[1.08] tracking-[-0.015em] font-medium text-[#18181B]">
            Set up your wedding
          </h1>
          <p className="mt-2 text-sm leading-[1.6] text-[#44403C]">
            Create your shared family workspace. You can invite parents and coordinators right after.
          </p>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="shrink-0 inline-flex items-center gap-1.5 text-xs font-medium text-[#57534E] hover:text-[#18181B] transition-colors cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" strokeWidth={1.6} />
          Log out
        </button>
      </div>

      <form onSubmit={handleSubmit} noValidate className="mt-7 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="cw-bride" className="block text-[13px] font-medium text-[#18181B]">
              Bride&apos;s name
            </label>
            <input
              id="cw-bride"
              type="text"
              value={brideName}
              onChange={(e) => {
                setBrideName(e.target.value);
                if (fieldError) setFieldError(null);
              }}
              placeholder="e.g. Princi"
              className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#D8CEC2] bg-[#FAF8F5]/65 px-4 py-2.5 text-sm text-[#18181B] placeholder:text-[#6B655E] focus:bg-white focus-visible:outline-none focus-visible:border-burgundy focus-visible:ring-[3px] focus-visible:ring-burgundy/20"
            />
          </div>

          <div>
            <label htmlFor="cw-groom" className="block text-[13px] font-medium text-[#18181B]">
              Groom&apos;s name
            </label>
            <input
              id="cw-groom"
              type="text"
              value={groomName}
              onChange={(e) => {
                setGroomName(e.target.value);
                if (fieldError) setFieldError(null);
              }}
              placeholder="e.g. Sumit"
              className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#D8CEC2] bg-[#FAF8F5]/65 px-4 py-2.5 text-sm text-[#18181B] placeholder:text-[#6B655E] focus:bg-white focus-visible:outline-none focus-visible:border-burgundy focus-visible:ring-[3px] focus-visible:ring-burgundy/20"
            />
          </div>
        </div>

        <div>
          <label htmlFor="cw-title" className="block text-[13px] font-medium text-[#18181B]">
            Workspace title <span className="text-[#57534E] font-normal">(optional)</span>
          </label>
          <input
            id="cw-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={suggestedTitle}
            className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#D8CEC2] bg-[#FAF8F5]/65 px-4 py-2.5 text-sm text-[#18181B] placeholder:text-[#6B655E] focus:bg-white focus-visible:outline-none focus-visible:border-burgundy focus-visible:ring-[3px] focus-visible:ring-burgundy/20"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="cw-date" className="block text-[13px] font-medium text-[#18181B]">
              Wedding date
            </label>
            <input
              id="cw-date"
              type="date"
              value={weddingDate}
              onChange={(e) => {
                setWeddingDate(e.target.value);
                if (fieldError) setFieldError(null);
              }}
              className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#D8CEC2] bg-[#FAF8F5]/65 px-4 py-2.5 text-sm text-[#18181B] tabular-nums focus:bg-white focus-visible:outline-none focus-visible:border-burgundy focus-visible:ring-[3px] focus-visible:ring-burgundy/20"
            />
          </div>

          <div>
            <label htmlFor="cw-tz" className="block text-[13px] font-medium text-[#18181B]">
              Timezone
            </label>
            <div className="flex mt-1.5">
              <select
                id="cw-tz"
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
          <div>
            <label htmlFor="cw-city" className="block text-[13px] font-medium text-[#18181B]">
              City
            </label>
            <input
              id="cw-city"
              type="text"
              value={city}
              onChange={(e) => {
                setCity(e.target.value);
                if (fieldError) setFieldError(null);
              }}
              placeholder="e.g. Kalyan"
              className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#D8CEC2] bg-[#FAF8F5]/65 px-4 py-2.5 text-sm text-[#18181B] placeholder:text-[#6B655E] focus:bg-white focus-visible:outline-none focus-visible:border-burgundy focus-visible:ring-[3px] focus-visible:ring-burgundy/20"
            />
          </div>

          <div>
            <label htmlFor="cw-state" className="block text-[13px] font-medium text-[#18181B]">
              State <span className="text-[#57534E] font-normal">(optional)</span>
            </label>
            <input
              id="cw-state"
              type="text"
              value={stateName}
              onChange={(e) => setStateName(e.target.value)}
              placeholder="e.g. Maharashtra"
              className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#D8CEC2] bg-[#FAF8F5]/65 px-4 py-2.5 text-sm text-[#18181B] placeholder:text-[#6B655E] focus:bg-white focus-visible:outline-none focus-visible:border-burgundy focus-visible:ring-[3px] focus-visible:ring-burgundy/20"
            />
          </div>
        </div>

        <div>
          <label htmlFor="cw-desc" className="block text-[13px] font-medium text-[#18181B]">
            Welcome note <span className="text-[#57534E] font-normal">(optional)</span>
          </label>
          <textarea
            id="cw-desc"
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Three days of rituals, music, and family warmth."
            className="mt-1.5 w-full rounded-xl border border-[#D8CEC2] bg-[#FAF8F5]/65 px-4 py-2.5 text-sm text-[#18181B] placeholder:text-[#6B655E] focus:bg-white focus-visible:outline-none focus-visible:border-burgundy focus-visible:ring-[3px] focus-visible:ring-burgundy/20"
          />
        </div>

        <div aria-live="polite">
          {fieldError && (
            <div
              role="alert"
              className="rounded-xl border border-[#B85C5A]/45 bg-[#FDF4F4] px-4 py-3 text-[13px] leading-snug text-[#9E3434] flex items-start gap-2.5"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#9E3434]" strokeWidth={1.75} />
              <span>{fieldError}</span>
            </div>
          )}
        </div>

        <button
          type="submit"
          disabled={submitting}
          aria-busy={submitting}
          className="mt-2 min-h-[44px] w-full whitespace-nowrap inline-flex items-center justify-center gap-2 rounded-full border border-[#65222A] bg-burgundy hover:bg-[#6B252D] active:bg-[#5E1F27] active:translate-y-[0.5px] active:scale-[0.99] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-burgundy/25 disabled:opacity-70 disabled:cursor-not-allowed px-6 py-3 text-[15px] font-medium text-[#FAF8F5] shadow-[inset_0_1px_0_rgba(255,255,255,0.16),0_2px_6px_rgba(74,25,32,0.14)] transition-all cursor-pointer"
        >
          {submitting ? (
            <>
              <Loader2 className="w-4 h-4 shrink-0 animate-spin text-[#FAF8F5]/90" strokeWidth={1.75} />
              Creating workspace...
            </>
          ) : (
            "Create Wedding Workspace"
          )}
        </button>
      </form>
    </div>
  );
}
