import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { RefreshCw } from "lucide-react";
import { BRAND_TEXT } from "./eligibilityUtils";

/*
==========================================
Small building blocks for the detail pages

Section / Field / Metric used to be private inside the detail file — now they
live here so the detail file keeps only data + layout and the next record page
can reuse them.
==========================================
*/

export const Section = ({
  title,
  subtitle,
  action,
  children,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  children: ReactNode;
}) => (
  <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
    <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 px-5 py-3.5">
      <div className="min-w-0">
        <h2 className="text-sm font-semibold text-slate-800">{title}</h2>
        {subtitle && <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>}
      </div>
      {action}
    </div>
    <div className="px-5 py-4">{children}</div>
  </section>
);

export const Field = ({
  label,
  value,
  hint,
  warning = false,
}: {
  label: string;
  value: string;
  hint?: string;
  /** Marks a value that stopped the check (a score under the floor). */
  warning?: boolean;
}) => (
  <div>
    <dt className="text-[10px] font-bold uppercase tracking-wide text-slate-400">{label}</dt>
    <dd className="mt-1 break-words text-sm font-semibold text-slate-700">{value}</dd>
    {hint && (
      <p
        className={`mt-0.5 text-[10px] leading-snug ${
          warning ? "font-semibold text-rose-600" : "text-slate-400"
        }`}
      >
        {hint}
      </p>
    )}
  </div>
);

export const Metric = ({
  label,
  value,
  hint,
  brand,
}: {
  label: string;
  value: string;
  hint?: string;
  /** Brand colour — for values such as "Bounded by". */
  brand?: boolean;
}) => (
  <div className="min-w-0 rounded-xl border border-white/70 bg-white/80 px-3.5 py-2.5 backdrop-blur">
    <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">{label}</p>
    <p
      className={`mt-1 break-words text-sm font-bold leading-snug tabular-nums ${
        brand ? BRAND_TEXT : "text-slate-800"
      }`}
    >
      {value}
    </p>
    {hint && <p className="mt-0.5 text-[10px] leading-snug text-slate-400">{hint}</p>}
  </div>
);

/** Admin Panel / Eligibility Checks / <current> — same line on both detail pages. */
export const Breadcrumb = ({ listPath, current }: { listPath: string; current?: string }) => (
  <nav
    aria-label="Breadcrumb"
    className="flex flex-wrap items-center gap-1.5 text-[11px] font-medium text-slate-400"
  >
    <span>Admin Panel</span>
    <span className="text-slate-300">/</span>
    <Link to={listPath} className="font-semibold text-slate-600 hover:text-slate-900">
      Eligibility Checks
    </Link>
    {current && (
      <>
        <span className="text-slate-300">/</span>
        <span className="font-semibold text-slate-700">{current}</span>
      </>
    )}
  </nav>
);

/** Breadcrumb + refresh. */
export const DetailTopBar = ({
  listPath,
  current,
  loading,
  onRefresh,
}: {
  listPath: string;
  /** Last crumb — the check number. Hidden while the check loads. */
  current?: string;
  loading: boolean;
  onRefresh: () => void;
}) => (
  <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
    <Breadcrumb listPath={listPath} current={current} />

    <button
      type="button"
      onClick={onRefresh}
      disabled={loading}
      className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
    >
      <RefreshCw size={14} className={loading ? "animate-spin" : ""} /> Refresh
    </button>
  </div>
);
