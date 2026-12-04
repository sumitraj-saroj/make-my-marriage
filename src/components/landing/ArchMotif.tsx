import React from "react";

interface JharokhaMonogramProps {
  initials?: string;
  size?: "sm" | "md";
  strokeColor?: string;
  textColor?: string;
}

/**
 * Restrained 1px arched jharokha frame reserved strictly for couple monograms
 * and hosted wedding-website theme headers.
 */
export function JharokhaMonogram({
  initials = "S & P",
  size = "md",
  strokeColor = "#B8863B",
  textColor = "#7C2D36",
}: JharokhaMonogramProps) {
  const dimensions =
    size === "sm" ? { width: 32, height: 38, textClass: "text-[11px]" } : { width: 46, height: 54, textClass: "text-[13px]" };

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0 select-none"
      style={{ width: dimensions.width, height: dimensions.height }}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 46 54"
        fill="none"
        className="w-full h-full"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M3 52V22C3 14.5 9.5 9.5 16.5 6.5C19.5 5.2 21.5 3.5 23 2C24.5 3.5 26.5 5.2 29.5 6.5C36.5 9.5 43 14.5 43 22V52H3Z"
          stroke={strokeColor}
          strokeWidth="1"
        />
      </svg>
      <span
        className={`absolute font-serif font-medium tracking-tight pt-1.5 ${dimensions.textClass}`}
        style={{ color: textColor }}
      >
        {initials}
      </span>
    </div>
  );
}

interface JharokhaHeaderArchProps {
  strokeColor?: string;
  className?: string;
}

export function JharokhaHeaderArch({
  strokeColor = "#B8863B",
  className = "w-28 h-12 mx-auto",
}: JharokhaHeaderArchProps) {
  return (
    <svg
      viewBox="0 0 120 48"
      fill="none"
      className={className}
      aria-hidden="true"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        d="M4 46C4 26 24 18 42 12C51 9 56 5 60 2C64 5 69 9 78 12C96 18 116 26 116 46"
        stroke={strokeColor}
        strokeWidth="1"
      />
      <circle cx="60" cy="14" r="2" fill={strokeColor} />
    </svg>
  );
}
