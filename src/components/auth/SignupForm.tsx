"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, Eye, EyeOff, Loader2 } from "lucide-react";
import { isValidEmail } from "@/lib/workspace/helpers";
import { useWorkspace } from "@/lib/workspace/store";

interface SignupApiResponse {
  ok: boolean;
  data?: {
    hasWedding: boolean;
  };
  error?: {
    code?: string;
    message?: string;
    details?: {
      subCode?: string;
    };
  };
}

export function SignupForm() {
  const router = useRouter();
  const { refreshAuth } = useWorkspace();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [nameError, setNameError] = useState<string | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [emailAlreadyExists, setEmailAlreadyExists] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  function validate(): boolean {
    let valid = true;
    const trimmedName = name.trim();
    const trimmedEmail = email.trim();

    if (trimmedName.length < 2) {
      setNameError("Please enter your full name (at least 2 characters).");
      valid = false;
    } else if (trimmedName.length > 100) {
      setNameError("Name must be 100 characters or fewer.");
      valid = false;
    } else {
      setNameError(null);
    }

    if (!trimmedEmail || !isValidEmail(trimmedEmail)) {
      setEmailError("Please enter a valid email address.");
      valid = false;
    } else {
      setEmailError(null);
    }

    if (password.length < 8) {
      setPasswordError("Password must be at least 8 characters.");
      valid = false;
    } else if (password.length > 128) {
      setPasswordError("Password must be 128 characters or fewer.");
      valid = false;
    } else {
      setPasswordError(null);
    }

    return valid;
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    setAuthError(null);
    setEmailAlreadyExists(false);

    if (!validate()) {
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          password,
        }),
      });

      const payload = (await response.json().catch(() => null)) as SignupApiResponse | null;

      if (!response.ok || !payload?.ok) {
        if (payload?.error?.details?.subCode === "EMAIL_ALREADY_EXISTS") {
          setEmailAlreadyExists(true);
        }
        setAuthError(
          payload?.error?.message || "Could not create your account. Please try again."
        );
        setSubmitting(false);
        return;
      }

      await refreshAuth();
      router.push("/create-wedding");
      router.refresh();
    } catch {
      setAuthError("Unable to reach the server right now. Please try again.");
      setSubmitting(false);
    }
  }

  return (
    <div className="w-full max-w-[440px] rounded-2xl border border-[#E7E2DA] bg-white p-5 sm:p-7 md:p-9 shadow-[0_24px_60px_-24px_rgba(24,24,27,0.08)]">
      <div>
        <h1 className="font-serif text-[30px] md:text-[38px] leading-[1.08] tracking-[-0.015em] font-medium text-[#18181B]">
          Create your account
        </h1>
        <p className="mt-2 text-sm leading-[1.6] text-[#44403C]">
          Start a calm, shared workspace for your family&apos;s wedding planning.
        </p>
      </div>

      <form onSubmit={handleSubmit} noValidate className="mt-7">
        <div>
          <label htmlFor="signup-name" className="block text-[13px] font-medium text-[#18181B]">
            Full name
          </label>
          <input
            id="signup-name"
            name="name"
            type="text"
            autoComplete="name"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (nameError) setNameError(null);
              if (authError) setAuthError(null);
            }}
            placeholder="e.g. Sumit Raj"
            aria-invalid={Boolean(nameError)}
            aria-describedby={nameError ? "signup-name-error" : undefined}
            className={`mt-2 min-h-[44px] w-full rounded-xl border bg-[#FAF8F5]/65 px-4 py-3 text-sm text-[#18181B] placeholder:text-[#6B655E] transition-colors focus:bg-white focus-visible:outline-none focus-visible:ring-[3px] ${
              nameError
                ? "border-[#B85C5A] focus-visible:border-[#9E3434] focus-visible:ring-[#9E3434]/20"
                : "border-[#D8CEC2] focus-visible:border-burgundy focus-visible:ring-burgundy/20"
            }`}
          />
          <div id="signup-name-error" aria-live="polite">
            {nameError && (
              <p className="mt-1.5 text-[13px] font-medium text-[#9E3434]">{nameError}</p>
            )}
          </div>
        </div>

        <div className="mt-5">
          <label htmlFor="signup-email" className="block text-[13px] font-medium text-[#18181B]">
            Email address
          </label>
          <input
            id="signup-email"
            name="email"
            type="email"
            autoComplete="email"
            inputMode="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (emailError) setEmailError(null);
              if (authError) setAuthError(null);
              if (emailAlreadyExists) setEmailAlreadyExists(false);
            }}
            placeholder="you@example.com"
            aria-invalid={Boolean(emailError)}
            aria-describedby={emailError ? "signup-email-error" : undefined}
            className={`mt-2 min-h-[44px] w-full rounded-xl border bg-[#FAF8F5]/65 px-4 py-3 text-sm text-[#18181B] placeholder:text-[#6B655E] transition-colors focus:bg-white focus-visible:outline-none focus-visible:ring-[3px] ${
              emailError
                ? "border-[#B85C5A] focus-visible:border-[#9E3434] focus-visible:ring-[#9E3434]/20"
                : "border-[#D8CEC2] focus-visible:border-burgundy focus-visible:ring-burgundy/20"
            }`}
          />
          <div id="signup-email-error" aria-live="polite">
            {emailError && (
              <p className="mt-1.5 text-[13px] font-medium text-[#9E3434]">{emailError}</p>
            )}
          </div>
        </div>

        <div className="mt-5">
          <div className="flex items-center justify-between gap-4">
            <label htmlFor="signup-password" className="block text-[13px] font-medium text-[#18181B]">
              Password
            </label>
            <span className="text-[11px] text-[#57534E]">Minimum 8 characters</span>
          </div>
          <div className="relative mt-2">
            <input
              id="signup-password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (passwordError) setPasswordError(null);
                if (authError) setAuthError(null);
              }}
              placeholder="Create a password"
              aria-invalid={Boolean(passwordError)}
              aria-describedby={passwordError ? "signup-password-error" : undefined}
              className={`min-h-[44px] w-full rounded-xl border bg-[#FAF8F5]/65 pl-4 pr-11 py-3 text-sm text-[#18181B] placeholder:text-[#6B655E] transition-colors focus:bg-white focus-visible:outline-none focus-visible:ring-[3px] ${
                passwordError
                  ? "border-[#B85C5A] focus-visible:border-[#9E3434] focus-visible:ring-[#9E3434]/20"
                  : "border-[#D8CEC2] focus-visible:border-burgundy focus-visible:ring-burgundy/20"
              }`}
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
          <div id="signup-password-error" aria-live="polite">
            {passwordError && (
              <p className="mt-1.5 text-[13px] font-medium text-[#9E3434]">{passwordError}</p>
            )}
          </div>
        </div>

        <div aria-live="polite">
          {authError && (
            <div
              role="alert"
              className="mt-5 rounded-xl border border-[#B85C5A]/45 bg-[#FDF4F4] px-4 py-3 text-[13px] leading-snug text-[#9E3434] flex items-start gap-2.5"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#9E3434]" strokeWidth={1.75} />
              <div>
                <p>{authError}</p>
                {emailAlreadyExists && (
                  <Link
                    href="/login"
                    className="mt-1 inline-block font-semibold text-[#7C2D36] underline decoration-[#B8863B]/70 underline-offset-4"
                  >
                    Go to Log In
                  </Link>
                )}
              </div>
            </div>
          )}
        </div>

        <button
          type="submit"
          disabled={submitting}
          aria-busy={submitting}
          className="mt-6 min-h-[44px] w-full whitespace-nowrap inline-flex items-center justify-center gap-2 rounded-full border border-[#65222A] bg-burgundy hover:bg-[#6B252D] active:bg-[#5E1F27] active:translate-y-[0.5px] active:scale-[0.99] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-burgundy/25 disabled:opacity-70 disabled:cursor-not-allowed px-6 py-3 text-[15px] font-medium text-[#FAF8F5] shadow-[inset_0_1px_0_rgba(255,255,255,0.16),0_2px_6px_rgba(74,25,32,0.14)] transition-all cursor-pointer"
        >
          {submitting ? (
            <>
              <Loader2 className="w-4 h-4 shrink-0 animate-spin text-[#FAF8F5]/90" strokeWidth={1.75} />
              Creating account...
            </>
          ) : (
            "Create Account"
          )}
        </button>
      </form>

      <div className="mt-6 md:mt-7 pt-5 md:pt-6 border-t border-[#E7E2DA] space-y-2.5 text-xs text-[#57534E]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span>Already have an account?</span>
          <Link
            href="/login"
            className="font-semibold text-[#7C2D36] hover:text-[#63222A] underline decoration-[#B8863B]/70 underline-offset-4"
          >
            Log in
          </Link>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span>Just exploring?</span>
          <Link
            href="/dashboard"
            className="font-medium text-[#57534E] hover:text-[#18181B] underline decoration-[#D8CEC2] underline-offset-4"
          >
            Open Sumit &amp; Princi demo
          </Link>
        </div>
      </div>
    </div>
  );
}
