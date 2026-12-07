"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type {
  DiscoveredVendor,
  EventType,
  ExpenseCategory,
  MemberInvite,
  MemberRole,
  RsvpStatus,
  TaskPriority,
  TaskStatus,
  VendorCategory,
  WebsiteThemeId,
  WeddingEvent,
  WeddingExpense,
  WeddingGuest,
  WeddingMember,
  WeddingPhoto,
  WeddingTask,
  WeddingVendor,
  WeddingWorkspaceState,
} from "@/types/wedding";
import { createAuthenticatedWeddingState, createInitialWorkspaceState } from "./seed";
import { formatInrFromPaise } from "@/lib/format/inr";
import {
  buildWhatsAppShareUrl,
  createCapabilityToken,
  createId,
  createPhotoRecord,
  isSafeHttpUrl,
  isValidEmail,
  parseYouTubeVideoId,
  readImageFileAsDataUrl,
  rupeesToPaise,
  slugifyWebsiteSlug,
  sortEventsChronologically,
  validateGuestRsvpInput,
  validateImageFile,
  type ParsedGuestCsvRow,
} from "./helpers";
import {
  uploadCoverPhoto,
  uploadMemberGalleryPhoto,
} from "@/lib/storage/upload-client";

const STORAGE_KEY = "mmm_workspace_v1";
const ROLE_STORAGE_KEY = "mmm_active_member_id_v1";
const LAST_AUTH_WEDDING_KEY = "mmm_last_auth_wedding_id_v1";

export interface ActionResult {
  ok: boolean;
  error?: string;
}

export interface EventDeleteImpact {
  invitedGuestsCount: number;
  tasksCount: number;
  expensesCount: number;
  photosCount: number;
  vendorsCount: number;
}

export interface AuthUserInfo {
  id: string;
  name: string;
  email: string;
}

export interface ServerWorkspaceAuth {
  user: AuthUserInfo;
  membership: {
    id: string;
    weddingId: string;
    role: MemberRole;
    joinedAt: string;
  };
  wedding: Parameters<typeof createAuthenticatedWeddingState>[0]["wedding"];
}

interface WorkspaceContextValue {
  state: WeddingWorkspaceState;
  hydrated: boolean;
  collectionsReady: boolean;
  authLoading: boolean;
  isAuthenticated: boolean;
  authUser: AuthUserInfo | null;
  authenticatedGalleryUrl: string | null;
  photosTotal: number;
  photosAllTotal: number;
  activePhotoAlbum: string;
  photosNextCursor: string | null;
  hydrateFromServerAuth: (serverAuth: ServerWorkspaceAuth) => void;
  refreshAuth: () => Promise<void>;
  logout: () => Promise<void>;
  activeMember: WeddingMember;
  setActiveMemberId: (memberId: string) => void;
  resetDemoData: () => void;

  // Wedding & Settings
  updateWeddingDetails: (patch: {
    brideName?: string;
    groomName?: string;
    title?: string;
    description?: string;
    weddingDate?: string;
    timeZone?: string;
    city?: string;
    state?: string;
    formattedAddress?: string;
    coverDataUrl?: string | null;
  }) => Promise<ActionResult>;
  updateWebsiteSettings: (patch: {
    slug?: string;
    theme?: WebsiteThemeId;
    isPublished?: boolean;
    welcomeMessage?: string;
    showGallery?: boolean;
  }) => Promise<ActionResult>;
  updateGallerySettings: (patch: {
    isEnabled?: boolean;
    guestUploadEnabled?: boolean;
  }) => Promise<ActionResult>;
  updateLivestream: (youtubeUrl: string | null) => Promise<ActionResult>;

  // Members (Admin only)
  inviteMember: (email: string, role: MemberRole) => Promise<ActionResult>;
  revokeMemberInvite: (inviteId: string) => Promise<ActionResult>;
  updateMemberRole: (memberId: string, role: MemberRole) => Promise<ActionResult>;
  removeMember: (memberId: string) => Promise<ActionResult>;

  // Events
  addEvent: (input: {
    name: string;
    type: EventType;
    startsAt: string;
    endsAt: string | null;
    venueName: string;
    address: string;
    mapUrl: string | null;
    description: string;
    dressCode: string;
    coverDataUrl?: string | null;
  }) => Promise<ActionResult>;
  updateEvent: (
    eventId: string,
    patch: Partial<Omit<WeddingEvent, "id">>
  ) => Promise<ActionResult>;
  getEventDeleteImpact: (eventId: string) => EventDeleteImpact;
  fetchEventDeleteImpact: (eventId: string) => Promise<EventDeleteImpact>;
  deleteEvent: (eventId: string) => Promise<ActionResult>;

  // Tasks
  addTask: (input: {
    title: string;
    description: string;
    assignedMemberId: string | null;
    eventId: string | null;
    dueDate: string | null;
    priority: TaskPriority;
    status: TaskStatus;
  }) => Promise<ActionResult>;
  updateTask: (
    taskId: string,
    patch: Partial<Omit<WeddingTask, "id">>
  ) => Promise<ActionResult>;
  deleteTask: (taskId: string) => Promise<ActionResult>;

  // Guests & Invitations
  addGuest: (input: {
    name: string;
    email: string | null;
    phone: string | null;
    maxGuests: number;
    invitedEventIds: string[];
    notes: string;
  }) => Promise<ActionResult>;
  updateGuest: (
    guestId: string,
    patch: Partial<Pick<WeddingGuest, "name" | "email" | "phone" | "maxGuests" | "invitedEventIds" | "notes">>
  ) => Promise<ActionResult>;
  deleteGuest: (guestId: string) => Promise<ActionResult>;
  importGuestsFromCsv: (
    rows: ParsedGuestCsvRow[],
    defaultEventIds: string[]
  ) => Promise<{
    ok: boolean;
    error?: string;
    createdCount: number;
    skippedCount: number;
  }>;
  getGuestInvitationLink: (guestId: string) => Promise<
    ActionResult & { invitationUrl?: string; whatsappShareUrl?: string }
  >;
  sendSingleInvite: (guestId: string) => Promise<ActionResult>;
  sendSingleReminder: (guestId: string) => Promise<ActionResult>;
  sendBulkInvites: (guestIds?: string[]) => Promise<
    ActionResult & { batchId?: string; queuedCount: number; skippedNoEmail: number }
  >;
  sendPendingReminders: (guestIds?: string[]) => Promise<
    ActionResult & { batchId?: string; queuedCount: number; skippedNoEmail: number }
  >;
  fetchEmailBatchStatus: (batchId: string) => Promise<
    ActionResult & {
      batch?: {
        batchId: string;
        total: number;
        pending: number;
        processing: number;
        sent: number;
        failed: number;
        cancelled: number;
        completed: boolean;
      };
    }
  >;
  retryEmailBatch: (batchId: string) => Promise<ActionResult & { requeuedCount?: number }>;
  markInviteOpened: (inviteToken: string) => void;
  submitGuestRsvp: (
    inviteToken: string,
    status: Exclude<RsvpStatus, "PENDING">,
    attendingCount: number
  ) => ActionResult;

  // Expenses
  addExpense: (input: {
    title: string;
    amountRupees: number;
    expenseDate: string;
    category: ExpenseCategory;
    eventId: string | null;
    vendorId: string | null;
    notes: string;
  }) => Promise<ActionResult>;
  updateExpense: (
    expenseId: string,
    patch: Partial<Omit<WeddingExpense, "id" | "amountPaise">> & {
      amountRupees?: number;
    }
  ) => Promise<ActionResult>;
  deleteExpense: (expenseId: string) => Promise<ActionResult>;

  // Vendors
  addVendor: (input: {
    name: string;
    category: VendorCategory;
    contactPerson: string | null;
    phone: string | null;
    email: string | null;
    address: string | null;
    website: string | null;
    agreedCostRupees: number | null;
    eventIds: string[];
    notes: string;
  }) => Promise<ActionResult>;
  addVendorFromDiscovery: (vendor: DiscoveredVendor) => Promise<ActionResult>;
  updateVendor: (
    vendorId: string,
    patch: Partial<Omit<WeddingVendor, "id" | "agreedCostPaise">> & {
      agreedCostRupees?: number | null;
    }
  ) => Promise<ActionResult>;
  deleteVendor: (vendorId: string) => Promise<ActionResult>;

  // Photos & Cover Images
  selectPhotoAlbum: (albumKey: string) => Promise<ActionResult>;
  loadMorePhotos: () => Promise<ActionResult>;
  uploadPhoto: (input: {
    title: string;
    albumEventId: string | null;
    uploadedByType: "MEMBER" | "GUEST";
    uploadedByLabel: string;
    file: File;
    dataUrl?: string;
  }) => Promise<ActionResult>;
  downloadPhoto: (photoId: string) => Promise<ActionResult & { url?: string | null }>;
  deletePhoto: (photoId: string) => Promise<ActionResult>;
  uploadWeddingCoverPhoto: (file: File) => Promise<ActionResult>;
  removeWeddingCoverPhoto: () => Promise<ActionResult>;
  uploadEventCoverPhoto: (eventId: string, file: File) => Promise<ActionResult>;
  removeEventCoverPhoto: (eventId: string) => Promise<ActionResult>;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

function sanitizeWorkspaceForStorage(
  workspace: WeddingWorkspaceState,
  targetKey: string
): WeddingWorkspaceState {
  if (targetKey === STORAGE_KEY) return workspace;
  return {
    ...workspace,
    wedding: {
      ...workspace.wedding,
      gallery: {
        ...workspace.wedding.gallery,
        shareToken: "",
      },
    },
  };
}

function validateVendorFields(input: {
  name?: string;
  email?: string | null;
  website?: string | null;
  agreedCostRupees?: number | null;
}): string | null {
  if (input.name !== undefined && !input.name.trim()) {
    return "Please enter the vendor name.";
  }
  if (input.email?.trim() && !isValidEmail(input.email)) {
    return "Please enter a valid email address or leave email blank.";
  }
  if (input.website?.trim() && !isSafeHttpUrl(input.website)) {
    return "Website URL must start with http:// or https://.";
  }
  if (
    input.agreedCostRupees !== undefined &&
    input.agreedCostRupees !== null &&
    (!Number.isFinite(input.agreedCostRupees) || input.agreedCostRupees < 0)
  ) {
    return "Agreed cost must be 0 or higher.";
  }
  return null;
}

async function apiRequest<T>(
  url: string,
  options?: RequestInit
): Promise<{ ok: true; data: T } | { ok: false; error: string }> {
  try {
    const res = await fetch(url, {
      cache: "no-store",
      ...options,
      headers: {
        ...(options?.body ? { "Content-Type": "application/json" } : {}),
        ...(options?.headers ?? {}),
      },
    });
    const payload = (await res.json().catch(() => null)) as {
      ok?: boolean;
      data?: T;
      error?: {
        message?: string;
        details?: {
          fieldErrors?: Record<string, string[] | undefined>;
          formErrors?: string[];
        };
      };
    } | null;
    if (!res.ok || !payload?.ok || payload.data === undefined) {
      let errorMessage = payload?.error?.message || "Unable to save changes. Please try again.";
      const details = payload?.error?.details;
      if (details) {
        const firstFieldErr = details.fieldErrors
          ? Object.values(details.fieldErrors).flat().find((msg): msg is string => Boolean(msg))
          : undefined;
        const firstFormErr = details.formErrors?.find((msg): msg is string => Boolean(msg));
        if (firstFieldErr || firstFormErr) {
          errorMessage = firstFieldErr || firstFormErr || errorMessage;
        }
      }
      return {
        ok: false,
        error: errorMessage,
      };
    }
    return { ok: true, data: payload.data };
  } catch {
    return { ok: false, error: "Unable to reach the server right now. Please try again." };
  }
}

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<WeddingWorkspaceState>(() => createInitialWorkspaceState());
  const [activeMemberId, setActiveMemberIdState] = useState<string>("mem_sumit");
  const [storageKey, setStorageKey] = useState<string>(STORAGE_KEY);
  const [hydrated, setHydrated] = useState(false);
  const [collectionsReady, setCollectionsReady] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);
  const [authUser, setAuthUser] = useState<AuthUserInfo | null>(null);
  const [authenticatedGalleryUrl, setAuthenticatedGalleryUrl] = useState<string | null>(null);
  const [photosTotal, setPhotosTotal] = useState<number>(0);
  const [photosAllTotal, setPhotosAllTotal] = useState<number>(0);
  const [activePhotoAlbum, setActivePhotoAlbum] = useState<string>("ALL");
  const [photosNextCursor, setPhotosNextCursor] = useState<string | null>(null);

  const loadDemoFromStorage = useCallback(() => {
    setStorageKey(STORAGE_KEY);
    setAuthenticatedGalleryUrl(null);
    setActivePhotoAlbum("ALL");
    setPhotosNextCursor(null);
    let nextState = createInitialWorkspaceState();
    let nextMemberId = "mem_sumit";
    try {
      window.localStorage.removeItem(LAST_AUTH_WEDDING_KEY);
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as WeddingWorkspaceState;
        if (parsed && parsed.wedding && Array.isArray(parsed.events)) {
          nextState = parsed;
        }
      }
      const savedMemberId = window.localStorage.getItem(ROLE_STORAGE_KEY);
      if (savedMemberId) {
        nextMemberId = savedMemberId;
      }
    } catch {
      // Fallback safely to seeded state
    }
    setState(nextState);
    setPhotosTotal(nextState.photos.length);
    setPhotosAllTotal(nextState.photos.length);
    setActiveMemberIdState(nextMemberId);
  }, []);

  const applyAuthenticatedContext = useCallback(
    (
      params: ServerWorkspaceAuth & {
        events?: WeddingEvent[];
        guests?: WeddingGuest[];
        tasks?: WeddingTask[];
        expenses?: WeddingExpense[];
        vendors?: WeddingVendor[];
        photos?: WeddingPhoto[];
        photosTotal?: number;
        photosNextCursor?: string | null;
        members?: WeddingMember[];
        memberInvites?: MemberInvite[];
      }
    ) => {
      const {
        user,
        membership,
        wedding,
        events,
        guests,
        tasks,
        expenses,
        vendors,
        photos,
        photosTotal: incomingPhotosTotal,
        photosNextCursor: incomingPhotosNextCursor,
        members,
        memberInvites,
      } = params;
      const weddingStorageKey = `${STORAGE_KEY}_${wedding.id}`;
      setAuthUser(user);
      setStorageKey(weddingStorageKey);
      try {
        window.localStorage.setItem(LAST_AUTH_WEDDING_KEY, wedding.id);
      } catch {
        // Ignore storage errors
      }

      let resolvedState = createAuthenticatedWeddingState({
        wedding: {
          ...wedding,
          gallery: {
            ...wedding.gallery,
            shareToken: "",
          },
        },
        member: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: membership.role,
          joinedAt: membership.joinedAt,
        },
      });
      if (events) {
        resolvedState = {
          ...resolvedState,
          events: sortEventsChronologically(events),
        };
      }
      if (guests) {
        resolvedState = { ...resolvedState, guests };
      }
      if (tasks) {
        resolvedState = { ...resolvedState, tasks };
      }
      if (expenses) {
        resolvedState = { ...resolvedState, expenses };
      }
      if (vendors) {
        resolvedState = { ...resolvedState, vendors };
      }
      if (photos) {
        resolvedState = { ...resolvedState, photos };
      }
      if (members && members.length > 0) {
        resolvedState = { ...resolvedState, members };
      }
      if (memberInvites) {
        resolvedState = { ...resolvedState, memberInvites };
      }
      const nextCount = incomingPhotosTotal ?? resolvedState.photos.length;
      setActivePhotoAlbum("ALL");
      setPhotosTotal(nextCount);
      setPhotosAllTotal(nextCount);
      setPhotosNextCursor(incomingPhotosNextCursor ?? null);
      setState(resolvedState);
      setActiveMemberIdState(user.id);
      if (events !== undefined) {
        setCollectionsReady(true);
      }
    },
    []
  );

  const hydrateFromServerAuth = useCallback(
    (serverAuth: ServerWorkspaceAuth) => {
      setCollectionsReady(false);
      applyAuthenticatedContext(serverAuth);
    },
    [applyAuthenticatedContext]
  );

  const refreshAuth = useCallback(async () => {
    setAuthLoading(true);
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (!res.ok) {
        setAuthUser(null);
        loadDemoFromStorage();
        setCollectionsReady(true);
        return;
      }
      const payload = await res.json();
      if (!payload?.ok || !payload.data?.user) {
        setAuthUser(null);
        loadDemoFromStorage();
        setCollectionsReady(true);
        return;
      }

      const { user, membership, wedding } = payload.data as {
        user: AuthUserInfo;
        membership: ServerWorkspaceAuth["membership"] | null;
        wedding: ServerWorkspaceAuth["wedding"] | null;
      };

      setAuthUser(user);

      if (wedding && membership) {
        const [
          shareInfoRes,
          currentWeddingRes,
          eventsRes,
          guestsRes,
          tasksRes,
          expensesRes,
          vendorsRes,
          photosRes,
          membersRes,
          invitesRes,
        ] = await Promise.all([
          apiRequest<{ galleryUrl?: string }>("/api/photos/share-info"),
          apiRequest<{ wedding: ServerWorkspaceAuth["wedding"] }>("/api/weddings/current"),
          apiRequest<{ items: WeddingEvent[] }>("/api/events"),
          apiRequest<{ items: WeddingGuest[] }>("/api/guests?limit=100"),
          apiRequest<{ items: WeddingTask[] }>("/api/tasks?limit=100"),
          apiRequest<{ items: WeddingExpense[] }>("/api/expenses?limit=100"),
          apiRequest<{ items: WeddingVendor[] }>("/api/vendors?limit=100"),
          apiRequest<{ items: WeddingPhoto[]; total: number; nextCursor: string | null }>(
            "/api/photos?limit=24"
          ),
          apiRequest<{ items: WeddingMember[] }>("/api/members"),
          membership.role === "ADMIN"
            ? apiRequest<{ items: MemberInvite[] }>("/api/members/invites")
            : Promise.resolve({ ok: true as const, data: { items: [] as MemberInvite[] } }),
        ]);

        const fetchedGalleryUrl =
          shareInfoRes.ok && shareInfoRes.data.galleryUrl
            ? shareInfoRes.data.galleryUrl
            : null;
        const authoritativeWedding = currentWeddingRes.ok
          ? currentWeddingRes.data.wedding
          : wedding;

        setAuthenticatedGalleryUrl(fetchedGalleryUrl);
        applyAuthenticatedContext({
          user,
          membership,
          wedding: authoritativeWedding,
          events: eventsRes.ok ? eventsRes.data.items : [],
          guests: guestsRes.ok ? guestsRes.data.items : [],
          tasks: tasksRes.ok ? tasksRes.data.items : [],
          expenses: expensesRes.ok ? expensesRes.data.items : [],
          vendors: vendorsRes.ok ? vendorsRes.data.items : [],
          photos: photosRes.ok ? photosRes.data.items : [],
          photosTotal: photosRes.ok ? photosRes.data.total : 0,
          photosNextCursor: photosRes.ok ? photosRes.data.nextCursor : null,
          members: membersRes.ok ? membersRes.data.items : undefined,
          memberInvites: invitesRes.ok ? invitesRes.data.items : [],
        });
      } else {
        setAuthenticatedGalleryUrl(null);
        try {
          window.localStorage.removeItem(LAST_AUTH_WEDDING_KEY);
        } catch {
          // Ignore
        }
      }
    } catch {
      // Keep demo workspace available if offline or DB not yet configured
      setAuthUser(null);
      setCollectionsReady(true);
    } finally {
      setAuthLoading(false);
    }
  }, [applyAuthenticatedContext, loadDemoFromStorage]);

  useEffect(() => {
    let loadedCachedAuthWedding = false;
    try {
      const lastWeddingId = window.localStorage.getItem(LAST_AUTH_WEDDING_KEY);
      if (lastWeddingId) {
        const authKey = `${STORAGE_KEY}_${lastWeddingId}`;
        const rawAuth = window.localStorage.getItem(authKey);
        if (rawAuth) {
          const parsed = JSON.parse(rawAuth) as WeddingWorkspaceState;
          if (parsed && parsed.wedding?.id === lastWeddingId && Array.isArray(parsed.events)) {
            setStorageKey(authKey);
            setState(parsed);
            if (parsed.members[0]) {
              setActiveMemberIdState(parsed.members[0].id);
            }
            loadedCachedAuthWedding = true;
            setCollectionsReady(true);
          }
        }
      }
    } catch {
      // Ignore storage read issues
    }
    if (!loadedCachedAuthWedding) {
      loadDemoFromStorage();
      setCollectionsReady(true);
    }
    setHydrated(true);
    void refreshAuth();
  }, [loadDemoFromStorage, refreshAuth]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      const sanitized = sanitizeWorkspaceForStorage(state, storageKey);
      window.localStorage.setItem(storageKey, JSON.stringify(sanitized));
    } catch {
      // Ignore storage quota issues for large local images
    }
  }, [state, hydrated, storageKey]);

  useEffect(() => {
    if (!hydrated || authUser) return;
    try {
      window.localStorage.setItem(ROLE_STORAGE_KEY, activeMemberId);
    } catch {
      // Ignore storage errors
    }
  }, [activeMemberId, hydrated, authUser]);

  useEffect(() => {
    function handleStorage(event: StorageEvent) {
      if (event.key === storageKey && event.newValue) {
        try {
          const next = JSON.parse(event.newValue) as WeddingWorkspaceState;
          if (next && next.wedding) setState(next);
        } catch {
          // Ignore malformed JSON
        }
      }
    }
    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, [storageKey]);

  const logout = useCallback(async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      // Clear local auth state even if network fails
    }
    try {
      const lastId = window.localStorage.getItem(LAST_AUTH_WEDDING_KEY);
      if (lastId) {
        window.localStorage.removeItem(`${STORAGE_KEY}_${lastId}`);
      }
    } catch {
      // Ignore storage cleanup errors
    }
    setAuthUser(null);
    setAuthenticatedGalleryUrl(null);
    loadDemoFromStorage();
  }, [loadDemoFromStorage]);

  const activeMember = useMemo(() => {
    return (
      state.members.find((m) => m.id === activeMemberId) ??
      state.members[0]
    );
  }, [state.members, activeMemberId]);

  const setActiveMemberId = useCallback((memberId: string) => {
    setActiveMemberIdState(memberId);
  }, []);

  const resetDemoData = useCallback(() => {
    const fresh = createInitialWorkspaceState();
    setState(fresh);
    setActiveMemberIdState("mem_sumit");
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
      window.localStorage.setItem(ROLE_STORAGE_KEY, "mem_sumit");
    } catch {
      // Ignore
    }
  }, []);

  const updateWeddingDetails = useCallback(
    async (patch: {
      brideName?: string;
      groomName?: string;
      title?: string;
      description?: string;
      weddingDate?: string;
      timeZone?: string;
      city?: string;
      state?: string;
      formattedAddress?: string;
      coverDataUrl?: string | null;
    }): Promise<ActionResult> => {
      if (authUser) {
        const nextCity = patch.city ?? state.wedding.location.city;
        const nextState = patch.state ?? state.wedding.location.state;
        const formattedAddress =
          patch.formattedAddress ??
          ([nextCity, nextState].filter(Boolean).join(", ") ||
            state.wedding.location.formattedAddress);

        const res = await apiRequest<{ wedding: ServerWorkspaceAuth["wedding"] }>(
          "/api/weddings/current",
          {
            method: "PATCH",
            body: JSON.stringify({
              ...(patch.brideName !== undefined ? { brideName: patch.brideName } : {}),
              ...(patch.groomName !== undefined ? { groomName: patch.groomName } : {}),
              ...(patch.title !== undefined ? { title: patch.title } : {}),
              ...(patch.description !== undefined
                ? { description: patch.description || null }
                : {}),
              ...(patch.weddingDate !== undefined ? { weddingDate: patch.weddingDate } : {}),
              ...(patch.timeZone !== undefined ? { timeZone: patch.timeZone } : {}),
              location: {
                formattedAddress,
                city: nextCity || null,
                state: nextState || null,
                country: state.wedding.location.country || "India",
              },
            }),
          }
        );

        if (!res.ok) return { ok: false, error: res.error };

        const updated = res.data.wedding;
        setState((prev) => ({
          ...prev,
          wedding: {
            ...prev.wedding,
            brideName: updated.brideName,
            groomName: updated.groomName,
            title: updated.title,
            description: updated.description,
            weddingDate: updated.weddingDate,
            timeZone: updated.timeZone,
            coverLabel: `${updated.groomName} & ${updated.brideName}`,
            location: {
              formattedAddress: updated.location.formattedAddress,
              city: updated.location.city,
              state: updated.location.state,
              country: updated.location.country || "India",
            },
          },
        }));
        return { ok: true };
      }

      setState((prev) => {
        const nextCity = patch.city ?? prev.wedding.location.city;
        const nextState = patch.state ?? prev.wedding.location.state;
        return {
          ...prev,
          wedding: {
            ...prev.wedding,
            brideName: patch.brideName ?? prev.wedding.brideName,
            groomName: patch.groomName ?? prev.wedding.groomName,
            title: patch.title ?? prev.wedding.title,
            description: patch.description ?? prev.wedding.description,
            weddingDate: patch.weddingDate ?? prev.wedding.weddingDate,
            timeZone: patch.timeZone ?? prev.wedding.timeZone,
            coverDataUrl:
              patch.coverDataUrl !== undefined ? patch.coverDataUrl : prev.wedding.coverDataUrl,
            location: {
              ...prev.wedding.location,
              city: nextCity,
              state: nextState,
              formattedAddress:
                patch.formattedAddress ?? `${nextCity}, ${nextState}`,
            },
          },
        };
      });
      return { ok: true };
    },
    [authUser, state.wedding.location]
  );

  const updateWebsiteSettings = useCallback(
    async (patch: {
      slug?: string;
      theme?: WebsiteThemeId;
      isPublished?: boolean;
      welcomeMessage?: string;
      showGallery?: boolean;
    }): Promise<ActionResult> => {
      if (authUser) {
        const res = await apiRequest<{
          website: {
            slug: string;
            theme: WebsiteThemeId;
            isPublished: boolean;
            welcomeMessage: string;
            showGallery: boolean;
          };
        }>("/api/weddings/current/website", {
          method: "PATCH",
          body: JSON.stringify({
            ...(patch.theme !== undefined ? { theme: patch.theme } : {}),
            ...(patch.isPublished !== undefined ? { isPublished: patch.isPublished } : {}),
            ...(patch.welcomeMessage !== undefined
              ? { welcomeMessage: patch.welcomeMessage || null }
              : {}),
            ...(patch.showGallery !== undefined ? { showGallery: patch.showGallery } : {}),
          }),
        });

        if (!res.ok) return { ok: false, error: res.error };

        setState((prev) => ({
          ...prev,
          wedding: {
            ...prev.wedding,
            website: res.data.website,
          },
        }));
        return { ok: true };
      }

      let nextSlug: string | undefined;
      if (patch.slug !== undefined) {
        const normalized = slugifyWebsiteSlug(patch.slug);
        if (normalized.length < 3) {
          return {
            ok: false,
            error: "Website address must contain at least 3 letters or numbers.",
          };
        }
        nextSlug = normalized;
      }

      setState((prev) => ({
        ...prev,
        wedding: {
          ...prev.wedding,
          website: {
            ...prev.wedding.website,
            ...patch,
            ...(nextSlug !== undefined ? { slug: nextSlug } : {}),
          },
        },
      }));
      return { ok: true };
    },
    [authUser]
  );

  const updateGallerySettings = useCallback(
    async (patch: { isEnabled?: boolean; guestUploadEnabled?: boolean }): Promise<ActionResult> => {
      if (authUser) {
        const res = await apiRequest<{
          gallery: { isEnabled: boolean; guestUploadEnabled: boolean };
        }>("/api/weddings/current/gallery", {
          method: "PATCH",
          body: JSON.stringify(patch),
        });

        if (!res.ok) return { ok: false, error: res.error };

        setState((prev) => ({
          ...prev,
          wedding: {
            ...prev.wedding,
            gallery: {
              ...prev.wedding.gallery,
              ...res.data.gallery,
            },
          },
        }));
        return { ok: true };
      }

      setState((prev) => ({
        ...prev,
        wedding: {
          ...prev.wedding,
          gallery: {
            ...prev.wedding.gallery,
            ...patch,
          },
        },
      }));
      return { ok: true };
    },
    [authUser]
  );

  const updateLivestream = useCallback(
    async (youtubeUrl: string | null): Promise<ActionResult> => {
      const normalizedUrl = youtubeUrl?.trim() || null;
      if (normalizedUrl && !parseYouTubeVideoId(normalizedUrl)) {
        return {
          ok: false,
          error:
            "Enter a valid YouTube Live URL (youtube.com/watch?v=..., youtu.be/..., or /live/...).",
        };
      }

      if (authUser) {
        const res = await apiRequest<{ youtubeUrl: string | null; videoId: string | null }>(
          "/api/weddings/current/livestream",
          {
            method: "PATCH",
            body: JSON.stringify({ youtubeUrl: normalizedUrl }),
          }
        );

        if (!res.ok) return { ok: false, error: res.error };

        setState((prev) => ({
          ...prev,
          wedding: {
            ...prev.wedding,
            livestream: res.data,
          },
        }));
        return { ok: true };
      }

      if (!normalizedUrl) {
        setState((prev) => ({
          ...prev,
          wedding: {
            ...prev.wedding,
            livestream: { youtubeUrl: null, videoId: null },
          },
        }));
        return { ok: true };
      }

      const videoId = parseYouTubeVideoId(normalizedUrl);
      setState((prev) => ({
        ...prev,
        wedding: {
          ...prev.wedding,
          livestream: { youtubeUrl: normalizedUrl, videoId },
        },
      }));
      return { ok: true };
    },
    [authUser]
  );

  const inviteMember = useCallback(
    async (email: string, role: MemberRole): Promise<ActionResult> => {
      if (activeMember.role !== "ADMIN") {
        return { ok: false, error: "Only Admins can invite Wedding Members." };
      }
      const normalized = email.trim().toLowerCase();
      if (!normalized || !isValidEmail(normalized)) {
        return { ok: false, error: "Please enter a valid email address." };
      }
      if (state.members.some((m) => m.email.toLowerCase() === normalized)) {
        return { ok: false, error: "That email already belongs to this wedding." };
      }
      if (
        state.memberInvites.some(
          (inv) => inv.status === "PENDING" && inv.email.toLowerCase() === normalized
        )
      ) {
        return { ok: false, error: "An active invitation is already pending for this email." };
      }

      if (authUser) {
        const res = await apiRequest<{ invite: MemberInvite }>("/api/members/invite", {
          method: "POST",
          body: JSON.stringify({ email: email.trim(), role }),
        });
        if (!res.ok) return { ok: false, error: res.error };

        setState((prev) => ({
          ...prev,
          memberInvites: [res.data.invite, ...prev.memberInvites],
        }));
        return { ok: true };
      }

      const now = new Date();
      const expires = new Date(now.getTime() + 7 * 86_400_000);
      setState((prev) => ({
        ...prev,
        memberInvites: [
          {
            id: createId("inv"),
            email: email.trim(),
            role,
            status: "PENDING",
            sentAt: now.toISOString(),
            expiresAt: expires.toISOString(),
          },
          ...prev.memberInvites,
        ],
      }));
      return { ok: true };
    },
    [activeMember.role, authUser, state.members, state.memberInvites]
  );

  const revokeMemberInvite = useCallback(
    async (inviteId: string): Promise<ActionResult> => {
      if (activeMember.role !== "ADMIN") {
        return { ok: false, error: "Only Admins can revoke invitations." };
      }

      if (authUser) {
        const res = await apiRequest<{ revoked: boolean }>(
          `/api/members/invites/${inviteId}`,
          { method: "DELETE" }
        );
        if (!res.ok) return { ok: false, error: res.error };

        setState((prev) => ({
          ...prev,
          memberInvites: prev.memberInvites.filter((inv) => inv.id !== inviteId),
        }));
        return { ok: true };
      }

      setState((prev) => ({
        ...prev,
        memberInvites: prev.memberInvites.map((inv) =>
          inv.id === inviteId ? { ...inv, status: "REVOKED" } : inv
        ),
      }));
      return { ok: true };
    },
    [activeMember.role, authUser]
  );

  const updateMemberRole = useCallback(
    async (memberId: string, role: MemberRole): Promise<ActionResult> => {
      if (activeMember.role !== "ADMIN") {
        return { ok: false, error: "Only Admins can change member roles." };
      }
      const target = state.members.find(
        (m) => m.id === memberId || m.membershipId === memberId
      );
      if (!target) return { ok: false, error: "Member not found." };

      if (target.role === "ADMIN" && role === "MANAGER") {
        const adminCount = state.members.filter((m) => m.role === "ADMIN").length;
        if (adminCount <= 1) {
          return { ok: false, error: "A wedding must have at least one Admin." };
        }
      }

      if (authUser) {
        const targetParam = target.membershipId ?? target.id;
        const res = await apiRequest<{ member: WeddingMember }>(
          `/api/members/${targetParam}`,
          {
            method: "PATCH",
            body: JSON.stringify({ role }),
          }
        );
        if (!res.ok) return { ok: false, error: res.error };

        if (target.id === authUser.id && role !== "ADMIN") {
          await refreshAuth();
          return { ok: true };
        }

        setState((prev) => ({
          ...prev,
          members: prev.members.map((m) => (m.id === target.id ? res.data.member : m)),
        }));
        return { ok: true };
      }

      setState((prev) => ({
        ...prev,
        members: prev.members.map((m) => (m.id === target.id ? { ...m, role } : m)),
      }));
      return { ok: true };
    },
    [activeMember.role, authUser, refreshAuth, state.members]
  );

  const removeMember = useCallback(
    async (memberId: string): Promise<ActionResult> => {
      if (activeMember.role !== "ADMIN") {
        return { ok: false, error: "Only Admins can remove Wedding Members." };
      }
      const target = state.members.find(
        (m) => m.id === memberId || m.membershipId === memberId
      );
      if (!target) return { ok: false, error: "Member not found." };

      if (target.role === "ADMIN") {
        const adminCount = state.members.filter((m) => m.role === "ADMIN").length;
        if (adminCount <= 1) {
          return { ok: false, error: "Cannot remove the final Admin from the wedding." };
        }
      }

      if (authUser) {
        const targetParam = target.membershipId ?? target.id;
        const res = await apiRequest<{ removed: boolean }>(
          `/api/members/${targetParam}`,
          { method: "DELETE" }
        );
        if (!res.ok) return { ok: false, error: res.error };

        if (target.id === authUser.id) {
          await logout();
          return { ok: true };
        }

        setState((prev) => ({
          ...prev,
          members: prev.members.filter((m) => m.id !== target.id),
          tasks: prev.tasks.map((t) =>
            t.assignedMemberId === target.id ? { ...t, assignedMemberId: null } : t
          ),
        }));
        return { ok: true };
      }

      setState((prev) => ({
        ...prev,
        members: prev.members.filter((m) => m.id !== target.id),
        tasks: prev.tasks.map((t) =>
          t.assignedMemberId === target.id ? { ...t, assignedMemberId: null } : t
        ),
      }));

      if (activeMemberId === target.id) {
        const fallback = state.members.find((m) => m.id !== target.id);
        if (fallback) setActiveMemberIdState(fallback.id);
      }

      return { ok: true };
    },
    [activeMember.role, activeMemberId, authUser, logout, state.members]
  );

  const addEvent = useCallback(
    async (input: {
      name: string;
      type: EventType;
      startsAt: string;
      endsAt: string | null;
      venueName: string;
      address: string;
      mapUrl: string | null;
      description: string;
      dressCode: string;
      coverDataUrl?: string | null;
    }): Promise<ActionResult> => {
      if (!input.name.trim()) {
        return { ok: false, error: "Event name is required." };
      }
      if (input.endsAt && new Date(input.endsAt) <= new Date(input.startsAt)) {
        return { ok: false, error: "End time must be after start time." };
      }

      if (authUser) {
        const res = await apiRequest<{ event: WeddingEvent }>("/api/events", {
          method: "POST",
          body: JSON.stringify({
            name: input.name.trim(),
            type: input.type,
            startsAt: input.startsAt,
            endsAt: input.endsAt,
            venueName: input.venueName.trim() || null,
            address: input.address.trim() || null,
            mapUrl: input.mapUrl?.trim() || null,
            description: input.description.trim() || null,
            dressCode: input.dressCode.trim() || null,
          }),
        });

        if (!res.ok) return { ok: false, error: res.error };

        setState((prev) => ({
          ...prev,
          events: sortEventsChronologically([...prev.events, res.data.event]),
        }));
        return { ok: true };
      }

      if (input.mapUrl?.trim() && !isSafeHttpUrl(input.mapUrl)) {
        return { ok: false, error: "Map link must start with http:// or https://." };
      }

      const newEvent: WeddingEvent = {
        id: createId("evt"),
        ...input,
        mapUrl: input.mapUrl?.trim() || null,
        name: input.name.trim(),
        coverDataUrl: input.coverDataUrl ?? null,
      };

      setState((prev) => ({
        ...prev,
        events: sortEventsChronologically([...prev.events, newEvent]),
      }));
      return { ok: true };
    },
    [authUser]
  );

  const updateEvent = useCallback(
    async (
      eventId: string,
      patch: Partial<Omit<WeddingEvent, "id">>
    ): Promise<ActionResult> => {
      const current = state.events.find((e) => e.id === eventId);
      if (!current) return { ok: false, error: "Event not found." };

      const mergedStartsAt = patch.startsAt ?? current.startsAt;
      const mergedEndsAt = patch.endsAt !== undefined ? patch.endsAt : current.endsAt;
      if (mergedEndsAt && new Date(mergedEndsAt) <= new Date(mergedStartsAt)) {
        return { ok: false, error: "End time must be after start time." };
      }

      if (authUser) {
        const res = await apiRequest<{ event: WeddingEvent }>(`/api/events/${eventId}`, {
          method: "PATCH",
          body: JSON.stringify({
            ...(patch.name !== undefined ? { name: patch.name } : {}),
            ...(patch.type !== undefined ? { type: patch.type } : {}),
            ...(patch.startsAt !== undefined ? { startsAt: patch.startsAt } : {}),
            ...(patch.endsAt !== undefined ? { endsAt: patch.endsAt } : {}),
            ...(patch.venueName !== undefined
              ? { venueName: patch.venueName || null }
              : {}),
            ...(patch.address !== undefined ? { address: patch.address || null } : {}),
            ...(patch.mapUrl !== undefined ? { mapUrl: patch.mapUrl || null } : {}),
            ...(patch.description !== undefined
              ? { description: patch.description || null }
              : {}),
            ...(patch.dressCode !== undefined
              ? { dressCode: patch.dressCode || null }
              : {}),
          }),
        });

        if (!res.ok) return { ok: false, error: res.error };

        setState((prev) => ({
          ...prev,
          events: sortEventsChronologically(
            prev.events.map((ev) => (ev.id === eventId ? res.data.event : ev))
          ),
        }));
        return { ok: true };
      }

      if (patch.mapUrl && !isSafeHttpUrl(patch.mapUrl)) {
        return { ok: false, error: "Map link must start with http:// or https://." };
      }

      setState((prev) => ({
        ...prev,
        events: sortEventsChronologically(
          prev.events.map((ev) => (ev.id === eventId ? { ...ev, ...patch } : ev))
        ),
      }));
      return { ok: true };
    },
    [authUser, state.events]
  );

  const getEventDeleteImpact = useCallback(
    (eventId: string): EventDeleteImpact => ({
      invitedGuestsCount: state.guests.filter((g) => g.invitedEventIds.includes(eventId)).length,
      tasksCount: state.tasks.filter((t) => t.eventId === eventId).length,
      expensesCount: state.expenses.filter((ex) => ex.eventId === eventId).length,
      photosCount: state.photos.filter((p) => p.albumEventId === eventId).length,
      vendorsCount: state.vendors.filter((v) => v.eventIds.includes(eventId)).length,
    }),
    [state.guests, state.tasks, state.expenses, state.photos, state.vendors]
  );

  const fetchEventDeleteImpact = useCallback(
    async (eventId: string): Promise<EventDeleteImpact> => {
      const localImpact = getEventDeleteImpact(eventId);
      if (!authUser) return localImpact;

      const res = await apiRequest<EventDeleteImpact>(
        `/api/events/${eventId}/delete-impact`
      );
      if (!res.ok) {
        throw new Error(res.error);
      }

      return {
        invitedGuestsCount: Math.max(
          res.data.invitedGuestsCount,
          localImpact.invitedGuestsCount
        ),
        tasksCount: Math.max(res.data.tasksCount, localImpact.tasksCount),
        expensesCount: Math.max(res.data.expensesCount, localImpact.expensesCount),
        photosCount: Math.max(res.data.photosCount, localImpact.photosCount),
        vendorsCount: Math.max(res.data.vendorsCount, localImpact.vendorsCount),
      };
    },
    [authUser, getEventDeleteImpact]
  );

  const deleteEvent = useCallback(
    async (eventId: string): Promise<ActionResult> => {
      if (authUser) {
        const res = await apiRequest<{ deleted: boolean }>(`/api/events/${eventId}`, {
          method: "DELETE",
        });
        if (!res.ok) return { ok: false, error: res.error };
      }

      setState((prev) => ({
        ...prev,
        events: prev.events.filter((ev) => ev.id !== eventId),
        guests: prev.guests.map((g) => ({
          ...g,
          invitedEventIds: g.invitedEventIds.filter((id) => id !== eventId),
        })),
        vendors: prev.vendors.map((v) => ({
          ...v,
          eventIds: v.eventIds.filter((id) => id !== eventId),
        })),
        tasks: prev.tasks.map((t) => (t.eventId === eventId ? { ...t, eventId: null } : t)),
        expenses: prev.expenses.map((ex) =>
          ex.eventId === eventId ? { ...ex, eventId: null } : ex
        ),
        photos: prev.photos.map((p) =>
          p.albumEventId === eventId ? { ...p, albumEventId: null } : p
        ),
      }));
      return { ok: true };
    },
    [authUser]
  );

  const addTask = useCallback(
    async (input: {
      title: string;
      description: string;
      assignedMemberId: string | null;
      eventId: string | null;
      dueDate: string | null;
      priority: TaskPriority;
      status: TaskStatus;
    }): Promise<ActionResult> => {
      if (!input.title.trim()) {
        return { ok: false, error: "Please enter a task title." };
      }

      if (authUser) {
        const res = await apiRequest<{ task: WeddingTask }>("/api/tasks", {
          method: "POST",
          body: JSON.stringify({
            title: input.title.trim(),
            description: input.description.trim() || null,
            assignedMemberId: input.assignedMemberId || null,
            eventId: input.eventId || null,
            dueDate: input.dueDate || null,
            priority: input.priority,
            status: input.status,
          }),
        });
        if (!res.ok) return { ok: false, error: res.error };

        setState((prev) => ({ ...prev, tasks: [res.data.task, ...prev.tasks] }));
        return { ok: true };
      }

      const task: WeddingTask = {
        id: createId("tsk"),
        ...input,
        title: input.title.trim(),
        completedAt: input.status === "COMPLETED" ? new Date().toISOString() : null,
      };
      setState((prev) => ({ ...prev, tasks: [task, ...prev.tasks] }));
      return { ok: true };
    },
    [authUser]
  );

  const updateTask = useCallback(
    async (
      taskId: string,
      patch: Partial<Omit<WeddingTask, "id">>
    ): Promise<ActionResult> => {
      const target = state.tasks.find((t) => t.id === taskId);
      if (!target) return { ok: false, error: "Task not found." };

      if (authUser) {
        const res = await apiRequest<{ task: WeddingTask }>(`/api/tasks/${taskId}`, {
          method: "PATCH",
          body: JSON.stringify({
            ...(patch.title !== undefined ? { title: patch.title.trim() } : {}),
            ...(patch.description !== undefined
              ? { description: patch.description.trim() || null }
              : {}),
            ...(patch.assignedMemberId !== undefined
              ? { assignedMemberId: patch.assignedMemberId || null }
              : {}),
            ...(patch.eventId !== undefined ? { eventId: patch.eventId || null } : {}),
            ...(patch.dueDate !== undefined ? { dueDate: patch.dueDate || null } : {}),
            ...(patch.priority !== undefined ? { priority: patch.priority } : {}),
            ...(patch.status !== undefined ? { status: patch.status } : {}),
            ...(typeof target.version === "number" ? { version: target.version } : {}),
          }),
        });
        if (!res.ok) return { ok: false, error: res.error };

        setState((prev) => ({
          ...prev,
          tasks: prev.tasks.map((task) => (task.id === taskId ? res.data.task : task)),
        }));
        return { ok: true };
      }

      setState((prev) => ({
        ...prev,
        tasks: prev.tasks.map((task) => {
          if (task.id !== taskId) return task;
          const nextStatus = patch.status ?? task.status;
          let nextCompletedAt = task.completedAt;
          if (patch.status && patch.status !== task.status) {
            nextCompletedAt =
              nextStatus === "COMPLETED" ? new Date().toISOString() : null;
          }
          return { ...task, ...patch, completedAt: nextCompletedAt };
        }),
      }));
      return { ok: true };
    },
    [authUser, state.tasks]
  );

  const deleteTask = useCallback(
    async (taskId: string): Promise<ActionResult> => {
      if (authUser) {
        const res = await apiRequest<{ deleted: boolean }>(`/api/tasks/${taskId}`, {
          method: "DELETE",
        });
        if (!res.ok) return { ok: false, error: res.error };
      }

      setState((prev) => ({
        ...prev,
        tasks: prev.tasks.filter((t) => t.id !== taskId),
      }));
      return { ok: true };
    },
    [authUser]
  );

  const addGuest = useCallback(
    async (input: {
      name: string;
      email: string | null;
      phone: string | null;
      maxGuests: number;
      invitedEventIds: string[];
      notes: string;
    }): Promise<ActionResult> => {
      if (authUser) {
        const res = await apiRequest<{ guest: WeddingGuest }>("/api/guests", {
          method: "POST",
          body: JSON.stringify({
            name: input.name.trim(),
            email: input.email?.trim() || null,
            phone: input.phone?.trim() || null,
            maxGuests: Math.max(1, Math.floor(input.maxGuests)),
            invitedEventIds: input.invitedEventIds,
            notes: input.notes.trim() || null,
          }),
        });
        if (!res.ok) return { ok: false, error: res.error };

        setState((prev) => ({
          ...prev,
          guests: [...prev.guests, res.data.guest].sort((a, b) => a.name.localeCompare(b.name)),
        }));
        return { ok: true };
      }

      const guest: WeddingGuest = {
        id: createId("gst"),
        name: input.name.trim(),
        email: input.email?.trim() || null,
        phone: input.phone?.trim() || null,
        maxGuests: Math.max(1, Math.floor(input.maxGuests)),
        invitedEventIds: input.invitedEventIds,
        inviteToken: createCapabilityToken(24),
        invitation: {
          sentAt: null,
          lastSentAt: null,
          openedAt: null,
          lastReminderAt: null,
          reminderCount: 0,
        },
        rsvp: {
          status: "PENDING",
          attendingCount: 0,
          respondedAt: null,
          updatedAt: null,
        },
        notes: input.notes.trim(),
      };
      setState((prev) => ({
        ...prev,
        guests: [...prev.guests, guest].sort((a, b) => a.name.localeCompare(b.name)),
      }));
      return { ok: true };
    },
    [authUser]
  );

  const updateGuest = useCallback(
    async (
      guestId: string,
      patch: Partial<
        Pick<WeddingGuest, "name" | "email" | "phone" | "maxGuests" | "invitedEventIds" | "notes">
      >
    ): Promise<ActionResult> => {
      const target = state.guests.find((g) => g.id === guestId);
      if (!target) return { ok: false, error: "Guest not found." };

      if (
        patch.maxGuests !== undefined &&
        target.rsvp.status === "ATTENDING" &&
        patch.maxGuests < target.rsvp.attendingCount
      ) {
        return {
          ok: false,
          error: `Cannot lower max guests below ${target.rsvp.attendingCount} because this guest already RSVP'd for ${target.rsvp.attendingCount} people.`,
        };
      }

      if (authUser) {
        const res = await apiRequest<{ guest: WeddingGuest }>(`/api/guests/${guestId}`, {
          method: "PATCH",
          body: JSON.stringify({
            ...(patch.name !== undefined ? { name: patch.name.trim() } : {}),
            ...(patch.email !== undefined ? { email: patch.email?.trim() || null } : {}),
            ...(patch.phone !== undefined ? { phone: patch.phone?.trim() || null } : {}),
            ...(patch.maxGuests !== undefined ? { maxGuests: patch.maxGuests } : {}),
            ...(patch.invitedEventIds !== undefined
              ? { invitedEventIds: patch.invitedEventIds }
              : {}),
            ...(patch.notes !== undefined ? { notes: patch.notes?.trim() || null } : {}),
            ...(typeof target.version === "number" ? { version: target.version } : {}),
          }),
        });
        if (!res.ok) return { ok: false, error: res.error };

        setState((prev) => ({
          ...prev,
          guests: prev.guests
            .map((g) => (g.id === guestId ? res.data.guest : g))
            .sort((a, b) => a.name.localeCompare(b.name)),
        }));
        return { ok: true };
      }

      setState((prev) => ({
        ...prev,
        guests: prev.guests
          .map((g) => (g.id === guestId ? { ...g, ...patch } : g))
          .sort((a, b) => a.name.localeCompare(b.name)),
      }));
      return { ok: true };
    },
    [authUser, state.guests]
  );

  const deleteGuest = useCallback(
    async (guestId: string): Promise<ActionResult> => {
      if (authUser) {
        const res = await apiRequest<{ deleted: boolean }>(`/api/guests/${guestId}`, {
          method: "DELETE",
        });
        if (!res.ok) return { ok: false, error: res.error };
      }

      setState((prev) => ({
        ...prev,
        guests: prev.guests.filter((g) => g.id !== guestId),
      }));
      return { ok: true };
    },
    [authUser]
  );

  const importGuestsFromCsv = useCallback(
    async (rows: ParsedGuestCsvRow[], defaultEventIds: string[]) => {
      if (authUser) {
        const validRows = rows
          .filter((r) => !r.error)
          .map((r) => ({
            name: r.name,
            email: r.email,
            phone: r.phone,
            maxGuests: r.maxGuests,
            notes: "Imported via CSV",
          }));
        const clientSkipped = rows.length - validRows.length;

        if (validRows.length === 0) {
          return {
            ok: false,
            error: "No valid guest rows found to import.",
            createdCount: 0,
            skippedCount: clientSkipped,
          };
        }

        const res = await apiRequest<{
          createdCount: number;
          skippedCount: number;
          guests: WeddingGuest[];
        }>("/api/guests/import", {
          method: "POST",
          body: JSON.stringify({
            rows: validRows,
            defaultEventIds,
          }),
        });
        if (!res.ok) {
          return {
            ok: false,
            error: res.error,
            createdCount: 0,
            skippedCount: rows.length,
          };
        }

        if (res.data.guests.length > 0) {
          setState((prev) => ({
            ...prev,
            guests: [...prev.guests, ...res.data.guests].sort((a, b) =>
              a.name.localeCompare(b.name)
            ),
          }));
        }

        return {
          ok: true,
          createdCount: res.data.createdCount,
          skippedCount: clientSkipped + res.data.skippedCount,
        };
      }

      const existingEmails = new Set(
        state.guests
          .map((g) => g.email?.trim().toLowerCase())
          .filter((e): e is string => Boolean(e))
      );

      let createdCount = 0;
      let skippedCount = 0;
      const newGuests: WeddingGuest[] = [];

      for (const row of rows) {
        if (row.error) {
          skippedCount += 1;
          continue;
        }
        const normalized = row.email?.trim().toLowerCase();
        if (normalized && existingEmails.has(normalized)) {
          skippedCount += 1;
          continue;
        }
        if (normalized) existingEmails.add(normalized);
        createdCount += 1;
        newGuests.push({
          id: createId("gst"),
          name: row.name,
          email: row.email,
          phone: row.phone,
          maxGuests: row.maxGuests,
          invitedEventIds: defaultEventIds,
          inviteToken: createCapabilityToken(24),
          invitation: {
            sentAt: null,
            lastSentAt: null,
            openedAt: null,
            lastReminderAt: null,
            reminderCount: 0,
          },
          rsvp: {
            status: "PENDING",
            attendingCount: 0,
            respondedAt: null,
            updatedAt: null,
          },
          notes: "Imported via CSV",
        });
      }

      if (newGuests.length > 0) {
        setState((prev) => ({
          ...prev,
          guests: [...prev.guests, ...newGuests].sort((a, b) => a.name.localeCompare(b.name)),
        }));
      }

      return { ok: true, createdCount, skippedCount };
    },
    [authUser, state.guests]
  );

  const getGuestInvitationLink = useCallback(
    async (guestId: string) => {
      if (authUser) {
        const res = await apiRequest<{
          invitationUrl: string;
          whatsappShareUrl: string;
        }>(`/api/guests/${guestId}/invitation-link`);
        if (!res.ok) {
          return { ok: false, error: res.error };
        }
        return {
          ok: true,
          invitationUrl: res.data.invitationUrl,
          whatsappShareUrl: res.data.whatsappShareUrl,
        };
      }

      const target = state.guests.find((g) => g.id === guestId);
      if (!target) return { ok: false, error: "Guest not found." };

      const origin =
        typeof window !== "undefined" ? window.location.origin : "http://localhost:3000";
      const invitationUrl = `${origin}/invite/${target.inviteToken ?? ""}`;
      const whatsappShareUrl = buildWhatsAppShareUrl(
        target.name,
        state.wedding.title,
        invitationUrl
      );
      return { ok: true, invitationUrl, whatsappShareUrl };
    },
    [authUser, state.guests, state.wedding.title]
  );

  const sendSingleInvite = useCallback(
    async (guestId: string): Promise<ActionResult> => {
      const target = state.guests.find((g) => g.id === guestId);
      if (!target) return { ok: false, error: "Guest not found." };
      if (!target.email) {
        return {
          ok: false,
          error: "This guest has no email address. Use Share on WhatsApp instead.",
        };
      }

      if (authUser) {
        const res = await apiRequest<{ guest: WeddingGuest }>(
          `/api/guests/${guestId}/send-invite`,
          { method: "POST" }
        );
        if (!res.ok) return { ok: false, error: res.error };

        setState((prev) => ({
          ...prev,
          guests: prev.guests.map((g) => (g.id === guestId ? res.data.guest : g)),
        }));
        return { ok: true };
      }

      const now = new Date().toISOString();
      setState((prev) => ({
        ...prev,
        guests: prev.guests.map((g) =>
          g.id === guestId
            ? {
                ...g,
                invitation: {
                  ...g.invitation,
                  sentAt: g.invitation.sentAt ?? now,
                  lastSentAt: now,
                },
              }
            : g
        ),
      }));
      return { ok: true };
    },
    [authUser, state.guests]
  );

  const sendSingleReminder = useCallback(
    async (guestId: string): Promise<ActionResult> => {
      const target = state.guests.find((g) => g.id === guestId);
      if (!target) return { ok: false, error: "Guest not found." };
      if (!target.email) {
        return { ok: false, error: "This guest has no email address." };
      }
      if (target.rsvp.status !== "PENDING") {
        return { ok: false, error: "Reminders are only sent to Pending RSVP guests." };
      }

      if (authUser) {
        const res = await apiRequest<{ guest: WeddingGuest }>(
          `/api/guests/${guestId}/send-reminder`,
          { method: "POST" }
        );
        if (!res.ok) return { ok: false, error: res.error };

        setState((prev) => ({
          ...prev,
          guests: prev.guests.map((g) => (g.id === guestId ? res.data.guest : g)),
        }));
        return { ok: true };
      }

      const now = new Date().toISOString();
      setState((prev) => ({
        ...prev,
        guests: prev.guests.map((g) =>
          g.id === guestId
            ? {
                ...g,
                invitation: {
                  ...g.invitation,
                  lastReminderAt: now,
                  reminderCount: g.invitation.reminderCount + 1,
                },
              }
            : g
        ),
      }));
      return { ok: true };
    },
    [authUser, state.guests]
  );

  const sendBulkInvites = useCallback(
    async (guestIds?: string[]) => {
      if (authUser) {
        const res = await apiRequest<{
          batchId: string;
          queuedCount: number;
          skippedNoEmailCount: number;
        }>("/api/guests/send-invites-bulk", {
          method: "POST",
          body: JSON.stringify({
            scope: guestIds && guestIds.length > 0 ? "SELECTED" : "ALL_UNSENT",
            ...(guestIds && guestIds.length > 0 ? { guestIds } : {}),
          }),
        });
        if (!res.ok) {
          return {
            ok: false,
            error: res.error,
            queuedCount: 0,
            skippedNoEmail: 0,
          };
        }
        return {
          ok: true,
          batchId: res.data.batchId,
          queuedCount: res.data.queuedCount,
          skippedNoEmail: res.data.skippedNoEmailCount,
        };
      }

      const now = new Date().toISOString();
      const selectedSet = guestIds ? new Set(guestIds) : null;
      const matchesInvite = (g: WeddingGuest) =>
        selectedSet ? selectedSet.has(g.id) : g.invitation.sentAt === null;

      let queuedCount = 0;
      let skippedNoEmail = 0;
      for (const g of state.guests) {
        if (!matchesInvite(g)) continue;
        if (g.email) queuedCount += 1;
        else skippedNoEmail += 1;
      }

      if (queuedCount > 0) {
        setState((prev) => ({
          ...prev,
          guests: prev.guests.map((g) => {
            if (!matchesInvite(g) || !g.email) return g;
            return {
              ...g,
              invitation: {
                ...g.invitation,
                sentAt: g.invitation.sentAt ?? now,
                lastSentAt: now,
              },
            };
          }),
        }));
      }

      return { ok: true, queuedCount, skippedNoEmail };
    },
    [authUser, state.guests]
  );

  const sendPendingReminders = useCallback(
    async (guestIds?: string[]) => {
      if (authUser) {
        const res = await apiRequest<{
          batchId: string;
          queuedCount: number;
          skippedNoEmailCount: number;
        }>("/api/guests/send-reminders", {
          method: "POST",
          body: JSON.stringify({
            scope: guestIds && guestIds.length > 0 ? "SELECTED" : "ALL_PENDING_RSVP",
            ...(guestIds && guestIds.length > 0 ? { guestIds } : {}),
          }),
        });
        if (!res.ok) {
          return {
            ok: false,
            error: res.error,
            queuedCount: 0,
            skippedNoEmail: 0,
          };
        }
        return {
          ok: true,
          batchId: res.data.batchId,
          queuedCount: res.data.queuedCount,
          skippedNoEmail: res.data.skippedNoEmailCount,
        };
      }

      const now = new Date().toISOString();
      const selectedSet = guestIds ? new Set(guestIds) : null;
      const matchesReminder = (g: WeddingGuest) =>
        g.rsvp.status === "PENDING" &&
        (selectedSet ? selectedSet.has(g.id) : g.invitation.sentAt !== null);

      let queuedCount = 0;
      let skippedNoEmail = 0;
      for (const g of state.guests) {
        if (!matchesReminder(g)) continue;
        if (g.email) queuedCount += 1;
        else skippedNoEmail += 1;
      }

      if (queuedCount > 0) {
        setState((prev) => ({
          ...prev,
          guests: prev.guests.map((g) => {
            if (!matchesReminder(g) || !g.email) return g;
            return {
              ...g,
              invitation: {
                ...g.invitation,
                lastReminderAt: now,
                reminderCount: g.invitation.reminderCount + 1,
              },
            };
          }),
        }));
      }

      return { ok: true, queuedCount, skippedNoEmail };
    },
    [authUser, state.guests]
  );

  const fetchEmailBatchStatus = useCallback(
    async (batchId: string) => {
      if (!authUser) return { ok: false, error: "Demo mode sends immediately without batch queues." };
      const res = await apiRequest<{
        batchId: string;
        total: number;
        pending: number;
        processing: number;
        sent: number;
        failed: number;
        cancelled: number;
        completed: boolean;
      }>(`/api/email-batches/${encodeURIComponent(batchId)}`);
      if (!res.ok) return { ok: false, error: res.error };
      return { ok: true, batch: res.data };
    },
    [authUser]
  );

  const retryEmailBatch = useCallback(
    async (batchId: string) => {
      if (!authUser) return { ok: false, error: "Demo mode does not use queued batches." };
      const res = await apiRequest<{ requeuedCount: number }>(
        `/api/email-batches/${encodeURIComponent(batchId)}/retry-failed`,
        { method: "POST" }
      );
      if (!res.ok) return { ok: false, error: res.error };
      return { ok: true, requeuedCount: res.data.requeuedCount };
    },
    [authUser]
  );

  const markInviteOpened = useCallback((inviteToken: string) => {
    const now = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      guests: prev.guests.map((g) =>
        g.inviteToken === inviteToken && !g.invitation.openedAt
          ? { ...g, invitation: { ...g.invitation, openedAt: now } }
          : g
      ),
    }));
  }, []);

  const submitGuestRsvp = useCallback(
    (
      inviteToken: string,
      status: Exclude<RsvpStatus, "PENDING">,
      attendingCount: number
    ): ActionResult => {
      const target = state.guests.find((g) => g.inviteToken === inviteToken);
      if (!target) return { ok: false, error: "Invitation link is invalid." };

      const validationError = validateGuestRsvpInput(status, attendingCount, target.maxGuests);
      if (validationError) {
        return { ok: false, error: validationError };
      }

      const now = new Date().toISOString();
      const normalizedCount = status === "ATTENDING" ? attendingCount : 0;

      setState((prev) => ({
        ...prev,
        guests: prev.guests.map((g) =>
          g.inviteToken === inviteToken
            ? {
                ...g,
                rsvp: {
                  status,
                  attendingCount: normalizedCount,
                  respondedAt: g.rsvp.respondedAt ?? now,
                  updatedAt: now,
                },
              }
            : g
        ),
      }));

      return { ok: true };
    },
    [state.guests]
  );

  const addExpense = useCallback(
    async (input: {
      title: string;
      amountRupees: number;
      expenseDate: string;
      category: ExpenseCategory;
      eventId: string | null;
      vendorId: string | null;
      notes: string;
    }): Promise<ActionResult> => {
      if (!input.title.trim()) {
        return { ok: false, error: "Please enter an expense description." };
      }
      if (!Number.isFinite(input.amountRupees) || input.amountRupees <= 0) {
        return {
          ok: false,
          error: `Please enter an amount greater than ${formatInrFromPaise(0)}.`,
        };
      }

      const amountPaise = Math.max(1, rupeesToPaise(input.amountRupees));
      if (authUser) {
        const res = await apiRequest<{ expense: WeddingExpense }>("/api/expenses", {
          method: "POST",
          body: JSON.stringify({
            title: input.title.trim(),
            amountPaise,
            expenseDate: input.expenseDate,
            category: input.category,
            eventId: input.eventId || null,
            vendorId: input.vendorId || null,
            notes: input.notes.trim() || null,
          }),
        });
        if (!res.ok) return { ok: false, error: res.error };

        setState((prev) => ({
          ...prev,
          expenses: [res.data.expense, ...prev.expenses].sort((a, b) =>
            b.expenseDate.localeCompare(a.expenseDate)
          ),
        }));
        return { ok: true };
      }

      const expense: WeddingExpense = {
        id: createId("exp"),
        title: input.title.trim(),
        amountPaise,
        expenseDate: input.expenseDate,
        category: input.category,
        eventId: input.eventId,
        vendorId: input.vendorId,
        notes: input.notes,
      };
      setState((prev) => ({
        ...prev,
        expenses: [expense, ...prev.expenses].sort((a, b) =>
          b.expenseDate.localeCompare(a.expenseDate)
        ),
      }));
      return { ok: true };
    },
    [authUser]
  );

  const updateExpense = useCallback(
    async (
      expenseId: string,
      patch: Partial<Omit<WeddingExpense, "id" | "amountPaise">> & {
        amountRupees?: number;
      }
    ): Promise<ActionResult> => {
      if (patch.title !== undefined && !patch.title.trim()) {
        return { ok: false, error: "Please enter an expense description." };
      }
      if (
        patch.amountRupees !== undefined &&
        (!Number.isFinite(patch.amountRupees) || patch.amountRupees <= 0)
      ) {
        return {
          ok: false,
          error: `Please enter an amount greater than ${formatInrFromPaise(0)}.`,
        };
      }

      if (authUser) {
        const res = await apiRequest<{ expense: WeddingExpense }>(
          `/api/expenses/${expenseId}`,
          {
            method: "PATCH",
            body: JSON.stringify({
              ...(patch.title !== undefined ? { title: patch.title.trim() } : {}),
              ...(patch.amountRupees !== undefined
                ? { amountPaise: Math.max(1, rupeesToPaise(patch.amountRupees)) }
                : {}),
              ...(patch.expenseDate !== undefined
                ? { expenseDate: patch.expenseDate }
                : {}),
              ...(patch.category !== undefined ? { category: patch.category } : {}),
              ...(patch.eventId !== undefined ? { eventId: patch.eventId || null } : {}),
              ...(patch.vendorId !== undefined ? { vendorId: patch.vendorId || null } : {}),
              ...(patch.notes !== undefined ? { notes: patch.notes.trim() || null } : {}),
            }),
          }
        );
        if (!res.ok) return { ok: false, error: res.error };

        setState((prev) => ({
          ...prev,
          expenses: prev.expenses
            .map((ex) => (ex.id === expenseId ? res.data.expense : ex))
            .sort((a, b) => b.expenseDate.localeCompare(a.expenseDate)),
        }));
        return { ok: true };
      }

      const { amountRupees, ...rest } = patch;
      const nextPatch: Partial<Omit<WeddingExpense, "id">> = {
        ...rest,
        ...(rest.title !== undefined ? { title: rest.title.trim() } : {}),
        ...(amountRupees !== undefined
          ? { amountPaise: Math.max(1, rupeesToPaise(amountRupees)) }
          : {}),
      };
      setState((prev) => ({
        ...prev,
        expenses: prev.expenses
          .map((ex) => (ex.id === expenseId ? { ...ex, ...nextPatch } : ex))
          .sort((a, b) => b.expenseDate.localeCompare(a.expenseDate)),
      }));
      return { ok: true };
    },
    [authUser]
  );

  const deleteExpense = useCallback(
    async (expenseId: string): Promise<ActionResult> => {
      if (authUser) {
        const res = await apiRequest<{ deleted: boolean }>(`/api/expenses/${expenseId}`, {
          method: "DELETE",
        });
        if (!res.ok) return { ok: false, error: res.error };
      }

      setState((prev) => ({
        ...prev,
        expenses: prev.expenses.filter((ex) => ex.id !== expenseId),
      }));
      return { ok: true };
    },
    [authUser]
  );

  const addVendor = useCallback(
    async (input: {
      name: string;
      category: VendorCategory;
      contactPerson: string | null;
      phone: string | null;
      email: string | null;
      address: string | null;
      website: string | null;
      agreedCostRupees: number | null;
      eventIds: string[];
      notes: string;
    }): Promise<ActionResult> => {
      const validationError = validateVendorFields(input);
      if (validationError) {
        return { ok: false, error: validationError };
      }

      const agreedCostPaise =
        input.agreedCostRupees !== null ? rupeesToPaise(input.agreedCostRupees) : null;

      if (authUser) {
        const res = await apiRequest<{ vendor: WeddingVendor }>("/api/vendors", {
          method: "POST",
          body: JSON.stringify({
            name: input.name.trim(),
            category: input.category,
            contactPerson: input.contactPerson?.trim() || null,
            phone: input.phone?.trim() || null,
            email: input.email?.trim() || null,
            address: input.address?.trim() || null,
            website: input.website?.trim() || null,
            agreedCostPaise,
            eventIds: input.eventIds,
            notes: input.notes.trim() || null,
          }),
        });
        if (!res.ok) return { ok: false, error: res.error };

        setState((prev) => ({
          ...prev,
          vendors: [...prev.vendors, res.data.vendor].sort((a, b) =>
            a.name.localeCompare(b.name)
          ),
        }));
        return { ok: true };
      }

      const { agreedCostRupees: _ignoredCost, ...rest } = input;
      const vendor: WeddingVendor = {
        id: createId("vnd"),
        ...rest,
        name: input.name.trim(),
        agreedCostPaise,
        source: "MANUAL",
        externalPlaceId: null,
      };
      setState((prev) => ({
        ...prev,
        vendors: [...prev.vendors, vendor].sort((a, b) => a.name.localeCompare(b.name)),
      }));
      return { ok: true };
    },
    [authUser]
  );

  const addVendorFromDiscovery = useCallback(
    async (discovered: DiscoveredVendor): Promise<ActionResult> => {
      const normalizedName = discovered.name.trim().toLowerCase();
      const normalizedAddress = discovered.address.trim().toLowerCase();
      if (
        state.vendors.some(
          (v) =>
            v.externalPlaceId === discovered.externalPlaceId ||
            (v.name.trim().toLowerCase() === normalizedName &&
              (v.address ?? "").trim().toLowerCase() === normalizedAddress)
        )
      ) {
        return { ok: false, error: "This vendor is already saved in My Vendors." };
      }

      if (authUser) {
        const res = await apiRequest<{ vendor: WeddingVendor }>("/api/vendors", {
          method: "POST",
          body: JSON.stringify({
            name: discovered.name,
            category: discovered.category,
            phone: discovered.phone,
            address: discovered.address,
            website: discovered.website,
            agreedCostPaise: null,
            eventIds: [],
            notes: `Saved from Vendor Discovery (${discovered.rating} rating).`,
          }),
        });
        if (!res.ok) return { ok: false, error: res.error };

        setState((prev) => ({
          ...prev,
          vendors: [...prev.vendors, res.data.vendor].sort((a, b) =>
            a.name.localeCompare(b.name)
          ),
        }));
        return { ok: true };
      }

      const vendor: WeddingVendor = {
        id: createId("vnd"),
        name: discovered.name,
        category: discovered.category,
        contactPerson: null,
        phone: discovered.phone,
        email: null,
        address: discovered.address,
        website: discovered.website,
        agreedCostPaise: null,
        eventIds: [],
        notes: `Saved from Vendor Discovery (${discovered.rating} rating).`,
        source: "GOOGLE_PLACES",
        externalPlaceId: discovered.externalPlaceId,
      };
      setState((prev) => ({
        ...prev,
        vendors: [...prev.vendors, vendor].sort((a, b) => a.name.localeCompare(b.name)),
      }));
      return { ok: true };
    },
    [authUser, state.vendors]
  );

  const updateVendor = useCallback(
    async (
      vendorId: string,
      patch: Partial<Omit<WeddingVendor, "id" | "agreedCostPaise">> & {
        agreedCostRupees?: number | null;
      }
    ): Promise<ActionResult> => {
      const validationError = validateVendorFields(patch);
      if (validationError) {
        return { ok: false, error: validationError };
      }

      if (authUser) {
        const res = await apiRequest<{ vendor: WeddingVendor }>(
          `/api/vendors/${vendorId}`,
          {
            method: "PATCH",
            body: JSON.stringify({
              ...(patch.name !== undefined ? { name: patch.name.trim() } : {}),
              ...(patch.category !== undefined ? { category: patch.category } : {}),
              ...(patch.contactPerson !== undefined
                ? { contactPerson: patch.contactPerson?.trim() || null }
                : {}),
              ...(patch.phone !== undefined ? { phone: patch.phone?.trim() || null } : {}),
              ...(patch.email !== undefined ? { email: patch.email?.trim() || null } : {}),
              ...(patch.address !== undefined
                ? { address: patch.address?.trim() || null }
                : {}),
              ...(patch.website !== undefined
                ? { website: patch.website?.trim() || null }
                : {}),
              ...(patch.agreedCostRupees !== undefined
                ? {
                    agreedCostPaise:
                      patch.agreedCostRupees !== null
                        ? rupeesToPaise(patch.agreedCostRupees)
                        : null,
                  }
                : {}),
              ...(patch.eventIds !== undefined ? { eventIds: patch.eventIds } : {}),
              ...(patch.notes !== undefined ? { notes: patch.notes?.trim() || null } : {}),
            }),
          }
        );
        if (!res.ok) return { ok: false, error: res.error };

        setState((prev) => ({
          ...prev,
          vendors: prev.vendors
            .map((v) => (v.id === vendorId ? res.data.vendor : v))
            .sort((a, b) => a.name.localeCompare(b.name)),
        }));
        return { ok: true };
      }

      const { agreedCostRupees, ...rest } = patch;
      const nextPatch: Partial<Omit<WeddingVendor, "id">> = {
        ...rest,
        ...(rest.name !== undefined ? { name: rest.name.trim() } : {}),
        ...(agreedCostRupees !== undefined
          ? {
              agreedCostPaise:
                agreedCostRupees !== null ? rupeesToPaise(agreedCostRupees) : null,
            }
          : {}),
      };
      setState((prev) => ({
        ...prev,
        vendors: prev.vendors
          .map((v) => (v.id === vendorId ? { ...v, ...nextPatch } : v))
          .sort((a, b) => a.name.localeCompare(b.name)),
      }));
      return { ok: true };
    },
    [authUser]
  );

  const deleteVendor = useCallback(
    async (vendorId: string): Promise<ActionResult> => {
      if (authUser) {
        const res = await apiRequest<{ deleted: boolean }>(`/api/vendors/${vendorId}`, {
          method: "DELETE",
        });
        if (!res.ok) return { ok: false, error: res.error };
      }

      setState((prev) => ({
        ...prev,
        vendors: prev.vendors.filter((v) => v.id !== vendorId),
        expenses: prev.expenses.map((ex) =>
          ex.vendorId === vendorId ? { ...ex, vendorId: null } : ex
        ),
      }));
      return { ok: true };
    },
    [authUser]
  );

  const selectPhotoAlbum = useCallback(
    async (albumKey: string): Promise<ActionResult> => {
      setActivePhotoAlbum(albumKey);
      if (!authUser) {
        return { ok: true };
      }

      const query = new URLSearchParams({ limit: "24" });
      if (albumKey === "OTHER") {
        query.set("albumEventId", "other");
      } else if (albumKey !== "ALL") {
        query.set("albumEventId", albumKey);
      }

      const res = await apiRequest<{
        items: WeddingPhoto[];
        total: number;
        nextCursor: string | null;
      }>(`/api/photos?${query.toString()}`);

      if (!res.ok) {
        return { ok: false, error: res.error };
      }

      setPhotosTotal(res.data.total);
      if (albumKey === "ALL") {
        setPhotosAllTotal(res.data.total);
      }
      setPhotosNextCursor(res.data.nextCursor);
      setState((prev) => ({ ...prev, photos: res.data.items }));
      return { ok: true };
    },
    [authUser]
  );

  const loadMorePhotos = useCallback(async (): Promise<ActionResult> => {
    if (!authUser) return { ok: true };
    if (!photosNextCursor) return { ok: true };

    const query = new URLSearchParams({ limit: "24", cursor: photosNextCursor });
    if (activePhotoAlbum === "OTHER") {
      query.set("albumEventId", "other");
    } else if (activePhotoAlbum !== "ALL") {
      query.set("albumEventId", activePhotoAlbum);
    }

    const res = await apiRequest<{
      items: WeddingPhoto[];
      total: number;
      nextCursor: string | null;
    }>(`/api/photos?${query.toString()}`);

    if (!res.ok) {
      return { ok: false, error: res.error };
    }

    setPhotosTotal(res.data.total);
    if (activePhotoAlbum === "ALL") {
      setPhotosAllTotal(res.data.total);
    }
    setPhotosNextCursor(res.data.nextCursor);
    setState((prev) => {
      const existingIds = new Set(prev.photos.map((p) => p.id));
      const incoming = res.data.items.filter((p) => !existingIds.has(p.id));
      return { ...prev, photos: [...prev.photos, ...incoming] };
    });
    return { ok: true };
  }, [activePhotoAlbum, authUser, photosNextCursor]);

  const uploadPhoto = useCallback(
    async (input: {
      title: string;
      albumEventId: string | null;
      uploadedByType: "MEMBER" | "GUEST";
      uploadedByLabel: string;
      file: File;
      dataUrl?: string;
    }): Promise<ActionResult> => {
      if (input.uploadedByType === "GUEST") {
        if (!state.wedding.gallery.isEnabled || !state.wedding.gallery.guestUploadEnabled) {
          return { ok: false, error: "Guest uploads are currently disabled by the couple." };
        }
      }

      const validationError = validateImageFile(input.file);
      if (validationError) {
        return { ok: false, error: validationError };
      }

      if (authUser) {
        const uploadRes = await uploadMemberGalleryPhoto({
          file: input.file,
          albumEventId: input.albumEventId,
        });
        if (!uploadRes.ok) {
          return { ok: false, error: uploadRes.error };
        }

        const matchesActiveAlbum =
          activePhotoAlbum === "ALL" ||
          (activePhotoAlbum === "OTHER" && uploadRes.photo.albumEventId === null) ||
          uploadRes.photo.albumEventId === activePhotoAlbum;

        setPhotosAllTotal((prev) => prev + 1);
        if (matchesActiveAlbum) {
          setPhotosTotal((prev) => prev + 1);
          setState((prev) => ({ ...prev, photos: [uploadRes.photo, ...prev.photos] }));
        }
        return { ok: true };
      }

      let resolvedDataUrl = input.dataUrl;
      if (!resolvedDataUrl) {
        const readResult = await readImageFileAsDataUrl(input.file);
        if (!readResult.ok) {
          return { ok: false, error: readResult.error };
        }
        resolvedDataUrl = readResult.dataUrl;
      }

      const photo = createPhotoRecord({
        title: input.title,
        albumEventId: input.albumEventId,
        uploadedByType: input.uploadedByType,
        uploadedByLabel: input.uploadedByLabel,
        file: input.file,
        dataUrl: resolvedDataUrl,
        paletteIndex: state.photos.length,
      });

      setPhotosAllTotal((prev) => prev + 1);
      setPhotosTotal((prev) => prev + 1);
      setState((prev) => ({ ...prev, photos: [photo, ...prev.photos] }));
      return { ok: true };
    },
    [
      activePhotoAlbum,
      authUser,
      state.photos.length,
      state.wedding.gallery.guestUploadEnabled,
      state.wedding.gallery.isEnabled,
    ]
  );

  const downloadPhoto = useCallback(
    async (photoId: string): Promise<ActionResult & { url?: string | null }> => {
      if (authUser) {
        const res = await apiRequest<{ url: string }>(
          `/api/photos/${encodeURIComponent(photoId)}/download`
        );
        if (!res.ok) {
          return { ok: false, error: res.error };
        }
        return { ok: true, url: res.data.url };
      }

      const found = state.photos.find((p) => p.id === photoId);
      return { ok: true, url: found?.dataUrl ?? null };
    },
    [authUser, state.photos]
  );

  const deletePhoto = useCallback(
    async (photoId: string): Promise<ActionResult> => {
      if (authUser) {
        const res = await apiRequest<{ deleted: true }>(
          `/api/photos/${encodeURIComponent(photoId)}`,
          { method: "DELETE" }
        );
        if (!res.ok) {
          return { ok: false, error: res.error };
        }
      }

      setPhotosAllTotal((prev) => Math.max(0, prev - 1));
      setPhotosTotal((prev) => Math.max(0, prev - 1));
      setState((prev) => ({
        ...prev,
        photos: prev.photos.filter((p) => p.id !== photoId),
      }));
      return { ok: true };
    },
    [authUser]
  );

  const uploadWeddingCoverPhoto = useCallback(
    async (file: File): Promise<ActionResult> => {
      if (authUser) {
        const res = await uploadCoverPhoto({
          file,
          targetType: "WEDDING",
        });
        if (!res.ok) return { ok: false, error: res.error };
        setState((prev) => ({
          ...prev,
          wedding: { ...prev.wedding, coverDataUrl: res.coverDataUrl },
        }));
        return { ok: true };
      }

      const readRes = await readImageFileAsDataUrl(file);
      if (!readRes.ok) return { ok: false, error: readRes.error };
      setState((prev) => ({
        ...prev,
        wedding: { ...prev.wedding, coverDataUrl: readRes.dataUrl },
      }));
      return { ok: true };
    },
    [authUser]
  );

  const removeWeddingCoverPhoto = useCallback(async (): Promise<ActionResult> => {
    if (authUser) {
      const res = await apiRequest<{ removed: true }>("/api/weddings/current/cover", {
        method: "DELETE",
      });
      if (!res.ok) return { ok: false, error: res.error };
    }
    setState((prev) => ({
      ...prev,
      wedding: { ...prev.wedding, coverDataUrl: null },
    }));
    return { ok: true };
  }, [authUser]);

  const uploadEventCoverPhoto = useCallback(
    async (eventId: string, file: File): Promise<ActionResult> => {
      if (authUser) {
        const res = await uploadCoverPhoto({
          file,
          targetType: "EVENT",
          eventId,
        });
        if (!res.ok) return { ok: false, error: res.error };
        setState((prev) => ({
          ...prev,
          events: prev.events.map((ev) =>
            ev.id === eventId ? { ...ev, coverDataUrl: res.coverDataUrl } : ev
          ),
        }));
        return { ok: true };
      }

      const readRes = await readImageFileAsDataUrl(file);
      if (!readRes.ok) return { ok: false, error: readRes.error };
      setState((prev) => ({
        ...prev,
        events: prev.events.map((ev) =>
          ev.id === eventId ? { ...ev, coverDataUrl: readRes.dataUrl } : ev
        ),
      }));
      return { ok: true };
    },
    [authUser]
  );

  const removeEventCoverPhoto = useCallback(
    async (eventId: string): Promise<ActionResult> => {
      if (authUser) {
        const res = await apiRequest<{ removed: true }>(
          `/api/weddings/current/cover?eventId=${encodeURIComponent(eventId)}`,
          { method: "DELETE" }
        );
        if (!res.ok) return { ok: false, error: res.error };
      }
      setState((prev) => ({
        ...prev,
        events: prev.events.map((ev) =>
          ev.id === eventId ? { ...ev, coverDataUrl: null } : ev
        ),
      }));
      return { ok: true };
    },
    [authUser]
  );

  const value = useMemo<WorkspaceContextValue>(
    () => ({
      state,
      hydrated,
      collectionsReady,
      authLoading,
      isAuthenticated: Boolean(authUser),
      authUser,
      authenticatedGalleryUrl,
      photosTotal,
      photosAllTotal,
      activePhotoAlbum,
      photosNextCursor,
      hydrateFromServerAuth,
      refreshAuth,
      logout,
      activeMember,
      setActiveMemberId,
      resetDemoData,
      updateWeddingDetails,
      updateWebsiteSettings,
      updateGallerySettings,
      updateLivestream,
      inviteMember,
      revokeMemberInvite,
      updateMemberRole,
      removeMember,
      addEvent,
      updateEvent,
      getEventDeleteImpact,
      fetchEventDeleteImpact,
      deleteEvent,
      addTask,
      updateTask,
      deleteTask,
      addGuest,
      updateGuest,
      deleteGuest,
      importGuestsFromCsv,
      getGuestInvitationLink,
      sendSingleInvite,
      sendSingleReminder,
      sendBulkInvites,
      sendPendingReminders,
      fetchEmailBatchStatus,
      retryEmailBatch,
      markInviteOpened,
      submitGuestRsvp,
      addExpense,
      updateExpense,
      deleteExpense,
      addVendor,
      addVendorFromDiscovery,
      updateVendor,
      deleteVendor,
      selectPhotoAlbum,
      loadMorePhotos,
      uploadPhoto,
      downloadPhoto,
      deletePhoto,
      uploadWeddingCoverPhoto,
      removeWeddingCoverPhoto,
      uploadEventCoverPhoto,
      removeEventCoverPhoto,
    }),
    [
      state,
      hydrated,
      collectionsReady,
      authLoading,
      authUser,
      authenticatedGalleryUrl,
      photosTotal,
      photosAllTotal,
      activePhotoAlbum,
      photosNextCursor,
      hydrateFromServerAuth,
      refreshAuth,
      logout,
      activeMember,
      setActiveMemberId,
      resetDemoData,
      updateWeddingDetails,
      updateWebsiteSettings,
      updateGallerySettings,
      updateLivestream,
      inviteMember,
      revokeMemberInvite,
      updateMemberRole,
      removeMember,
      addEvent,
      updateEvent,
      getEventDeleteImpact,
      fetchEventDeleteImpact,
      deleteEvent,
      addTask,
      updateTask,
      deleteTask,
      addGuest,
      updateGuest,
      deleteGuest,
      importGuestsFromCsv,
      getGuestInvitationLink,
      sendSingleInvite,
      sendSingleReminder,
      sendBulkInvites,
      sendPendingReminders,
      fetchEmailBatchStatus,
      retryEmailBatch,
      markInviteOpened,
      submitGuestRsvp,
      addExpense,
      updateExpense,
      deleteExpense,
      addVendor,
      addVendorFromDiscovery,
      updateVendor,
      deleteVendor,
      selectPhotoAlbum,
      loadMorePhotos,
      uploadPhoto,
      downloadPhoto,
      deletePhoto,
      uploadWeddingCoverPhoto,
      removeWeddingCoverPhoto,
      uploadEventCoverPhoto,
      removeEventCoverPhoto,
    ]
  );

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspace(): WorkspaceContextValue {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) {
    throw new Error("useWorkspace must be used inside WorkspaceProvider");
  }
  return ctx;
}
