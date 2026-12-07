export type MemberRole = "ADMIN" | "MANAGER";

export type EventType =
  | "ROKA"
  | "ENGAGEMENT"
  | "MEHENDI"
  | "HALDI"
  | "SANGEET"
  | "COCKTAIL"
  | "WEDDING"
  | "RECEPTION"
  | "CUSTOM";

export type TaskPriority = "LOW" | "MEDIUM" | "HIGH";
export type TaskStatus = "TODO" | "IN_PROGRESS" | "COMPLETED";

export type RsvpStatus = "PENDING" | "ATTENDING" | "NOT_ATTENDING";

export type ExpenseCategory =
  | "VENUE"
  | "CATERING"
  | "PHOTOGRAPHY"
  | "VIDEOGRAPHY"
  | "DECORATION"
  | "CLOTHING"
  | "JEWELLERY"
  | "ENTERTAINMENT"
  | "INVITATIONS"
  | "GIFTS"
  | "TRAVEL"
  | "MAKEUP"
  | "MISCELLANEOUS";

export type VendorCategory =
  | "PHOTOGRAPHER"
  | "VIDEOGRAPHER"
  | "VENUE"
  | "CATERER"
  | "DECORATOR"
  | "DJ"
  | "MAKEUP_ARTIST"
  | "MEHENDI_ARTIST"
  | "PANDIT"
  | "CHOREOGRAPHER"
  | "FLORIST"
  | "WEDDING_PLANNER"
  | "TRANSPORT"
  | "OTHER";

export type WebsiteThemeId = "classic_indian" | "minimal_elegant" | "modern_celebration";

export interface WeddingProfile {
  id: string;
  brideName: string;
  groomName: string;
  title: string;
  description: string;
  weddingDate: string; // YYYY-MM-DD
  timeZone: string;
  coverLabel: string | null;
  coverDataUrl: string | null;
  location: {
    formattedAddress: string;
    city: string;
    state: string;
    country: string;
  };
  website: {
    slug: string;
    theme: WebsiteThemeId;
    isPublished: boolean;
    welcomeMessage: string;
    showGallery: boolean;
  };
  gallery: {
    shareToken: string;
    isEnabled: boolean;
    guestUploadEnabled: boolean;
  };
  livestream: {
    youtubeUrl: string | null;
    videoId: string | null;
  };
}

export interface WeddingMember {
  id: string;
  membershipId?: string;
  name: string;
  email: string;
  relation: string;
  role: MemberRole;
  joinedAt: string;
}

export interface MemberInvite {
  id: string;
  email: string;
  role: MemberRole;
  status: "PENDING" | "ACCEPTED" | "REVOKED";
  sentAt: string;
  expiresAt: string;
}

export interface WeddingEvent {
  id: string;
  name: string;
  type: EventType;
  startsAt: string; // ISO string
  endsAt: string | null;
  venueName: string;
  address: string;
  mapUrl: string | null;
  description: string;
  dressCode: string;
  coverDataUrl?: string | null;
}

export interface WeddingTask {
  id: string;
  title: string;
  description: string;
  assignedMemberId: string | null;
  eventId: string | null;
  dueDate: string | null; // YYYY-MM-DD
  priority: TaskPriority;
  status: TaskStatus;
  completedAt: string | null;
  version?: number;
}

export interface WeddingGuestInvitedEventSummary {
  id: string;
  name: string;
  startsAt: string;
}

export interface WeddingGuest {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  maxGuests: number;
  invitedEventIds: string[];
  invitedEvents?: WeddingGuestInvitedEventSummary[];
  inviteToken?: string;
  invitation: {
    sentAt: string | null;
    lastSentAt: string | null;
    openedAt: string | null;
    lastReminderAt: string | null;
    reminderCount: number;
  };
  rsvp: {
    status: RsvpStatus;
    attendingCount: number;
    respondedAt: string | null;
    updatedAt: string | null;
  };
  notes: string;
  version?: number;
}

export interface WeddingExpense {
  id: string;
  title: string;
  amountPaise: number;
  expenseDate: string; // YYYY-MM-DD
  category: ExpenseCategory;
  eventId: string | null;
  vendorId: string | null;
  notes: string;
}

export interface WeddingVendor {
  id: string;
  name: string;
  category: VendorCategory;
  contactPerson: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  website: string | null;
  agreedCostPaise: number | null;
  eventIds: string[];
  notes: string;
  source: "MANUAL" | "GOOGLE_PLACES";
  externalPlaceId: string | null;
}

export interface DiscoveredVendor {
  externalPlaceId: string;
  name: string;
  category: VendorCategory;
  rating: number;
  ratingCount: number;
  address: string;
  distanceKm: number;
  phone: string | null;
  website: string | null;
}

export interface WeddingPhoto {
  id: string;
  title: string;
  albumEventId: string | null;
  uploadedByType: "MEMBER" | "GUEST";
  uploadedByLabel: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
  dataUrl: string | null;
  toneBg: string;
  toneBorder: string;
  toneInk: string;
}

export interface WeddingWorkspaceState {
  wedding: WeddingProfile;
  members: WeddingMember[];
  memberInvites: MemberInvite[];
  events: WeddingEvent[];
  tasks: WeddingTask[];
  guests: WeddingGuest[];
  expenses: WeddingExpense[];
  vendors: WeddingVendor[];
  photos: WeddingPhoto[];
}
