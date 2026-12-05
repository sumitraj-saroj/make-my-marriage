"use client";

import React, { useMemo, useState } from "react";
import { IndianRupee, Pencil, Plus, Receipt, Trash2, X } from "lucide-react";
import { useWorkspace } from "@/lib/workspace/store";
import { formatInrFromPaise } from "@/lib/format/inr";
import { EXPENSE_CATEGORY_LABELS } from "@/lib/workspace/labels";
import type { ExpenseCategory, WeddingExpense } from "@/types/wedding";

interface ExpenseFormState {
  title: string;
  amountRupees: string;
  expenseDate: string;
  category: ExpenseCategory;
  eventId: string;
  vendorId: string;
  notes: string;
}

const EXPENSE_CATEGORIES = Object.keys(EXPENSE_CATEGORY_LABELS) as ExpenseCategory[];

export default function ExpensesPage() {
  const { state, addExpense, updateExpense, deleteExpense } = useWorkspace();

  const [categoryFilter, setCategoryFilter] = useState<ExpenseCategory | "ALL">("ALL");
  const [eventFilter, setEventFilter] = useState<string>("ALL");
  const [vendorFilter, setVendorFilter] = useState<string>("ALL");

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<ExpenseFormState>({
    title: "",
    amountRupees: "",
    expenseDate: new Date().toISOString().slice(0, 10),
    category: "CATERING",
    eventId: "",
    vendorId: "",
    notes: "",
  });
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const eventMap = useMemo(
    () => new Map(state.events.map((ev) => [ev.id, ev])),
    [state.events]
  );
  const vendorMap = useMemo(
    () => new Map(state.vendors.map((v) => [v.id, v])),
    [state.vendors]
  );

  const totalPaise = useMemo(
    () => state.expenses.reduce((sum, ex) => sum + ex.amountPaise, 0),
    [state.expenses]
  );

  const categoryTotals = useMemo(() => {
    const totals = new Map<ExpenseCategory, number>();
    for (const ex of state.expenses) {
      totals.set(ex.category, (totals.get(ex.category) ?? 0) + ex.amountPaise);
    }
    return [...totals.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([category, amountPaise]) => ({
        category,
        amountPaise,
        sharePct: totalPaise > 0 ? Math.round((amountPaise / totalPaise) * 100) : 0,
      }));
  }, [state.expenses, totalPaise]);

  const filteredExpenses = useMemo(() => {
    return [...state.expenses]
      .filter((ex) => {
        if (categoryFilter !== "ALL" && ex.category !== categoryFilter) return false;
        if (eventFilter === "NONE" && ex.eventId !== null) return false;
        if (eventFilter !== "ALL" && eventFilter !== "NONE" && ex.eventId !== eventFilter) {
          return false;
        }
        if (vendorFilter === "NONE" && ex.vendorId !== null) return false;
        if (vendorFilter !== "ALL" && vendorFilter !== "NONE" && ex.vendorId !== vendorFilter) {
          return false;
        }
        return true;
      })
      .sort((a, b) => b.expenseDate.localeCompare(a.expenseDate));
  }, [state.expenses, categoryFilter, eventFilter, vendorFilter]);

  const filteredTotalPaise = useMemo(
    () => filteredExpenses.reduce((sum, ex) => sum + ex.amountPaise, 0),
    [filteredExpenses]
  );

  const openCreateForm = () => {
    setEditingId(null);
    setForm({
      title: "",
      amountRupees: "",
      expenseDate: new Date().toISOString().slice(0, 10),
      category: "CATERING",
      eventId: "",
      vendorId: "",
      notes: "",
    });
    setFormError(null);
    setIsFormOpen(true);
  };

  const openEditForm = (ex: WeddingExpense) => {
    setEditingId(ex.id);
    setForm({
      title: ex.title,
      amountRupees: String(Math.round(ex.amountPaise / 100)),
      expenseDate: ex.expenseDate,
      category: ex.category,
      eventId: ex.eventId ?? "",
      vendorId: ex.vendorId ?? "",
      notes: ex.notes,
    });
    setFormError(null);
    setIsFormOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setFormError(null);

    const rupees = Number(form.amountRupees);
    const payload = {
      title: form.title.trim(),
      amountRupees: rupees,
      expenseDate: form.expenseDate || new Date().toISOString().slice(0, 10),
      category: form.category,
      eventId: form.eventId || null,
      vendorId: form.vendorId || null,
      notes: form.notes.trim(),
    };

    setSaving(true);
    const res = editingId
      ? await updateExpense(editingId, payload)
      : await addExpense(payload);
    setSaving(false);

    if (!res.ok) {
      setFormError(res.error ?? "Please check the expense details.");
      return;
    }

    setIsFormOpen(false);
    setEditingId(null);
  };

  const handleDeleteExpense = async (expenseId: string) => {
    if (deletingId === expenseId) return;
    setActionError(null);
    setDeletingId(expenseId);
    const res = await deleteExpense(expenseId);
    setDeletingId(null);
    if (!res.ok) {
      setActionError(res.error ?? "Unable to delete expense.");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div className="min-w-0 max-w-xl">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#7C2D36]">
            Shared Family Ledger
          </p>
          <h1 className="mt-1 font-serif text-3xl md:text-4xl font-medium text-[#18181B]">
            Wedding Expenses
          </h1>
          <p className="mt-1 text-sm text-[#57534E]">
            Log every spend and advance across ceremonies and vendors, formatted in Indian Rupees.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateForm}
          className="min-h-[44px] shrink-0 whitespace-nowrap inline-flex items-center justify-center gap-2 rounded-full bg-[#7C2D36] hover:bg-[#63222A] px-5 text-sm font-medium text-[#FAF8F5] shadow-sm cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Add Expense
        </button>
      </div>

      {/* Total & Category Breakdown (pure expense tracking, no budget/variance) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <section className="rounded-2xl border border-[#E7E2DA] bg-white p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#57534E]">
              <IndianRupee className="w-4 h-4 text-[#B8863B]" />
              Total Recorded Expenses
            </div>
            <p className="mt-3 font-serif text-4xl font-medium text-[#18181B] tabular-nums">
              {formatInrFromPaise(totalPaise)}
            </p>
            <p className="mt-2 text-xs text-[#57534E] tabular-nums">
              Across {state.expenses.length} recorded entries in INR
            </p>
          </div>
          {filteredExpenses.length !== state.expenses.length && (
            <div className="mt-4 pt-3 border-t border-[#F3EFE8] text-xs text-[#7C2D36] font-medium tabular-nums">
              Filtered view subtotal: {formatInrFromPaise(filteredTotalPaise)}
            </div>
          )}
        </section>

        <section className="lg:col-span-2 rounded-2xl border border-[#E7E2DA] bg-white p-6">
          <h2 className="font-serif text-xl font-medium text-[#18181B]">
            Spend by Category
          </h2>
          {categoryTotals.length === 0 ? (
            <p className="mt-3 text-sm text-[#57534E]">No expenses recorded yet.</p>
          ) : (
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3">
              {categoryTotals.map((item) => (
                <div key={item.category} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[#18181B]">
                      {EXPENSE_CATEGORY_LABELS[item.category]}
                    </span>
                    <span className="font-semibold text-[#18181B] tabular-nums">
                      {formatInrFromPaise(item.amountPaise)} ({item.sharePct}%)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-[#F3EFE8] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#7C2D36]"
                      style={{ width: `${Math.max(4, item.sharePct)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Filters */}
      <section className="rounded-2xl border border-[#E7E2DA] bg-white p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label htmlFor="exp-filter-cat" className="block text-[11px] font-semibold uppercase tracking-wider text-[#57534E] mb-1">
            Category
          </label>
          <select
            id="exp-filter-cat"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as ExpenseCategory | "ALL")}
            className="w-full h-[40px] rounded-xl border border-[#D8CEC2] bg-[#FAF8F5] px-3 text-xs text-[#18181B] leading-[38px] whitespace-nowrap overflow-hidden text-ellipsis"
          >
            <option value="ALL">All Categories</option>
            {EXPENSE_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {EXPENSE_CATEGORY_LABELS[cat]}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="exp-filter-event" className="block text-[11px] font-semibold uppercase tracking-wider text-[#57534E] mb-1">
            Linked Event
          </label>
          <select
            id="exp-filter-event"
            value={eventFilter}
            onChange={(e) => setEventFilter(e.target.value)}
            className="w-full h-[40px] rounded-xl border border-[#D8CEC2] bg-[#FAF8F5] px-3 text-xs text-[#18181B] leading-[38px] whitespace-nowrap overflow-hidden text-ellipsis"
          >
            <option value="ALL">All Events</option>
            <option value="NONE">General Wedding</option>
            {state.events.map((ev) => (
              <option key={ev.id} value={ev.id}>
                {ev.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="exp-filter-vendor" className="block text-[11px] font-semibold uppercase tracking-wider text-[#57534E] mb-1">
            Linked Vendor
          </label>
          <select
            id="exp-filter-vendor"
            value={vendorFilter}
            onChange={(e) => setVendorFilter(e.target.value)}
            className="w-full h-[40px] rounded-xl border border-[#D8CEC2] bg-[#FAF8F5] px-3 text-xs text-[#18181B] leading-[38px] whitespace-nowrap overflow-hidden text-ellipsis"
          >
            <option value="ALL">All Vendors</option>
            <option value="NONE">No Vendor Linked</option>
            {state.vendors.map((v) => (
              <option key={v.id} value={v.id}>
                {v.name}
              </option>
            ))}
          </select>
        </div>
      </section>

      {/* Expenses List */}
      {actionError && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-[#991B1B]"
        >
          {actionError}
        </div>
      )}

      <div className="space-y-2.5">
        {filteredExpenses.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#D8CEC2] bg-white p-10 text-center">
            <Receipt className="w-8 h-8 text-[#B8863B] mx-auto mb-3" strokeWidth={1.5} />
            <h2 className="font-serif text-2xl font-medium text-[#18181B]">
              No expenses match your filters
            </h2>
          </div>
        ) : (
          filteredExpenses.map((ex) => {
            const ev = ex.eventId ? eventMap.get(ex.eventId) : null;
            const vendor = ex.vendorId ? vendorMap.get(ex.vendorId) : null;

            return (
              <div
                key={ex.id}
                className="rounded-2xl border border-[#E7E2DA] bg-white p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-semibold text-[#18181B]">{ex.title}</h3>
                    <span className="rounded-full border border-[#E7E2DA] bg-[#FAF8F5] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#7C2D36]">
                      {EXPENSE_CATEGORY_LABELS[ex.category]}
                    </span>
                  </div>

                  <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#57534E]">
                    <span className="tabular-nums">{ex.expenseDate}</span>
                    <span>·</span>
                    <span>{ev ? ev.name : "General Wedding"}</span>
                    {vendor && (
                      <>
                        <span>·</span>
                        <span>Vendor: {vendor.name}</span>
                      </>
                    )}
                  </div>

                  {ex.notes && <p className="mt-1 text-xs text-[#57534E]">{ex.notes}</p>}
                </div>

                <div className="flex items-center gap-3 self-end sm:self-center shrink-0">
                  <span className="font-serif text-2xl font-medium text-[#18181B] tabular-nums">
                    {formatInrFromPaise(ex.amountPaise)}
                  </span>
                  <button
                    type="button"
                    onClick={() => openEditForm(ex)}
                    aria-label={`Edit ${ex.title}`}
                    className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] hover:bg-[#F3EFE8] text-[#57534E] cursor-pointer"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    disabled={deletingId === ex.id}
                    onClick={() => void handleDeleteExpense(ex.id)}
                    aria-label={`Delete ${ex.title}`}
                    className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] hover:bg-red-50 text-[#57534E] hover:text-[#991B1B] cursor-pointer disabled:opacity-60"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Add / Edit Expense Modal */}
      {isFormOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="expense-modal-title"
        >
          <div className="w-full max-w-lg rounded-2xl border border-[#E7E2DA] bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-[#E7E2DA] pb-3">
              <h2 id="expense-modal-title" className="font-serif text-2xl font-medium text-[#18181B]">
                {editingId ? "Edit Expense" : "Log Wedding Expense"}
              </h2>
              <button
                type="button"
                onClick={() => setIsFormOpen(false)}
                aria-label="Close expense dialog"
                className="p-2 rounded-lg text-[#57534E] hover:bg-[#F3EFE8] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              <div>
                <label htmlFor="exp-title" className="block text-xs font-semibold text-[#18181B] mb-1">
                  Description *
                </label>
                <input
                  id="exp-title"
                  type="text"
                  value={form.title}
                  onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                  placeholder="e.g. Royal Regency Lawn Booking Deposit"
                  className="w-full min-h-[44px] rounded-xl border border-[#D8CEC2] bg-[#FAF8F5] px-3.5 text-sm text-[#18181B]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="exp-amount" className="block text-xs font-semibold text-[#18181B] mb-1">
                    Amount (INR) *
                  </label>
                  <input
                    id="exp-amount"
                    type="number"
                    min={1}
                    step="1"
                    value={form.amountRupees}
                    onChange={(e) => setForm((f) => ({ ...f, amountRupees: e.target.value }))}
                    placeholder="e.g. 150000"
                    className="w-full min-h-[44px] rounded-xl border border-[#D8CEC2] bg-[#FAF8F5] px-3.5 text-sm text-[#18181B] tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="exp-date" className="block text-xs font-semibold text-[#18181B] mb-1">
                    Expense Date
                  </label>
                  <input
                    id="exp-date"
                    type="date"
                    value={form.expenseDate}
                    onChange={(e) => setForm((f) => ({ ...f, expenseDate: e.target.value }))}
                    className="w-full min-h-[44px] rounded-xl border border-[#D8CEC2] bg-[#FAF8F5] px-3.5 text-sm text-[#18181B]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="exp-cat" className="block text-xs font-semibold text-[#18181B] mb-1">
                    Category
                  </label>
                  <select
                    id="exp-cat"
                    value={form.category}
                    onChange={(e) => setForm((f) => ({ ...f, category: e.target.value as ExpenseCategory }))}
                    className="w-full h-[44px] rounded-xl border border-[#D8CEC2] bg-[#FAF8F5] px-3 text-xs text-[#18181B] leading-[42px] whitespace-nowrap overflow-hidden text-ellipsis"
                  >
                    {EXPENSE_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {EXPENSE_CATEGORY_LABELS[c]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="exp-event" className="block text-xs font-semibold text-[#18181B] mb-1">
                    Event
                  </label>
                  <select
                    id="exp-event"
                    value={form.eventId}
                    onChange={(e) => setForm((f) => ({ ...f, eventId: e.target.value }))}
                    className="w-full h-[44px] rounded-xl border border-[#D8CEC2] bg-[#FAF8F5] px-3 text-xs text-[#18181B] leading-[42px] whitespace-nowrap overflow-hidden text-ellipsis"
                  >
                    <option value="">General Wedding</option>
                    {state.events.map((ev) => (
                      <option key={ev.id} value={ev.id}>
                        {ev.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="exp-vendor" className="block text-xs font-semibold text-[#18181B] mb-1">
                    Vendor
                  </label>
                  <select
                    id="exp-vendor"
                    value={form.vendorId}
                    onChange={(e) => setForm((f) => ({ ...f, vendorId: e.target.value }))}
                    className="w-full h-[44px] rounded-xl border border-[#D8CEC2] bg-[#FAF8F5] px-3 text-xs text-[#18181B] leading-[42px] whitespace-nowrap overflow-hidden text-ellipsis"
                  >
                    <option value="">None</option>
                    {state.vendors.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="exp-notes" className="block text-xs font-semibold text-[#18181B] mb-1">
                  Notes
                </label>
                <input
                  id="exp-notes"
                  type="text"
                  value={form.notes}
                  onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                  placeholder="Receipt reference or payment note"
                  className="w-full min-h-[44px] rounded-xl border border-[#D8CEC2] bg-[#FAF8F5] px-3.5 text-sm text-[#18181B]"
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
                  {saving ? "Saving..." : editingId ? "Save Changes" : "Save Expense"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
