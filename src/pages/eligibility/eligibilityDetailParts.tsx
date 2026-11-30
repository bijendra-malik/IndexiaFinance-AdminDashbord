import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, RefreshCw } from "lucide-react";
import { BRAND_TEXT } from "./eligibilityUtils";

/*
==========================================
Detail page ke chhote building blocks

Section / Field / Metric pehle detail file ke andar private the — ab alag hain
taaki detail file me sirf data + layout bache aur agla record page inhe reuse
kar sake.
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

export const Field = ({ label, value, hint }: { label: string; value: string; hint?: string }) => (
  <div>
    <dt className="text-[10px] font-bold uppercase tracking-wide text-slate-400">{label}</dt>
    <dd className="mt-1 break-words text-sm font-semibold text-slate-700">{value}</dd>
    {hint && <p className="mt-0.5 text-[10px] leading-snug text-slate-400">{hint}</p>}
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
  /** Brand colour — "Bounded by" jaisi value ke liye. */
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

/** Back link + refresh — dono detail pages par same. */
export const DetailTopBar = ({
  listPath,
  loading,
  onRefresh,
}: {
  listPath: string;
  loading: boolean;
  onRefresh: () => void;
}) => (
  <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
    <Link
      to={listPath}
      className="inline-flex items-center gap-2 text-sm text-slate-500 transition hover:text-slate-800"
    >
      <ArrowLeft size={16} /> Eligibility checks
    </Link>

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
