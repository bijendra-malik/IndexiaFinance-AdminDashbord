import { useState, type FormEvent } from "react";
import {
  CalendarDays,
  ChevronDown,
  Download,
  Filter,
  Loader2,
  Search,
  X,
} from "lucide-react";
import type { EligibilityProductRow, EligibleFilter } from "../../../api/eligibilityChecks";
import { count } from "../eligibilityUtils";
import { CARD, Popover } from "./EligibilityUi";

/*
==========================================
Filter toolbar

One row: the four view tabs, product select, date range, search, then Export CSV
and Filter Options. Both dropdowns keep their own open state, so the page only
holds the filter values themselves.
==========================================
*/

/* One toolbar button style — Export CSV, Filter Options and Clear filters. */
const TOOLBAR_BUTTON =
  "inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-[11.5px] font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50";

const inputClass =
  "h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-700 outline-none focus:border-emerald-400";

/* "01 Dec 2026 - 08 Dec 2026" on the date-range button. */
const shortDate = (value: string) =>
  new Date(`${value}T00:00:00`).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

const rangeLabelOf = (from: string, to: string) =>
  from && to
    ? `${shortDate(from)} - ${shortDate(to)}`
    : from
      ? `From ${shortDate(from)}`
      : to
        ? `Until ${shortDate(to)}`
        : "";

type View = "checks" | "clients";

type Tab = {
  key: string;
  label: string;
  total: number | null;
  view: View;
  filter: EligibleFilter;
};

export const EligibilityToolbar = ({
  view,
  eligible,
  product,
  from,
  to,
  products,
  counts,
  searchInput,
  hasFilters,
  exporting,
  onTab,
  onProduct,
  onFrom,
  onTo,
  onClearDates,
  onSearchInput,
  onSearch,
  onEligible,
  onClearFilters,
  onExport,
}: {
  view: View;
  eligible: EligibleFilter;
  product: string;
  from: string;
  to: string;
  products: EligibilityProductRow[];
  counts: { total: number; eligible: number; notEligible: number; clients: number | null };
  searchInput: string;
  hasFilters: boolean;
  exporting: boolean;
  onTab: (view: View, filter: EligibleFilter) => void;
  onProduct: (product: string) => void;
  onFrom: (value: string) => void;
  onTo: (value: string) => void;
  onClearDates: () => void;
  onSearchInput: (value: string) => void;
  onSearch: (event: FormEvent) => void;
  onEligible: (filter: EligibleFilter) => void;
  onClearFilters: () => void;
  onExport: () => void;
}) => {
  const [dateOpen, setDateOpen] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);

  const rangeLabel = rangeLabelOf(from, to);

  const tabs: Tab[] = [
    { key: "all", label: "All Checks", total: counts.total, view: "checks", filter: "all" },
    { key: "yes", label: "Eligible", total: counts.eligible, view: "checks", filter: "yes" },
    { key: "no", label: "Not Eligible", total: counts.notEligible, view: "checks", filter: "no" },
    { key: "clients", label: "Clients", total: counts.clients, view: "clients", filter: "all" },
  ];

  const quickFilters: { value: EligibleFilter; label: string; count: number }[] = [
    { value: "all", label: "All", count: counts.total },
    { value: "yes", label: "Eligible", count: counts.eligible },
    { value: "no", label: "Not eligible", count: counts.notEligible },
  ];

  return (
    <div className={`mb-4 flex flex-wrap items-center gap-2 px-3 py-2.5 ${CARD}`}>
      <div className="flex shrink-0 flex-wrap items-center gap-1">
        {tabs.map((tab) => {
          const active = view === tab.view && eligible === tab.filter;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => onTab(tab.view, tab.filter)}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-[12px] font-semibold transition ${
                active
                  ? "bg-slate-100 text-slate-900"
                  : "text-slate-500 hover:bg-slate-50 hover:text-slate-700"
              }`}
            >
              {tab.label}
              {tab.total !== null && (
                <span className="font-normal text-slate-400 tabular-nums">
                  ({count(tab.total)})
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="relative ml-auto shrink-0">
        <select
          value={product}
          onChange={(event) => onProduct(event.target.value)}
          aria-label="Filter by product"
          className="h-9 appearance-none rounded-lg border border-slate-200 bg-white pr-8 pl-3 text-xs font-medium text-slate-600 outline-none focus:border-emerald-400"
        >
          <option value="all">Product (All {products.length})</option>
          {products.map((row) => (
            <option key={row.product} value={row.product}>
              {row.label}
            </option>
          ))}
        </select>
        <ChevronDown
          size={13}
          className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-slate-400"
        />
      </div>

      <div className="relative shrink-0">
        <button
          type="button"
          onClick={() => {
            setDateOpen((open) => !open);
            setFilterOpen(false);
          }}
          aria-expanded={dateOpen}
          className={`inline-flex h-9 items-center gap-2 rounded-lg border bg-white px-3 text-[11.5px] font-medium transition ${
            from || to
              ? "border-emerald-300 text-emerald-700"
              : "border-slate-200 text-slate-600 hover:bg-slate-50"
          }`}
        >
          <CalendarDays size={13} className="shrink-0 text-slate-400" />
          {rangeLabel ? `Date Range: ${rangeLabel}` : "Date Range"}
          <ChevronDown size={13} className="shrink-0 text-slate-400" />
        </button>

        <Popover open={dateOpen} onClose={() => setDateOpen(false)} className="left-0 w-64 p-3">
          <div className="space-y-2">
            {[
              { label: "From", value: from, onChange: onFrom },
              { label: "To", value: to, onChange: onTo },
            ].map((field) => (
              <label key={field.label} className="block">
                <span className="text-[10px] font-semibold tracking-[0.06em] text-slate-400 uppercase">
                  {field.label}
                </span>
                <input
                  type="date"
                  value={field.value}
                  onChange={(event) => field.onChange(event.target.value)}
                  className="mt-1 h-8 w-full rounded-md border border-slate-200 px-2 text-xs text-slate-700 outline-none focus:border-emerald-400"
                />
              </label>
            ))}
          </div>
          <div className="mt-3 flex items-center justify-between">
            <button
              type="button"
              onClick={onClearDates}
              className="text-[11.5px] font-semibold text-slate-500 hover:text-slate-700"
            >
              Clear
            </button>
            <button
              type="button"
              onClick={() => setDateOpen(false)}
              className="rounded-md bg-emerald-500 px-2.5 py-1.5 text-[11.5px] font-semibold text-white transition hover:bg-emerald-600"
            >
              Done
            </button>
          </div>
        </Popover>
      </div>

      <form onSubmit={onSearch} className="min-w-[160px] flex-1">
        <div className="relative max-w-[240px]">
          <Search
            size={13}
            className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400"
          />
          <input
            value={searchInput}
            onChange={(event) => onSearchInput(event.target.value)}
            placeholder="Search applicant, phone, ELG no…"
            aria-label="Search checks"
            className={`${inputClass} w-full pl-8`}
          />
        </div>
      </form>

      <div className="flex shrink-0 items-center gap-2">
        {hasFilters && (
          <button type="button" onClick={onClearFilters} className={TOOLBAR_BUTTON}>
            <X size={12} /> Clear filters
          </button>
        )}

        <button
          type="button"
          onClick={onExport}
          disabled={exporting}
          className={TOOLBAR_BUTTON}
        >
          {exporting ? <Loader2 size={13} className="animate-spin" /> : <Download size={13} />}
          Export CSV
        </button>

        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setFilterOpen((open) => !open);
              setDateOpen(false);
            }}
            aria-expanded={filterOpen}
            className={TOOLBAR_BUTTON}
          >
            <Filter size={13} /> Filter Options
          </button>

          <Popover
            open={filterOpen}
            onClose={() => setFilterOpen(false)}
            className="right-0 w-56 p-2.5"
          >
            <p className="px-1 pb-1 text-[10px] font-semibold tracking-[0.06em] text-slate-400 uppercase">
              Result
            </p>
            {quickFilters.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => {
                  onEligible(option.value);
                  setFilterOpen(false);
                }}
                className={`flex w-full items-center justify-between rounded-md px-2 py-1.5 text-[11.5px] font-medium transition ${
                  eligible === option.value
                    ? "bg-emerald-50 text-emerald-700"
                    : "text-slate-600 hover:bg-slate-50"
                }`}
              >
                <span>{option.label}</span>
                <span className="text-slate-400 tabular-nums">{count(option.count)}</span>
              </button>
            ))}
            <div className="mt-2 border-t border-slate-100 pt-2">
              <button
                type="button"
                onClick={() => {
                  onClearFilters();
                  setFilterOpen(false);
                }}
                disabled={!hasFilters}
                className="w-full rounded-md px-2 py-1.5 text-left text-[11.5px] font-semibold text-slate-500 transition hover:bg-slate-50 hover:text-slate-700 disabled:opacity-40"
              >
                Clear all filters
              </button>
            </div>
          </Popover>
        </div>
      </div>
    </div>
  );
};
