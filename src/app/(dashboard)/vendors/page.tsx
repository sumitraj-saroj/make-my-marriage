"use client";

import React, { useMemo, useState } from "react";
import {
  Check,
  Compass,
  ExternalLink,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Plus,
  Search,
  Star,
  Store,
  Trash2,
  X,
} from "lucide-react";
import { useWorkspace } from "@/lib/workspace/store";
import { DISCOVER_VENDORS_CATALOG } from "@/lib/workspace/seed";
import { formatInrFromPaise } from "@/lib/format/inr";
import { isSafeHttpUrl } from "@/lib/workspace/helpers";
import { VENDOR_CATEGORY_LABELS } from "@/lib/workspace/labels";
import type { VendorCategory, WeddingVendor } from "@/types/wedding";

const VENDOR_CATEGORIES = Object.keys(VENDOR_CATEGORY_LABELS) as VendorCategory[];

interface VendorFormState {
  name: string;
  category: VendorCategory;
  contactPerson: string;
  phone: string;
  email: string;
  address: string;
  website: string;
  agreedCostRupees: string;
  eventIds: string[];
  notes: string;
}

export default function VendorsPage() {
  const { state, addVendor, addVendorFromDiscovery, updateVendor, deleteVendor } =
    useWorkspace();

  const [activeTab, setActiveTab] = useState<"MY_VENDORS" | "DISCOVER">("MY_VENDORS");
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<VendorCategory | "ALL">("ALL");
  const [notice, setNotice] = useState<string | null>(null);

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingVendor, setEditingVendor] = useState<WeddingVendor | null>(null);
  const [form, setForm] = useState<VendorFormState>({
    name: "",
    category: "CATERER",
    contactPerson: "",
    phone: "",
    email: "",
    address: "",
    website: "",
    agreedCostRupees: "",
    eventIds: [],
    notes: "",
  });
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [addingPlaceId, setAddingPlaceId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<WeddingVendor | null>(null);

  const eventMap = useMemo(
    () => new Map(state.events.map((ev) => [ev.id, ev])),
    [state.events]
  );

  const addedPlaceIds = useMemo(
    () =>
      new Set(
        state.vendors
          .map((v) => v.externalPlaceId)
          .filter((id): id is string => Boolean(id))
      ),
    [state.vendors]
  );

  const addedVendorFingerprints = useMemo(
    () =>
      new Set(
        state.vendors.map(
          (v) =>
            `${v.name.trim().toLowerCase()}|${(v.address ?? "").trim().toLowerCase()}`
        )
      ),
    [state.vendors]
  );

  const totalAgreedPaise = useMemo(
    () => state.vendors.reduce((sum, v) => sum + (v.agreedCostPaise ?? 0), 0),
    [state.vendors]
  );

  const filteredMyVendors = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return state.vendors.filter((v) => {
      if (categoryFilter !== "ALL" && v.category !== categoryFilter) return false;
      if (q) {
        const hay = `${v.name} ${v.contactPerson ?? ""} ${v.address ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [state.vendors, categoryFilter, searchQuery]);

  const filteredDiscover = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return DISCOVER_VENDORS_CATALOG.filter((dv) => {
      if (categoryFilter !== "ALL" && dv.category !== categoryFilter) return false;
      if (q) {
        const hay = `${dv.name} ${dv.address} ${VENDOR_CATEGORY_LABELS[dv.category]}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [categoryFilter, searchQuery]);

  const openCreateForm = () => {
    setEditingVendor(null);
    setForm({
      name: "",
      category: "CATERER",
      contactPerson: "",
      phone: "",
      email: "",
      address: "",
      website: "",
      agreedCostRupees: "",
      eventIds: [],
      notes: "",
    });
    setFormError(null);
    setIsFormOpen(true);
  };

  const openEditForm = (v: WeddingVendor) => {
    setEditingVendor(v);
    setForm({
      name: v.name,
      category: v.category,
      contactPerson: v.contactPerson ?? "",
      phone: v.phone ?? "",
      email: v.email ?? "",
      address: v.address ?? "",
      website: v.website ?? "",
      agreedCostRupees:
        v.agreedCostPaise !== null ? String(Math.round(v.agreedCostPaise / 100)) : "",
      eventIds: [...v.eventIds],
      notes: v.notes,
    });
    setFormError(null);
    setIsFormOpen(true);
  };

  const handleSaveVendor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setFormError(null);

    const agreedCostRupees = form.agreedCostRupees.trim()
      ? Number(form.agreedCostRupees)
      : null;

    const payload = {
      name: form.name.trim(),
      category: form.category,
      contactPerson: form.contactPerson.trim() || null,
      phone: form.phone.trim() || null,
      email: form.email.trim() || null,
      address: form.address.trim() || null,
      website: form.website.trim() || null,
      agreedCostRupees,
      eventIds: form.eventIds,
      notes: form.notes.trim(),
    };

    setSaving(true);
    const res = editingVendor
      ? await updateVendor(editingVendor.id, payload)
      : await addVendor(payload);
    setSaving(false);

    if (!res.ok) {
      setFormError(res.error ?? "Please check the vendor details.");
      return;
    }
    setNotice(
      editingVendor
        ? `Updated vendor ${payload.name}.`
        : `Added ${payload.name} to My Vendors.`
    );

    setIsFormOpen(false);
    setEditingVendor(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div className="min-w-0 max-w-xl">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#7C2D36]">
            Trusted Directory
          </p>
          <h1 className="mt-1 font-serif text-3xl md:text-4xl font-medium text-[#18181B]">
            Wedding Vendors
          </h1>
          <p className="mt-1 text-sm text-[#57534E]">
            Keep all contacts, agreed costs, and ceremony assignments in one shared directory, or discover trusted local businesses near {state.wedding.location.city}.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateForm}
          className="min-h-[44px] shrink-0 whitespace-nowrap inline-flex items-center justify-center gap-2 rounded-full bg-[#7C2D36] hover:bg-[#63222A] px-5 text-sm font-medium text-[#FAF8F5] shadow-sm cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Add Vendor
        </button>
      </div>

      {notice && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-xl border border-[#B8863B]/45 bg-[#FAF8F5] px-4 py-3 text-sm text-[#18181B] flex items-center justify-between"
        >
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-xs font-medium text-[#57534E] hover:text-[#18181B] cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Tabs + Search */}
      <section className="rounded-2xl border border-[#E7E2DA] bg-white p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F3EFE8] pb-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab("MY_VENDORS")}
              className={`min-h-[40px] inline-flex items-center gap-2 rounded-full px-4 text-xs font-medium tabular-nums transition-colors cursor-pointer ${
                activeTab === "MY_VENDORS"
                  ? "bg-[#7C2D36] text-[#FAF8F5]"
                  : "bg-[#FAF8F5] text-[#57534E] hover:bg-[#F3EFE8]"
              }`}
            >
              <Store className="w-3.5 h-3.5" />
              My Vendors ({state.vendors.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("DISCOVER")}
              className={`min-h-[40px] inline-flex items-center gap-2 rounded-full px-4 text-xs font-medium tabular-nums transition-colors cursor-pointer ${
                activeTab === "DISCOVER"
                  ? "bg-[#7C2D36] text-[#FAF8F5]"
                  : "bg-[#FAF8F5] text-[#57534E] hover:bg-[#F3EFE8]"
              }`}
            >
              <Compass className="w-3.5 h-3.5" />
              Discover Nearby ({DISCOVER_VENDORS_CATALOG.length})
            </button>
          </div>

          <div className="text-xs text-[#57534E] tabular-nums">
            Total agreed quotes:{" "}
            <strong className="font-semibold text-[#18181B]">
              {formatInrFromPaise(totalAgreedPaise)}
            </strong>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="relative">
            <label htmlFor="vendor-search" className="sr-only">
              Search vendors
            </label>
            <Search className="w-4 h-4 text-[#78716C] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="vendor-search"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                activeTab === "MY_VENDORS"
                  ? "Search saved vendors or contact person..."
                  : `Search decorators, caterers, photographers in ${state.wedding.location.city}...`
              }
              className="w-full min-h-[42px] rounded-xl border border-[#D8CEC2] bg-[#FAF8F5] pl-10 pr-3 text-sm text-[#18181B] placeholder:text-[#78716C]"
            />
          </div>

          <div className="flex">
            <label htmlFor="vendor-cat-filter" className="sr-only">
              Filter by vendor category
            </label>
            <select
              id="vendor-cat-filter"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as VendorCategory | "ALL")}
              className="w-full h-[42px] rounded-xl border border-[#D8CEC2] bg-[#FAF8F5] px-3 text-sm text-[#18181B] leading-[40px] whitespace-nowrap overflow-hidden text-ellipsis"
            >
              <option value="ALL">All Categories</option>
              {VENDOR_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {VENDOR_CATEGORY_LABELS[cat]}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {/* My Vendors Tab */}
      {activeTab === "MY_VENDORS" ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredMyVendors.length === 0 ? (
            <div className="lg:col-span-2 rounded-2xl border border-dashed border-[#D8CEC2] bg-white p-10 text-center">
              <Store className="w-8 h-8 text-[#B8863B] mx-auto mb-3" strokeWidth={1.5} />
              <h2 className="font-serif text-2xl font-medium text-[#18181B]">
                No saved vendors match this view
              </h2>
              <p className="mt-1 text-sm text-[#57534E]">
                Add a vendor manually or switch to Discover Nearby to import local professionals.
              </p>
            </div>
          ) : (
            filteredMyVendors.map((v) => {
              const linkedExpenseCount = state.expenses.filter(
                (ex) => ex.vendorId === v.id
              ).length;

              return (
                <article
                  key={v.id}
                  className="rounded-2xl border border-[#E7E2DA] bg-white p-5 flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-full border border-[#B8863B]/45 bg-[#FAF8F5] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#7C2D36]">
                            {VENDOR_CATEGORY_LABELS[v.category]}
                          </span>
                          {v.source === "GOOGLE_PLACES" && (
                            <span className="rounded-full bg-[#F3EFE8] px-2 py-0.5 text-[10px] font-medium text-[#57534E]">
                              Discovered
                            </span>
                          )}
                        </div>
                        <h2 className="mt-2 font-serif text-2xl font-medium text-[#18181B]">
                          {v.name}
                        </h2>
                        {v.contactPerson && (
                          <p className="text-xs font-medium text-[#57534E]">
                            Point of contact: {v.contactPerson}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEditForm(v)}
                          aria-label={`Edit ${v.name}`}
                          className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] hover:bg-[#F3EFE8] text-[#57534E] cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(v)}
                          aria-label={`Delete ${v.name}`}
                          className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] hover:bg-red-50 text-[#57534E] hover:text-[#991B1B] cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div className="mt-3 space-y-1.5 text-xs text-[#57534E]">
                      {v.phone && (
                        <p className="flex items-center gap-2 tabular-nums">
                          <Phone className="w-3.5 h-3.5 text-[#B8863B]" />
                          {v.phone}
                        </p>
                      )}
                      {v.email && (
                        <p className="flex items-center gap-2">
                          <Mail className="w-3.5 h-3.5 text-[#B8863B]" />
                          {v.email}
                        </p>
                      )}
                      {v.address && (
                        <p className="flex items-center gap-2">
                          <MapPin className="w-3.5 h-3.5 text-[#B8863B]" />
                          {v.address}
                        </p>
                      )}
                      {isSafeHttpUrl(v.website) && (
                        <p className="flex items-center gap-2">
                          <ExternalLink className="w-3.5 h-3.5 text-[#B8863B]" />
                          <a
                            href={v.website}
                            target="_blank"
                            rel="noreferrer"
                            className="font-medium text-[#7C2D36] hover:underline truncate"
                          >
                            {v.website}
                          </a>
                        </p>
                      )}
                    </div>

                    {v.eventIds.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {v.eventIds.map((id) => {
                          const ev = eventMap.get(id);
                          return ev ? (
                            <span
                              key={id}
                              className="rounded-full bg-[#F3EFE8] px-2.5 py-0.5 text-[11px] font-medium text-[#57534E]"
                            >
                              {ev.name}
                            </span>
                          ) : null;
                        })}
                      </div>
                    )}

                    {v.notes && (
                      <p className="mt-3 text-xs text-[#57534E] border-t border-[#F3EFE8] pt-2.5">
                        {v.notes}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center justify-between border-t border-[#E7E2DA] pt-3 text-xs">
                    <span className="text-[#57534E] tabular-nums">
                      {linkedExpenseCount} linked expense(s)
                    </span>
                    <span className="font-semibold text-[#18181B] tabular-nums">
                      {v.agreedCostPaise !== null
                        ? `Agreed: ${formatInrFromPaise(v.agreedCostPaise)}`
                        : "Cost TBD"}
                    </span>
                  </div>
                </article>
              );
            })
          )}
        </div>
      ) : (
        /* Discover Nearby Tab */
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredDiscover.map((dv) => {
            const fingerprint = `${dv.name.trim().toLowerCase()}|${dv.address.trim().toLowerCase()}`;
            const alreadyAdded =
              addedPlaceIds.has(dv.externalPlaceId) ||
              addedVendorFingerprints.has(fingerprint);
            return (
              <article
                key={dv.externalPlaceId}
                className="rounded-2xl border border-[#E7E2DA] bg-white p-5 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="rounded-full border border-[#B8863B]/45 bg-[#FAF8F5] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#7C2D36]">
                        {VENDOR_CATEGORY_LABELS[dv.category]}
                      </span>
                      <h2 className="mt-2 font-serif text-2xl font-medium text-[#18181B]">
                        {dv.name}
                      </h2>
                    </div>

                    <div className="inline-flex items-center gap-1 rounded-full bg-[#FAF8F5] border border-[#E7E2DA] px-2.5 py-1 text-xs font-semibold text-[#18181B] tabular-nums shrink-0">
                      <Star className="w-3.5 h-3.5 fill-[#B8863B] text-[#B8863B]" />
                      {dv.rating.toFixed(1)}
                      <span className="text-[#57534E] font-normal">({dv.ratingCount})</span>
                    </div>
                  </div>

                  <div className="mt-3 space-y-1.5 text-xs text-[#57534E]">
                    <p className="flex items-center gap-2">
                      <MapPin className="w-3.5 h-3.5 text-[#B8863B]" />
                      <span>
                        {dv.address} · <strong className="tabular-nums">{dv.distanceKm} km</strong> away
                      </span>
                    </p>
                    {dv.phone && (
                      <p className="flex items-center gap-2 tabular-nums">
                        <Phone className="w-3.5 h-3.5 text-[#B8863B]" />
                        {dv.phone}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-[#E7E2DA] pt-3 gap-3">
                  {dv.website ? (
                    <a
                      href={dv.website}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#7C2D36] hover:underline"
                    >
                      Website
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  ) : (
                    <span className="text-xs text-[#78716C]">Verified local directory</span>
                  )}

                  <button
                    type="button"
                    disabled={alreadyAdded || addingPlaceId === dv.externalPlaceId}
                    onClick={async () => {
                      setAddingPlaceId(dv.externalPlaceId);
                      const res = await addVendorFromDiscovery(dv);
                      setAddingPlaceId(null);
                      setNotice(
                        res.ok
                          ? `Added ${dv.name} to My Vendors.`
                          : res.error ?? "Unable to add vendor."
                      );
                    }}
                    className={`min-h-[40px] inline-flex items-center gap-1.5 rounded-full px-4 text-xs font-medium transition-colors ${
                      alreadyAdded
                        ? "border border-emerald-200 bg-emerald-50 text-[#166534] cursor-default"
                        : "bg-[#7C2D36] hover:bg-[#63222A] disabled:opacity-60 text-[#FAF8F5] cursor-pointer"
                    }`}
                  >
                    {alreadyAdded ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        Added to My Vendors
                      </>
                    ) : addingPlaceId === dv.externalPlaceId ? (
                      "Adding..."
                    ) : (
                      <>
                        <Plus className="w-3.5 h-3.5" />
                        Add to My Vendors
                      </>
                    )}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Add / Edit Vendor Modal */}
      {isFormOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="vendor-modal-title"
        >
          <div className="w-full max-w-xl rounded-2xl border border-[#E7E2DA] bg-white p-6 shadow-xl my-auto">
            <div className="flex items-center justify-between border-b border-[#E7E2DA] pb-3">
              <h2 id="vendor-modal-title" className="font-serif text-2xl font-medium text-[#18181B]">
                {editingVendor ? `Edit ${editingVendor.name}` : "Add Wedding Vendor"}
              </h2>
              <button
                type="button"
                onClick={() => setIsFormOpen(false)}
                aria-label="Close vendor dialog"
                className="p-2 rounded-lg text-[#57534E] hover:bg-[#F3EFE8] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveVendor} className="mt-4 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="v-name" className="block text-xs font-semibold text-[#18181B] mb-1">
                    Business / Vendor Name *
                  </label>
                  <input
                    id="v-name"
                    type="text"
                    value={form.name}
                    onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                    className="w-full min-h-[44px] rounded-xl border border-[#D8CEC2] bg-[#FAF8F5] px-3.5 text-sm text-[#18181B]"
                  />
                </div>
                <div>
                  <label htmlFor="v-cat" className="block text-xs font-semibold text-[#18181B] mb-1">
                    Category
                  </label>
                  <select
                    id="v-cat"
                    value={form.category}
                    onChange={(e) => setForm((f) => ({ ...f, category: e.target.value as VendorCategory }))}
                    className="w-full h-[44px] rounded-xl border border-[#D8CEC2] bg-[#FAF8F5] px-3 text-sm text-[#18181B] leading-[42px] whitespace-nowrap overflow-hidden text-ellipsis"
                  >
                    {VENDOR_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {VENDOR_CATEGORY_LABELS[c]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="v-contact" className="block text-xs font-semibold text-[#18181B] mb-1">
                    Contact Person
                  </label>
                  <input
                    id="v-contact"
                    type="text"
                    value={form.contactPerson}
                    onChange={(e) => setForm((f) => ({ ...f, contactPerson: e.target.value }))}
                    className="w-full min-h-[44px] rounded-xl border border-[#D8CEC2] bg-[#FAF8F5] px-3 text-sm text-[#18181B]"
                  />
                </div>
                <div>
                  <label htmlFor="v-phone" className="block text-xs font-semibold text-[#18181B] mb-1">
                    Phone
                  </label>
                  <input
                    id="v-phone"
                    type="tel"
                    value={form.phone}
                    onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                    className="w-full min-h-[44px] rounded-xl border border-[#D8CEC2] bg-[#FAF8F5] px-3 text-sm text-[#18181B]"
                  />
                </div>
                <div>
                  <label htmlFor="v-cost" className="block text-xs font-semibold text-[#18181B] mb-1">
                    Agreed Cost (INR)
                  </label>
                  <input
                    id="v-cost"
                    type="number"
                    min={0}
                    value={form.agreedCostRupees}
                    onChange={(e) => setForm((f) => ({ ...f, agreedCostRupees: e.target.value }))}
                    placeholder="Optional"
                    className="w-full min-h-[44px] rounded-xl border border-[#D8CEC2] bg-[#FAF8F5] px-3 text-sm text-[#18181B] tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="v-email" className="block text-xs font-semibold text-[#18181B] mb-1">
                    Email
                  </label>
                  <input
                    id="v-email"
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                    className="w-full min-h-[44px] rounded-xl border border-[#D8CEC2] bg-[#FAF8F5] px-3.5 text-sm text-[#18181B]"
                  />
                </div>
                <div>
                  <label htmlFor="v-address" className="block text-xs font-semibold text-[#18181B] mb-1">
                    Address
                  </label>
                  <input
                    id="v-address"
                    type="text"
                    value={form.address}
                    onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
                    className="w-full min-h-[44px] rounded-xl border border-[#D8CEC2] bg-[#FAF8F5] px-3.5 text-sm text-[#18181B]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="v-website" className="block text-xs font-semibold text-[#18181B] mb-1">
                  Website (optional)
                </label>
                <input
                  id="v-website"
                  type="url"
                  value={form.website}
                  onChange={(e) => setForm((f) => ({ ...f, website: e.target.value }))}
                  placeholder="https://..."
                  className="w-full min-h-[44px] rounded-xl border border-[#D8CEC2] bg-[#FAF8F5] px-3.5 text-sm text-[#18181B]"
                />
              </div>

              <div>
                <span className="block text-xs font-semibold text-[#18181B] mb-1.5">
                  Linked Ceremonies
                </span>
                <div className="flex flex-wrap gap-2">
                  {state.events.map((ev) => {
                    const checked = form.eventIds.includes(ev.id);
                    return (
                      <label
                        key={ev.id}
                        className="inline-flex items-center gap-1.5 rounded-full border border-[#E7E2DA] bg-[#FAF8F5] px-3 py-1 text-xs cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setForm((f) => ({
                              ...f,
                              eventIds: f.eventIds.includes(ev.id)
                                ? f.eventIds.filter((id) => id !== ev.id)
                                : [...f.eventIds, ev.id],
                            }))
                          }
                          className="accent-[#7C2D36]"
                        />
                        <span>{ev.name}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div>
                <label htmlFor="v-notes" className="block text-xs font-semibold text-[#18181B] mb-1">
                  Notes
                </label>
                <textarea
                  id="v-notes"
                  rows={2}
                  value={form.notes}
                  onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                  className="w-full rounded-xl border border-[#D8CEC2] bg-[#FAF8F5] p-3 text-sm text-[#18181B]"
                />
              </div>

              {formError && (
                <p role="alert" className="text-[13px] font-medium text-[#991B1B]">
                  {formError}
                </p>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[#E7E2DA]">
                <button
                  type="button"
                  onClick={() => setIsFormOpen(false)}
                  className="min-h-[44px] rounded-full border border-[#D8CEC2] bg-white px-5 text-sm font-medium text-[#18181B] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="min-h-[44px] rounded-full bg-[#7C2D36] hover:bg-[#63222A] disabled:opacity-60 px-6 text-sm font-medium text-[#FAF8F5] cursor-pointer"
                >
                  {saving ? "Saving..." : editingVendor ? "Save Changes" : "Save Vendor"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Vendor Confirmation */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-vendor-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#E7E2DA] bg-white p-6 shadow-xl">
            <h2 id="delete-vendor-title" className="font-serif text-2xl font-medium text-[#18181B]">
              Remove {deleteTarget.name}?
            </h2>
            <p className="mt-2 text-sm text-[#57534E]">
              This removes the vendor from your directory. Any recorded expenses linked to this vendor will remain intact in your Expenses ledger.
            </p>
            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="min-h-[44px] rounded-full border border-[#D8CEC2] bg-white px-5 text-sm font-medium text-[#18181B] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={async () => {
                  setDeleting(true);
                  const res = await deleteVendor(deleteTarget.id);
                  setDeleting(false);
                  if (!res.ok) {
                    setNotice(res.error ?? "Unable to remove vendor.");
                  } else {
                    setNotice(`Removed ${deleteTarget.name}.`);
                  }
                  setDeleteTarget(null);
                }}
                className="min-h-[44px] rounded-full bg-[#991B1B] hover:bg-[#7F1D1D] disabled:opacity-60 px-5 text-sm font-medium text-white cursor-pointer"
              >
                {deleting ? "Removing..." : "Remove Vendor"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
