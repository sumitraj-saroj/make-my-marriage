export type CountdownPhase = "UPCOMING" | "WEDDING_DAY" | "COMPLETED";

export interface WeddingCountdown {
  daysRemaining: number;
  phase: CountdownPhase;
  label: string;
}

function parseIsoDateUtcMs(isoDate: string): number {
  const [year, month, day] = isoDate.split("-").map(Number);
  return Date.UTC(year, month - 1, day);
}

/**
 * Compute wedding countdown in the wedding's IANA timezone from a YYYY-MM-DD date string.
 */
export function getWeddingCountdown(
  weddingDate: string,
  timeZone = "Asia/Kolkata",
  referenceDate = new Date()
): WeddingCountdown {
  const todayInZone = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(referenceDate);

  const diffDays = Math.round(
    (parseIsoDateUtcMs(weddingDate) - parseIsoDateUtcMs(todayInZone)) / 86_400_000
  );

  if (diffDays > 0) {
    return {
      daysRemaining: diffDays,
      phase: "UPCOMING",
      label: `${diffDays} ${diffDays === 1 ? "Day" : "Days"} to Go`,
    };
  }

  if (diffDays === 0) {
    return {
      daysRemaining: 0,
      phase: "WEDDING_DAY",
      label: "Wedding Day!",
    };
  }

  const daysSince = Math.abs(diffDays);
  return {
    daysRemaining: diffDays,
    phase: "COMPLETED",
    label: `${daysSince} ${daysSince === 1 ? "Day" : "Days"} Since Wedding`,
  };
}
