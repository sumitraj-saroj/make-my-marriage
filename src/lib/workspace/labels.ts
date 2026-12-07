import type {
  EventType,
  ExpenseCategory,
  RsvpStatus,
  TaskPriority,
  TaskStatus,
  VendorCategory,
  WebsiteThemeId,
} from "@/types/wedding";

export const EVENT_TYPE_LABELS: Record<EventType, string> = {
  ROKA: "Roka",
  ENGAGEMENT: "Engagement",
  MEHENDI: "Mehendi",
  HALDI: "Haldi",
  SANGEET: "Sangeet",
  COCKTAIL: "Cocktail",
  WEDDING: "Wedding",
  RECEPTION: "Reception",
  CUSTOM: "Custom Event",
};

export const EVENT_PRESET_TYPES: EventType[] = [
  "ROKA",
  "ENGAGEMENT",
  "MEHENDI",
  "HALDI",
  "SANGEET",
  "COCKTAIL",
  "WEDDING",
  "RECEPTION",
  "CUSTOM",
];

export const TASK_PRIORITY_LABELS: Record<TaskPriority, string> = {
  HIGH: "High",
  MEDIUM: "Medium",
  LOW: "Low",
};

export const TASK_STATUS_LABELS: Record<TaskStatus, string> = {
  TODO: "To Do",
  IN_PROGRESS: "In Progress",
  COMPLETED: "Completed",
};

export const RSVP_STATUS_LABELS: Record<RsvpStatus, string> = {
  PENDING: "Pending",
  ATTENDING: "Attending",
  NOT_ATTENDING: "Not Attending",
};

export const EXPENSE_CATEGORY_LABELS: Record<ExpenseCategory, string> = {
  VENUE: "Venue",
  CATERING: "Catering",
  PHOTOGRAPHY: "Photography",
  VIDEOGRAPHY: "Videography",
  DECORATION: "Decoration",
  CLOTHING: "Clothing",
  JEWELLERY: "Jewellery",
  ENTERTAINMENT: "Entertainment",
  INVITATIONS: "Invitations",
  GIFTS: "Gifts & Favours",
  TRAVEL: "Travel & Logistics",
  MAKEUP: "Makeup & Styling",
  MISCELLANEOUS: "Miscellaneous",
};

export const VENDOR_CATEGORY_LABELS: Record<VendorCategory, string> = {
  PHOTOGRAPHER: "Photographer",
  VIDEOGRAPHER: "Videographer",
  VENUE: "Venue",
  CATERER: "Caterer",
  DECORATOR: "Decorator",
  DJ: "DJ & Sound",
  MAKEUP_ARTIST: "Makeup Artist",
  MEHENDI_ARTIST: "Mehendi Artist",
  PANDIT: "Pandit / Officiant",
  CHOREOGRAPHER: "Choreographer",
  FLORIST: "Florist",
  WEDDING_PLANNER: "Wedding Planner",
  TRANSPORT: "Transport",
  OTHER: "Other",
};

export interface WebsiteThemeConfig {
  id: WebsiteThemeId;
  name: string;
  tagline: string;
  showcaseTagline: string;
  description: string;
  swatches: [string, string, string];
  canvasBg: string;
  cardBg: string;
  borderColor: string;
  headingColor: string;
  subtextColor: string;
  accentColor: string;
  pillBg: string;
  pillText: string;
  archColor: string;
  pageBgClass: string;
  accentTextClass: string;
  cardSurfaceClass: string;
  showArch: boolean;
}

export const WEBSITE_THEMES: WebsiteThemeConfig[] = [
  {
    id: "classic_indian",
    name: "Classic Indian",
    tagline: "Crimson, sindoor silk & antique brass",
    showcaseTagline: "Warm ivory stationery, burgundy accents, and ceremonial poise.",
    description:
      "Warm ivory canvas framed by deep burgundy accents, jharokha arches, and traditional ceremony typography.",
    swatches: ["#FAF8F5", "#7C2D36", "#B8863B"],
    canvasBg: "#FAF6EE",
    cardBg: "#FFFFFF",
    borderColor: "#DFD3BF",
    headingColor: "#4A1920",
    subtextColor: "#63534A",
    accentColor: "#B8863B",
    pillBg: "#7C2D36",
    pillText: "#FAF8F5",
    archColor: "#B8863B",
    pageBgClass: "bg-[#FAF8F5]",
    accentTextClass: "text-[#7C2D36]",
    cardSurfaceClass: "border-[#E7E2DA] bg-white",
    showArch: true,
  },
  {
    id: "minimal_elegant",
    name: "Minimal Elegant",
    tagline: "Soft alabaster, charcoal serif & fine rules",
    showcaseTagline: "Crisp monochrome typography, wide margins, and quiet restraint.",
    description:
      "Spacious editorial layout with quiet hairline borders, crisp schedules, and restrained warm stone neutrals.",
    swatches: ["#FFFFFF", "#18181B", "#D8CEC2"],
    canvasBg: "#FFFFFF",
    cardBg: "#FAFAFA",
    borderColor: "#E4E4E7",
    headingColor: "#18181B",
    subtextColor: "#52525B",
    accentColor: "#18181B",
    pillBg: "#18181B",
    pillText: "#FFFFFF",
    archColor: "#A1A1AA",
    pageBgClass: "bg-white",
    accentTextClass: "text-[#18181B]",
    cardSurfaceClass: "border-[#E4E4E7] bg-[#FAFAFA]",
    showArch: false,
  },
  {
    id: "modern_celebration",
    name: "Modern Celebration",
    tagline: "Saffron gold, deep rosewood & festive cards",
    showcaseTagline: "Saffron gold, deep rosewood, and festive celebration cards.",
    description:
      "Vibrant daytime-to-sangeet celebration layout highlighting dress codes, venue maps, and live family gallery.",
    swatches: ["#F3EFE8", "#4A1920", "#C89B3C"],
    canvasBg: "#F3EFE8",
    cardBg: "#FFFFFF",
    borderColor: "#D8CEC2",
    headingColor: "#4A1920",
    subtextColor: "#57534E",
    accentColor: "#C89B3C",
    pillBg: "#4A1920",
    pillText: "#FAF8F5",
    archColor: "#C89B3C",
    pageBgClass: "bg-[#F3EFE8]",
    accentTextClass: "text-[#4A1920]",
    cardSurfaceClass: "border-[#D8CEC2] bg-white shadow-xs",
    showArch: true,
  },
];

export const WEBSITE_THEME_MAP: Record<WebsiteThemeId, WebsiteThemeConfig> = {
  classic_indian: WEBSITE_THEMES[0],
  minimal_elegant: WEBSITE_THEMES[1],
  modern_celebration: WEBSITE_THEMES[2],
};

export const COMMON_TIMEZONES = [
  "Asia/Kolkata",
  "Asia/Dubai",
  "Europe/London",
  "America/New_York",
  "America/Los_Angeles",
  "Asia/Singapore",
  "Australia/Sydney",
];

/**
 * Convert a local YYYY-MM-DD + HH:mm pair in a target IANA timezone into an ISO UTC string.
 */
export function zonedDateTimeToIso(dateStr: string, timeStr: string, timeZone = "Asia/Kolkata"): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const [hh, mm] = (timeStr || "00:00").split(":").map(Number);
  const utcGuess = Date.UTC(y, (m || 1) - 1, d || 1, hh || 0, mm || 0, 0);

  const dtf = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });

  const parts = dtf.formatToParts(new Date(utcGuess));
  const map: Record<string, string> = {};
  for (const part of parts) {
    map[part.type] = part.value;
  }
  const hourVal = map.hour === "24" ? 0 : Number(map.hour);
  const tzAsUtc = Date.UTC(
    Number(map.year),
    Number(map.month) - 1,
    Number(map.day),
    hourVal,
    Number(map.minute),
    Number(map.second)
  );

  const offsetMs = tzAsUtc - utcGuess;
  return new Date(utcGuess - offsetMs).toISOString();
}
