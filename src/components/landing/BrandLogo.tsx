import React from "react";

interface BrandLogoProps {
  size?: "sm" | "md";
}

/**
 * Make My Marriage interlocking-squares brand mark and wordmark.
 */
export function BrandLogo({ size = "md" }: BrandLogoProps) {
  const iconDim = size === "sm" ? 26 : 32;
  const textClass =
    size === "sm"
      ? "text-[17px] font-medium tracking-[-0.02em]"
      : "text-[20px] font-medium tracking-[-0.02em]";

  return (
    <span className="inline-flex items-center gap-3 select-none">
      <svg
        width={iconDim}
        height={iconDim}
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect
          x="3"
          y="3"
          width="19"
          height="19"
          rx="5.5"
          stroke="#7C2D36"
          strokeWidth="2.4"
        />
        <rect
          x="14"
          y="14"
          width="19"
          height="19"
          rx="5.5"
          stroke="#B8863B"
          strokeWidth="2.4"
        />
        <circle cx="18" cy="18" r="2.7" fill="#7C2D36" />
      </svg>
      <span className={`font-sans text-[#18181B] ${textClass}`}>
        Make My Marriage
      </span>
    </span>
  );
}
