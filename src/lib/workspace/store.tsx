"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type {
  DiscoveredVendor,
  EventType,
  ExpenseCategory,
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
  createCapabilityToken,
  createId,
  createPhotoRecord,
  isValidEmail,
  parseYouTubeVideoId,
  rupeesToPaise,
  slugifyWebsiteSlug,
  sortEventsChronologically,
  validateGuestRsvpInput,
  validateImageFile,
  type ParsedGuestCsvRow,
} from "./helpers";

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
  authLoading: boolean;
  isAuthenticated: boolean;
  authUser: AuthUserInfo | null;
  authenticatedGalleryUrl: string | null;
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
  }) => void;
  updateWebsiteSettings: (patch: {
    slug?: string;
    theme?: WebsiteThemeId;
    isPublished?: boolean;
    welcomeMessage?: string;
    showGallery?: boolean;
  }) => ActionResult;
  updateGallerySettings: (patch: {
    isEnabled?: boolean;
    guestUploadEnabled?: boolean;
  }) => void;
  updateLivestream: (youtubeUrl: string | null) => ActionResult;

  // Members (Admin only)
  inviteMember: (email: string, role: MemberRole) => ActionResult;
  revokeMemberInvite: (inviteId: string) => ActionResult;
  updateMemberRole: (memberId: string, role: MemberRole) => ActionResult;
  removeMember: (memberId: string) => ActionResult;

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
  }) => ActionResult;
  seedOnboardingEvents: (
    weddingId: string,
    eventsInput: Array<Omit<WeddingEvent, "id">>
  ) => void;
  updateEvent: (eventId: string, patch: Partial<Omit<WeddingEvent, "id">>) => ActionResult;
  getEventDeleteImpact: (eventId: string) => EventDeleteImpact;
  deleteEvent: (eventId: string) => void;

  // Tasks
  addTask: (input: {
    title: string;
    description: string;
    assignedMemberId: string | null;
    eventId: string | null;
    dueDate: string | null;
    priority: TaskPriority;
    status: TaskStatus;
  }) => void;
  updateTask: (taskId: string, patch: Partial<Omit<WeddingTask, "id">>) => void;
  deleteTask: (taskId: string) => void;

  // Guests & Invitations
  addGuest: (input: {
    name: string;
    email: string | null;
    phone: string | null;
    maxGuests: number;
    invitedEventIds: string[];
    notes: string;
  }) => void;
  updateGuest: (
    guestId: string,
    patch: Partial<Pick<WeddingGuest, "name" | "email" | "phone" | "maxGuests" | "invitedEventIds" | "notes">>
  ) => ActionResult;
  deleteGuest: (guestId: string) => void;
  importGuestsFromCsv: (
    rows: ParsedGuestCsvRow[],
    defaultEventIds: string[]
  ) => { createdCount: number; skippedCount: number };
  sendSingleInvite: (guestId: string) => ActionResult;
  sendSingleReminder: (guestId: string) => ActionResult;
  sendBulkInvites: (guestIds?: string[]) => { queuedCount: number; skippedNoEmail: number };
  sendPendingReminders: (guestIds?: string[]) => { queuedCount: number; skippedNoEmail: number };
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
  }) => ActionResult;
  updateExpense: (
    expenseId: string,
    patch: Partial<Omit<WeddingExpense, "id" | "amountPaise">> & {
      amountRupees?: number;
    }
  ) => ActionResult;
  deleteExpense: (expenseId: string) => void;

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
  }) => ActionResult;
  addVendorFromDiscovery: (vendor: DiscoveredVendor) => ActionResult;
  updateVendor: (
    vendorId: string,
    patch: Partial<Omit<WeddingVendor, "id" | "agreedCostPaise">> & {
      agreedCostRupees?: number | null;
    }
  ) => ActionResult;
  deleteVendor: (vendorId: string) => void;

  // Photos
  uploadPhoto: (input: {
    title: string;
    albumEventId: string | null;
    uploadedByType: "MEMBER" | "GUEST";
    uploadedByLabel: string;
    file: File;
    dataUrl: string;
  }) => ActionResult;
  deletePhoto: (photoId: string) => void;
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

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<WeddingWorkspaceState>(() => createInitialWorkspaceState());
  const [activeMemberId, setActiveMemberIdState] = useState<string>("mem_sumit");
  const [storageKey, setStorageKey] = useState<string>(STORAGE_KEY);
  const [hydrated, setHydrated] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);
  const [authUser, setAuthUser] = useState<AuthUserInfo | null>(null);
  const [authenticatedGalleryUrl, setAuthenticatedGalleryUrl] = useState<string | null>(null);

  const loadDemoFromStorage = useCallback(() => {
    setStorageKey(STORAGE_KEY);
    setAuthenticatedGalleryUrl(null);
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
    setActiveMemberIdState(nextMemberId);
  }, []);

  const applyAuthenticatedContext = useCallback(
    (params: ServerWorkspaceAuth) => {
      const { user, membership, wedding } = params;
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
      try {
        const cachedRaw = window.localStorage.getItem(weddingStorageKey);
        if (cachedRaw) {
          const parsed = JSON.parse(cachedRaw) as WeddingWorkspaceState;
          if (parsed && parsed.wedding?.id === wedding.id && Array.isArray(parsed.events)) {
            const hasMember = parsed.members.some((m) => m.id === user.id);
            resolvedState = {
              ...parsed,
              wedding: {
                ...parsed.wedding,
                ...resolvedState.wedding,
                gallery: {
                  ...(parsed.wedding.gallery ?? resolvedState.wedding.gallery),
                  shareToken: "",
                },
              },
              members: hasMember
                ? parsed.members.map((m) =>
                    m.id === user.id
                      ? { ...m, name: user.name, email: user.email, role: membership.role }
                      : m
                  )
                : [...parsed.members, resolvedState.members[0]],
            };
          }
        }
      } catch {
        // Ignore malformed cached state
      }
      setState(resolvedState);
      setActiveMemberIdState(user.id);
    },
    []
  );

  const hydrateFromServerAuth = useCallback(
    (serverAuth: ServerWorkspaceAuth) => {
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
        return;
      }
      const payload = await res.json();
      if (!payload?.ok || !payload.data?.user) {
        setAuthUser(null);
        loadDemoFromStorage();
        return;
      }

      const { user, membership, wedding } = payload.data as {
        user: AuthUserInfo;
        membership: ServerWorkspaceAuth["membership"] | null;
        wedding: ServerWorkspaceAuth["wedding"] | null;
      };

      setAuthUser(user);

      if (wedding && membership) {
        let fetchedGalleryUrl: string | null = null;
        try {
          const galleryRes = await fetch("/api/photos/share-info", {
            cache: "no-store",
          });
          if (galleryRes.ok) {
            const galleryPayload = (await galleryRes.json().catch(() => null)) as {
              ok?: boolean;
              data?: { galleryUrl?: string };
            } | null;
            if (galleryPayload?.ok && galleryPayload.data?.galleryUrl) {
              fetchedGalleryUrl = galleryPayload.data.galleryUrl;
            }
          }
        } catch {
          // Non-fatal fallback
        }

        setAuthenticatedGalleryUrl(fetchedGalleryUrl);
        applyAuthenticatedContext({
          user,
          membership,
          wedding,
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
          }
        }
      }
    } catch {
      // Ignore storage read issues
    }
    if (!loadedCachedAuthWedding) {
      loadDemoFromStorage();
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
    (patch: {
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
    }) => {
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
    },
    []
  );

  const updateWebsiteSettings = useCallback(
    (patch: {
      slug?: string;
      theme?: WebsiteThemeId;
      isPublished?: boolean;
      welcomeMessage?: string;
      showGallery?: boolean;
    }): ActionResult => {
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
    []
  );

  const updateGallerySettings = useCallback(
    (patch: { isEnabled?: boolean; guestUploadEnabled?: boolean }) => {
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
    },
    []
  );

  const updateLivestream = useCallback((youtubeUrl: string | null): ActionResult => {
    if (!youtubeUrl || !youtubeUrl.trim()) {
      setState((prev) => ({
        ...prev,
        wedding: {
          ...prev.wedding,
          livestream: { youtubeUrl: null, videoId: null },
        },
      }));
      return { ok: true };
    }

    const videoId = parseYouTubeVideoId(youtubeUrl);
    if (!videoId) {
      return {
        ok: false,
        error: "Enter a valid YouTube Live URL (youtube.com/watch?v=..., youtu.be/..., or /live/...).",
      };
    }

    setState((prev) => ({
      ...prev,
      wedding: {
        ...prev.wedding,
        livestream: { youtubeUrl: youtubeUrl.trim(), videoId },
      },
    }));
    return { ok: true };
  }, []);

  const inviteMember = useCallback(
    (email: string, role: MemberRole): ActionResult => {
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
    [activeMember.role, state.members, state.memberInvites]
  );

  const revokeMemberInvite = useCallback(
    (inviteId: string): ActionResult => {
      if (activeMember.role !== "ADMIN") {
        return { ok: false, error: "Only Admins can revoke invitations." };
      }
      setState((prev) => ({
        ...prev,
        memberInvites: prev.memberInvites.map((inv) =>
          inv.id === inviteId ? { ...inv, status: "REVOKED" } : inv
        ),
      }));
      return { ok: true };
    },
    [activeMember.role]
  );

  const updateMemberRole = useCallback(
    (memberId: string, role: MemberRole): ActionResult => {
      if (activeMember.role !== "ADMIN") {
        return { ok: false, error: "Only Admins can change member roles." };
      }
      const target = state.members.find((m) => m.id === memberId);
      if (!target) return { ok: false, error: "Member not found." };

      if (target.role === "ADMIN" && role === "MANAGER") {
        const adminCount = state.members.filter((m) => m.role === "ADMIN").length;
        if (adminCount <= 1) {
          return { ok: false, error: "A wedding must have at least one Admin." };
        }
      }

      setState((prev) => ({
        ...prev,
        members: prev.members.map((m) => (m.id === memberId ? { ...m, role } : m)),
      }));
      return { ok: true };
    },
    [activeMember.role, state.members]
  );

  const removeMember = useCallback(
    (memberId: string): ActionResult => {
      if (activeMember.role !== "ADMIN") {
        return { ok: false, error: "Only Admins can remove Wedding Members." };
      }
      const target = state.members.find((m) => m.id === memberId);
      if (!target) return { ok: false, error: "Member not found." };

      if (target.role === "ADMIN") {
        const adminCount = state.members.filter((m) => m.role === "ADMIN").length;
        if (adminCount <= 1) {
          return { ok: false, error: "Cannot remove the final Admin from the wedding." };
        }
      }

      setState((prev) => ({
        ...prev,
        members: prev.members.filter((m) => m.id !== memberId),
        tasks: prev.tasks.map((t) =>
          t.assignedMemberId === memberId ? { ...t, assignedMemberId: null } : t
        ),
      }));

      if (activeMemberId === memberId) {
        const fallback = state.members.find((m) => m.id !== memberId);
        if (fallback) setActiveMemberIdState(fallback.id);
      }

      return { ok: true };
    },
    [activeMember.role, activeMemberId, state.members]
  );

  const addEvent = useCallback(
    (input: {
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
    }): ActionResult => {
      if (!input.name.trim()) {
        return { ok: false, error: "Event name is required." };
      }
      if (input.endsAt && new Date(input.endsAt) <= new Date(input.startsAt)) {
        return { ok: false, error: "End time must be after start time." };
      }

      const newEvent: WeddingEvent = {
        id: createId("evt"),
        ...input,
        name: input.name.trim(),
        coverDataUrl: input.coverDataUrl ?? null,
      };

      setState((prev) => ({
        ...prev,
        events: sortEventsChronologically([...prev.events, newEvent]),
      }));
      return { ok: true };
    },
    []
  );

  const seedOnboardingEvents = useCallback(
    (weddingId: string, eventsInput: Array<Omit<WeddingEvent, "id">>) => {
      if (!weddingId || eventsInput.length === 0) return;
      const builtEvents: WeddingEvent[] = sortEventsChronologically(
        eventsInput.map((input) => ({
          id: createId("evt"),
          ...input,
          name: input.name.trim(),
          coverDataUrl: input.coverDataUrl ?? null,
        }))
      );
      setState((prev) =>
        prev.wedding.id === weddingId ? { ...prev, events: builtEvents } : prev
      );
    },
    []
  );

  const updateEvent = useCallback(
    (eventId: string, patch: Partial<Omit<WeddingEvent, "id">>): ActionResult => {
      const current = state.events.find((e) => e.id === eventId);
      if (!current) return { ok: false, error: "Event not found." };

      const mergedStartsAt = patch.startsAt ?? current.startsAt;
      const mergedEndsAt = patch.endsAt !== undefined ? patch.endsAt : current.endsAt;
      if (mergedEndsAt && new Date(mergedEndsAt) <= new Date(mergedStartsAt)) {
        return { ok: false, error: "End time must be after start time." };
      }

      setState((prev) => ({
        ...prev,
        events: sortEventsChronologically(
          prev.events.map((ev) => (ev.id === eventId ? { ...ev, ...patch } : ev))
        ),
      }));
      return { ok: true };
    },
    [state.events]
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

  const deleteEvent = useCallback((eventId: string) => {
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
      expenses: prev.expenses.map((ex) => (ex.eventId === eventId ? { ...ex, eventId: null } : ex)),
      photos: prev.photos.map((p) =>
        p.albumEventId === eventId ? { ...p, albumEventId: null } : p
      ),
    }));
  }, []);

  const addTask = useCallback(
    (input: {
      title: string;
      description: string;
      assignedMemberId: string | null;
      eventId: string | null;
      dueDate: string | null;
      priority: TaskPriority;
      status: TaskStatus;
    }) => {
      const task: WeddingTask = {
        id: createId("tsk"),
        ...input,
        title: input.title.trim(),
        completedAt: input.status === "COMPLETED" ? new Date().toISOString() : null,
      };
      setState((prev) => ({ ...prev, tasks: [task, ...prev.tasks] }));
    },
    []
  );

  const updateTask = useCallback((taskId: string, patch: Partial<Omit<WeddingTask, "id">>) => {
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
  }, []);

  const deleteTask = useCallback((taskId: string) => {
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.filter((t) => t.id !== taskId),
    }));
  }, []);

  const addGuest = useCallback(
    (input: {
      name: string;
      email: string | null;
      phone: string | null;
      maxGuests: number;
      invitedEventIds: string[];
      notes: string;
    }) => {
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
    },
    []
  );

  const updateGuest = useCallback(
    (
      guestId: string,
      patch: Partial<
        Pick<WeddingGuest, "name" | "email" | "phone" | "maxGuests" | "invitedEventIds" | "notes">
      >
    ): ActionResult => {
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

      setState((prev) => ({
        ...prev,
        guests: prev.guests
          .map((g) => (g.id === guestId ? { ...g, ...patch } : g))
          .sort((a, b) => a.name.localeCompare(b.name)),
      }));
      return { ok: true };
    },
    [state.guests]
  );

  const deleteGuest = useCallback((guestId: string) => {
    setState((prev) => ({
      ...prev,
      guests: prev.guests.filter((g) => g.id !== guestId),
    }));
  }, []);

  const importGuestsFromCsv = useCallback(
    (rows: ParsedGuestCsvRow[], defaultEventIds: string[]) => {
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

      return { createdCount, skippedCount };
    },
    [state.guests]
  );

  const sendSingleInvite = useCallback(
    (guestId: string): ActionResult => {
      const target = state.guests.find((g) => g.id === guestId);
      if (!target) return { ok: false, error: "Guest not found." };
      if (!target.email) {
        return { ok: false, error: "This guest has no email address. Use Share on WhatsApp instead." };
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
    [state.guests]
  );

  const sendSingleReminder = useCallback(
    (guestId: string): ActionResult => {
      const target = state.guests.find((g) => g.id === guestId);
      if (!target) return { ok: false, error: "Guest not found." };
      if (!target.email) {
        return { ok: false, error: "This guest has no email address." };
      }
      if (target.rsvp.status !== "PENDING") {
        return { ok: false, error: "Reminders are only sent to Pending RSVP guests." };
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
    [state.guests]
  );

  const sendBulkInvites = useCallback(
    (guestIds?: string[]) => {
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

      return { queuedCount, skippedNoEmail };
    },
    [state.guests]
  );

  const sendPendingReminders = useCallback(
    (guestIds?: string[]) => {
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

      return { queuedCount, skippedNoEmail };
    },
    [state.guests]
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
    (input: {
      title: string;
      amountRupees: number;
      expenseDate: string;
      category: ExpenseCategory;
      eventId: string | null;
      vendorId: string | null;
      notes: string;
    }): ActionResult => {
      if (!input.title.trim()) {
        return { ok: false, error: "Please enter an expense description." };
      }
      if (!Number.isFinite(input.amountRupees) || input.amountRupees <= 0) {
        return {
          ok: false,
          error: `Please enter an amount greater than ${formatInrFromPaise(0)}.`,
        };
      }
      const expense: WeddingExpense = {
        id: createId("exp"),
        title: input.title.trim(),
        amountPaise: Math.max(1, rupeesToPaise(input.amountRupees)),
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
    []
  );

  const updateExpense = useCallback(
    (
      expenseId: string,
      patch: Partial<Omit<WeddingExpense, "id" | "amountPaise">> & {
        amountRupees?: number;
      }
    ): ActionResult => {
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
    []
  );

  const deleteExpense = useCallback((expenseId: string) => {
    setState((prev) => ({
      ...prev,
      expenses: prev.expenses.filter((ex) => ex.id !== expenseId),
    }));
  }, []);

  const addVendor = useCallback(
    (input: {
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
    }): ActionResult => {
      if (!input.name.trim()) {
        return { ok: false, error: "Please enter the vendor name." };
      }
      if (
        input.agreedCostRupees !== null &&
        (!Number.isFinite(input.agreedCostRupees) || input.agreedCostRupees < 0)
      ) {
        return { ok: false, error: "Agreed cost must be 0 or higher." };
      }
      const { agreedCostRupees, ...rest } = input;
      const vendor: WeddingVendor = {
        id: createId("vnd"),
        ...rest,
        name: input.name.trim(),
        agreedCostPaise:
          agreedCostRupees !== null ? rupeesToPaise(agreedCostRupees) : null,
        source: "MANUAL",
        externalPlaceId: null,
      };
      setState((prev) => ({
        ...prev,
        vendors: [...prev.vendors, vendor].sort((a, b) => a.name.localeCompare(b.name)),
      }));
      return { ok: true };
    },
    []
  );

  const addVendorFromDiscovery = useCallback(
    (discovered: DiscoveredVendor): ActionResult => {
      if (state.vendors.some((v) => v.externalPlaceId === discovered.externalPlaceId)) {
        return { ok: false, error: "This vendor is already saved in My Vendors." };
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
    [state.vendors]
  );

  const updateVendor = useCallback(
    (
      vendorId: string,
      patch: Partial<Omit<WeddingVendor, "id" | "agreedCostPaise">> & {
        agreedCostRupees?: number | null;
      }
    ): ActionResult => {
      if (patch.name !== undefined && !patch.name.trim()) {
        return { ok: false, error: "Please enter the vendor name." };
      }
      if (
        patch.agreedCostRupees !== undefined &&
        patch.agreedCostRupees !== null &&
        (!Number.isFinite(patch.agreedCostRupees) || patch.agreedCostRupees < 0)
      ) {
        return { ok: false, error: "Agreed cost must be 0 or higher." };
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
    []
  );

  const deleteVendor = useCallback((vendorId: string) => {
    setState((prev) => ({
      ...prev,
      vendors: prev.vendors.filter((v) => v.id !== vendorId),
      expenses: prev.expenses.map((ex) =>
        ex.vendorId === vendorId ? { ...ex, vendorId: null } : ex
      ),
    }));
  }, []);

  const uploadPhoto = useCallback(
    (input: {
      title: string;
      albumEventId: string | null;
      uploadedByType: "MEMBER" | "GUEST";
      uploadedByLabel: string;
      file: File;
      dataUrl: string;
    }): ActionResult => {
      if (input.uploadedByType === "GUEST") {
        if (!state.wedding.gallery.isEnabled || !state.wedding.gallery.guestUploadEnabled) {
          return { ok: false, error: "Guest uploads are currently disabled by the couple." };
        }
      }

      const validationError = validateImageFile(input.file);
      if (validationError) {
        return { ok: false, error: validationError };
      }

      const photo = createPhotoRecord({
        title: input.title,
        albumEventId: input.albumEventId,
        uploadedByType: input.uploadedByType,
        uploadedByLabel: input.uploadedByLabel,
        file: input.file,
        dataUrl: input.dataUrl,
        paletteIndex: state.photos.length,
      });

      setState((prev) => ({ ...prev, photos: [photo, ...prev.photos] }));
      return { ok: true };
    },
    [state.photos.length, state.wedding.gallery.guestUploadEnabled, state.wedding.gallery.isEnabled]
  );

  const deletePhoto = useCallback((photoId: string) => {
    setState((prev) => ({
      ...prev,
      photos: prev.photos.filter((p) => p.id !== photoId),
    }));
  }, []);

  const value = useMemo<WorkspaceContextValue>(
    () => ({
      state,
      hydrated,
      authLoading,
      isAuthenticated: Boolean(authUser),
      authUser,
      authenticatedGalleryUrl,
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
      seedOnboardingEvents,
      updateEvent,
      getEventDeleteImpact,
      deleteEvent,
      addTask,
      updateTask,
      deleteTask,
      addGuest,
      updateGuest,
      deleteGuest,
      importGuestsFromCsv,
      sendSingleInvite,
      sendSingleReminder,
      sendBulkInvites,
      sendPendingReminders,
      markInviteOpened,
      submitGuestRsvp,
      addExpense,
      updateExpense,
      deleteExpense,
      addVendor,
      addVendorFromDiscovery,
      updateVendor,
      deleteVendor,
      uploadPhoto,
      deletePhoto,
    }),
    [
      state,
      hydrated,
      authLoading,
      authUser,
      authenticatedGalleryUrl,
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
      seedOnboardingEvents,
      updateEvent,
      getEventDeleteImpact,
      deleteEvent,
      addTask,
      updateTask,
      deleteTask,
      addGuest,
      updateGuest,
      deleteGuest,
      importGuestsFromCsv,
      sendSingleInvite,
      sendSingleReminder,
      sendBulkInvites,
      sendPendingReminders,
      markInviteOpened,
      submitGuestRsvp,
      addExpense,
      updateExpense,
      deleteExpense,
      addVendor,
      addVendorFromDiscovery,
      updateVendor,
      deleteVendor,
      uploadPhoto,
      deletePhoto,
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
