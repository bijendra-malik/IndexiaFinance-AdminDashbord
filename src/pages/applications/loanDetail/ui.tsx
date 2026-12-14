import { useEffect, useState } from "react";
import {
  Briefcase, Building2, Car, CheckCircle2, Clock, Coins, CreditCard, FileText,
  GraduationCap, Home, Landmark, Mail, Phone, Send, TrendingDown, User, XCircle,
} from "lucide-react";

/* Shared display pieces for the loan application detail page. */

export const INR = (v?: number | null) =>
  v != null ? new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(v) : null;

export const DT = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : null;

export const V = (v?: string | number | boolean | null): string | null => {
  if (v === undefined || v === null) return null;
  if (typeof v === "boolean") return v ? "Yes" : "No";
  return String(v).trim() || null;
};

export const initials = (n?: string) =>
  n ? n.split(" ").slice(0, 2).map(w => w[0]?.toUpperCase() ?? "").join("") : "?";

// Label formatter — camelCase → Title Case
export const toLabel = (key: string) =>
  key
    .replace(/([A-Z])/g, " $1")
    .replace(/^./, s => s.toUpperCase())
    .trim();

// ── Scroll-spy for the in-page section navigation ────────────────────────────
export const useActiveSection = (ids: string[]) => {
  const key = ids.join("|");
  const [active, setActive] = useState<string | null>(ids[0] ?? null);

  useEffect(() => {
    if (!key) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActive(visible[0].target.id);
      },
      { rootMargin: "-90px 0px -60% 0px", threshold: 0 }
    );
    key.split("|").forEach((sectionId) => {
      const el = document.getElementById(sectionId);
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, [key]);

  return active;
};

export const flattenDetail = (label: string, value: unknown): { label: string; value: unknown }[] => {
  if (value === null || value === undefined || value === "") return [];
  if (Array.isArray(value)) {
    if (!value.length) return [];
    if (value.every((item) => item === null || ["string", "number", "boolean"].includes(typeof item))) {
      return [{ label, value: value.filter((item) => item !== null) }];
    }
    return value.flatMap((item, index) => flattenDetail(`${label} ${index + 1}`, item));
  }
  if (typeof value === "object") {
    return Object.entries(value as Record<string, unknown>)
      .flatMap(([key, item]) => flattenDetail(`${label} / ${toLabel(key)}`, item));
  }
  return [{ label, value }];
};

/* "Other" option ke saath free-text value — ek hi jagah se render hoti hai. */
export const otherValue = (value?: string | null, other?: string | null, fallback = "") =>
  value === "Other" ? `Other — ${V(other) ?? fallback}` : V(value);

export type IconComponent = React.ComponentType<{ size?: number; className?: string }>;
export type StatusConfig = {
  bg: string;
  text: string;
  ring: string;
  dot: string;
  icon: IconComponent;
  glow: string;
};

export const STATUS_MAP: Record<string, StatusConfig> = {
  Submitted: { bg: "#eff6ff", text: "#1d4ed8", ring: "#bfdbfe", dot: "#3b82f6", icon: Send,         glow: "#3b82f6" },
  Pending:   { bg: "#fffbeb", text: "#b45309", ring: "#fde68a", dot: "#f59e0b", icon: Clock,         glow: "#f59e0b" },
  Approved:  { bg: "#f0fdf4", text: "#15803d", ring: "#bbf7d0", dot: "#22c55e", icon: CheckCircle2,  glow: "#22c55e" },
  Rejected:  { bg: "#fff1f2", text: "#be123c", ring: "#fecdd3", dot: "#f43f5e", icon: XCircle,       glow: "#f43f5e" },
};

export const LOAN_ICON: Record<string, IconComponent> = {
  "personal-loan":         User,
  "business-loan":         Briefcase,
  "home-loan":             Home,
  "loan-against-property": Landmark,
  "project-loan":          Building2,
  "car-loan":              Car,
  "education-loan":        GraduationCap,
  "credit-card":           CreditCard,
  "balance-transfer":      TrendingDown,
  "npa-loan":              FileText,
  "gold-loan":             Coins,
  "fdi-loan":              Landmark,
};

type DataFieldProps = {
  label: string;
  value?: string | null;
  mono?: boolean;
  highlight?: boolean;
  className?: string;
  /** `tel:` / `mailto:` — value clickable ho jaati hai. */
  href?: string;
};

export const DataField = ({
  label, value, mono = false, highlight = false, className = "", href,
}: DataFieldProps) => (
  <div className={`rounded-2xl border border-slate-200 bg-slate-50/80 p-3 shadow-sm transition-colors hover:border-slate-300 hover:bg-slate-50 ${className}`}>
    <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">{label}</span>
    {value
      ? href
        ? <a
            href={href}
            className={`mt-2 flex items-center gap-1.5 break-words text-sm leading-snug text-[#066a9c] transition hover:underline ${mono ? "font-mono" : "font-semibold"}`}
          >
            {label === "Mobile Number" ? <Phone size={12} className="shrink-0" /> : null}
            {label === "Email Address" ? <Mail size={12} className="shrink-0" /> : null}
            {value}
          </a>
        : <span className={`mt-2 block text-sm leading-snug break-words ${mono ? "font-mono" : "font-semibold"} ${highlight ? "text-[#066a9c]" : "text-slate-800"}`}>{value}</span>
      : <span className="mt-2 block text-sm text-slate-300 font-light">Not provided</span>}
  </div>
);

type TagListProps = {
  label: string;
  items: string[];
};

export const TagList = ({ label, items }: TagListProps) => (
  <div className="col-span-full flex flex-col gap-2">
    <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">{label}</span>
    <div className="flex flex-wrap gap-2">
      {items.length > 0
        ? items.map((item, i) => (
            <span key={i} className="inline-flex items-center rounded-full border border-slate-200 bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700 shadow-sm transition hover:border-slate-300 hover:bg-slate-200">
              {item}
            </span>
          ))
        : <span className="text-sm text-slate-300 font-light">None</span>}
    </div>
  </div>
);

type InfoSectionProps = {
  id?: string;
  title: string;
  subtitle: string;
  icon: IconComponent;
  accent: string;
  children: React.ReactNode;
};

export const InfoSection = ({
  id, title, subtitle, icon: Icon, accent, children,
}: InfoSectionProps) => (
  <div id={id} className="overflow-hidden rounded-[24px] border border-slate-200 bg-white shadow-[0_12px_30px_rgba(15,23,42,0.04)] scroll-mt-28">
    <div className="flex items-center gap-4 border-b border-slate-100 px-6 py-4"
      style={{ background: "linear-gradient(90deg,#f8fafc 0%,#f1f5f9 100%)" }}>
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/60 shadow-sm"
        style={{ background: `${accent}18`, color: accent }}>
        <Icon size={18} />
      </div>
      <div>
        <p className="text-sm font-bold text-slate-800">{title}</p>
        <p className="mt-0.5 text-xs text-slate-400">{subtitle}</p>
      </div>
    </div>
    <div className="grid grid-cols-1 gap-x-8 gap-y-5 px-6 py-6 sm:grid-cols-2 lg:grid-cols-3">
      {children}
    </div>
  </div>
);

export type FieldSpec = {
  label: string; value?: string | number | null; other?: string | null; otherFallback?: string;
  money?: boolean; mono?: boolean; highlight?: boolean; tel?: boolean; mail?: boolean; show?: boolean;
};

/* "Other — …" text, money format aur links ek hi jagah. */
export const Fields = ({ items }: { items: FieldSpec[] }) => (
  <>
    {items.filter((item) => item.show !== false).map((item) => (
      <DataField key={item.label} label={item.label} mono={item.mono} highlight={item.highlight}
        value={item.other !== undefined ? otherValue(item.value == null ? null : String(item.value), item.other, item.otherFallback)
          : item.money ? INR(typeof item.value === "number" ? item.value : null) : V(item.value)}
        href={item.tel && item.value ? `tel:${item.value}` : item.mail && item.value ? `mailto:${item.value}` : undefined} />
    ))}
  </>
);

type KpiTileProps = {
  label: string;
  value: string;
  icon: IconComponent;
  color: string;
  sub?: string;
};

export const KpiTile = ({
  label, value, icon: Icon, color, sub,
}: KpiTileProps) => (
  <div className="flex flex-col gap-2 rounded-2xl border border-white/15 bg-white/10 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] backdrop-blur-sm transition-transform duration-200 hover:-translate-y-0.5">
    <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10"
      style={{ background: `${color}22`, color }}>
      <Icon size={17} />
    </div>
    <div>
      <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-200">{label}</p>
      <p className="mt-1 text-lg font-extrabold leading-tight text-white">{value}</p>
      {sub && <p className="mt-0.5 text-[11px] text-slate-200">{sub}</p>}
    </div>
  </div>
);
