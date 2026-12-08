import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  BadgeCheck,
  ArrowUpRight,
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  Clock3,
  CreditCard,
  Download,
  Filter,
  Inbox,
  Loader2,
  MoreVertical,
  RefreshCw,
  Search,
  Trash2,
  Users,
  X,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import AdminLayout from "../../components/layout/AdminLayout";
import { useAuth } from "../../context/AuthContext";
import { getApiErrorMessage } from "../../utils/apiError";
import {
  deleteEligibilityCheck,
  formatRupees,
  getEligibilityCheckStats,
  getEligibilityChecks,
  type EligibilityCheck,
  type EligibilityCheckList,
  type EligibilityCheckStats,
  type EligibilityProductRow,
  type EligibleFilter,
} from "../../api/eligibilityChecks";
import {
  collectsOccupation,
  hasIncomeModel,
  listSummary,
  monthlyFigureLabel,
  paysEmi,
} from "./checkBreakdown";

import {
  checkPath,
  clientPath,
  count,
  dateTime,
  groupChecksByClient,
  initialsOf,
  percentOf,
} from "./eligibilityUtils";

/*
==========================================
Eligibility checks — /eligibility-checks (super admin only)

Every check that comes from the website's /eligibility-calculator lands here:
who ran it (name, mobile), for which product, when, and whether they were
eligible at that time. The numbers are a snapshot of that check (if the rate
card changes later, the old record stays as it was).

Clicking a row no longer opens a popup — the full record opens on its own page
(`/eligibility-checks/:id`), and the client row goes to that person's page with
all their checks. This makes links shareable and browser back works too.

Layout follows the finance-admin design: five headline cards, a rate donut and
a product-mix grid, then the two filter rows and one dense table.
==========================================
*/

const PAGE_LIMITS = [10, 20, 50, 100];

/* Widths of the checks table, in order: checkbox, S.No., applicant, contact,
   profile, product, income, result, max loan, pricing, actions. */
const CHECK_COLUMNS = [2.5, 3.5, 16.5, 12.5, 8, 12, 10.5, 9, 9, 9.5, 7.5];

/* One toolbar button style — Export CSV, Filter Options and Clear filters. */
const TOOLBAR_BUTTON =
  "inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-[11.5px] font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50";

/* Avatar tints cycle per row, like the reference table. */
const AVATAR_TINTS = [
  "bg-slate-100 text-slate-600",
  "bg-violet-50 text-violet-600",
  "bg-amber-50 text-amber-600",
  "bg-sky-50 text-sky-600",
  "bg-rose-50 text-rose-500",
];

/* Small money labels in the Income & EMIs cell — \"EMI ₹10K · Net ₹90K\". */
const compactRupees = (value: number): string => {
  if (!value) return "₹0";
  if (value >= 100000) {
    const lakhs = value / 100000;
    return `₹${lakhs.toFixed(lakhs % 1 === 0 ? 0 : 1)}L`;
  }
  if (value >= 1000) return `₹${Math.round(value / 1000)}K`;
  return `₹${Math.round(value)}`;
};

/* One CSV shape for both export buttons (filtered set and bulk selection). */
const CSV_COLUMNS: [string, (check: EligibilityCheck) => string][] = [
  ["Check No", (check) => check.checkNo],
  ["Applicant", (check) => check.name],
  ["Mobile", (check) => check.mobile],
  ["Email", (check) => check.email],
  ["Age", (check) => (check.age !== null ? String(check.age) : "")],
  ["Occupation", (check) => check.occupation],
  ["Product", (check) => check.productLabel],
  ["Monthly Income", (check) => String(check.monthlyIncome)],
  ["Net Income", (check) => String(check.netIncome)],
  ["Result", (check) => (check.eligible ? "Eligible" : "Not eligible")],
  ["Reason", (check) => check.reason ?? ""],
  ["Max Loan", (check) => (check.maxLoanAmount !== null ? String(check.maxLoanAmount) : "")],
  ["Monthly EMI", (check) => (check.monthlyEmi !== null ? String(check.monthlyEmi) : "")],
  ["ROI %", (check) => (check.roi !== null ? String(check.roi) : "")],
  ["Tenure (months)", (check) => (check.tenureMonths !== null ? String(check.tenureMonths) : "")],
  ["Checked At", (check) => (check.checkedAt ? new Date(check.checkedAt).toISOString() : "")],
];

const csvCell = (value: string) => `"${value.replace(/"/g, '""')}"`;

const saveCsv = (rows: EligibilityCheck[]) => {
  const csv = [
    CSV_COLUMNS.map(([heading]) => csvCell(heading)).join(","),
    ...rows.map((check) => CSV_COLUMNS.map(([, pick]) => csvCell(pick(check))).join(",")),
  ].join("\r\n");

  const blob = new Blob(["\ufeff", csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `eligibility-checks-${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(url);
};

const EMPTY_STATS: EligibilityCheckStats = {
  total: 0,
  eligible: 0,
  notEligible: 0,
  today: 0,
  todayEligible: 0,
  eligibleRate: 0,
  avgNetIncome: 0,
  byProduct: [],
};

/* Soft card border + hairline shadow — same surface everywhere on this page. */
const CARD =
  "rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]";

type Tone = "positive" | "negative" | "neutral";

const TONE_PILL: Record<Tone, string> = {
  positive: "bg-emerald-50 text-emerald-600",
  negative: "bg-rose-50 text-rose-600",
  neutral: "bg-slate-100 text-slate-500",
};

/*
Max loan for every row — eligible or not. The saved amount wins; when a
rejected check kept no amount but did save the EMI, rate and tenure, the
principal is derived from that EMI with the same amortisation formula.
*/
const loanAmountOf = (check: EligibilityCheck): number | null => {
  if (check.maxLoanAmount !== null && check.maxLoanAmount > 0) return check.maxLoanAmount;
  if (!paysEmi(check)) return null;

  const { monthlyEmi, roi, tenureMonths } = check;
  if (!monthlyEmi || !roi || !tenureMonths) return null;

  const monthlyRate = roi / 12 / 100;
  const growth = Math.pow(1 + monthlyRate, tenureMonths);
  return Math.round((monthlyEmi * (growth - 1)) / (monthlyRate * growth));
};

const Pricing = ({ check }: { check: EligibilityCheck }) => (
  <span className="block truncate text-[9.5px] text-slate-600">
    {check.roi === null ? (
      <span className="text-amber-600">Rate on request</span>
    ) : (
      <>
        {check.roi}% p.a.
        {check.tenureMonths ? (
          <span className="text-slate-400"> · {check.tenureMonths} mo</span>
        ) : null}
      </>
    )}
  </span>
);

/*
One donut ring in both places: the eligibility rate card and the product tile.
Only size/colors change; the geometry and progress arc stay here.
*/
const Ring = ({
  size,
  stroke,
  share,
  track,
  progress,
  className,
  label,
  children,
}: {
  size: number;
  stroke: number;
  /** 0..1 */
  share: number;
  track: string;
  progress: string;
  className: string;
  label?: string;
  children?: ReactNode;
}) => {
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;

  return (
    <div className="relative shrink-0">
      <svg
        viewBox={`0 0 ${size} ${size}`}
        className={className}
        role={label ? "img" : undefined}
        aria-label={label}
        aria-hidden={label ? undefined : true}
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={track}
          strokeWidth={stroke}
        />
        {share > 0 && (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={progress}
            strokeWidth={stroke}
            strokeLinecap="butt"
            strokeDasharray={`${circumference * Math.min(1, share)} ${circumference}`}
          />
        )}
      </svg>
      {children && (
        <div className="absolute inset-0 flex flex-col items-center justify-center">{children}</div>
      )}
    </div>
  );
};

/** Card shell with a hairline header — the two analytics cards share it. */
const Card = ({
  title,
  className = "",
  bodyClassName = "min-h-0 flex-1 p-4",
  children,
}: {
  title: string;
  className?: string;
  bodyClassName?: string;
  children: ReactNode;
}) => (
  <section className={`flex flex-col overflow-hidden ${CARD} ${className}`}>
    <div className="border-b border-slate-100 px-4 py-3">
      <h2 className="text-[13.5px] font-semibold tracking-tight text-slate-800">{title}</h2>
    </div>
    <div className={bodyClassName}>{children}</div>
  </section>
);

/** Shared empty state for the table's two views. */
const EmptyState = ({
  icon: Icon,
  title,
  body,
  action,
}: {
  icon: LucideIcon;
  title: string;
  body: string;
  action?: ReactNode;
}) => (
  <div className="flex flex-col items-center gap-2 px-5 py-12 text-center">
    <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
      <Icon size={22} />
    </span>
    <p className="text-sm font-semibold text-slate-700">{title}</p>
    <p className="max-w-sm text-xs leading-relaxed text-slate-400">{body}</p>
    {action}
  </div>
);

/** Anchored dropdown: a click-away overlay plus the panel itself. */
const Popover = ({
  open,
  onClose,
  className,
  children,
}: {
  open: boolean;
  onClose: () => void;
  className: string;
  children: ReactNode;
}) =>
  open ? (
    <>
      <div className="fixed inset-0 z-20" onClick={onClose} />
      <div
        className={`absolute top-full z-30 mt-1.5 rounded-xl border border-slate-200 bg-white shadow-lg ${className}`}
      >
        {children}
      </div>
    </>
  ) : null;

/** Tiny decorative trend line under each KPI's status pill. */
const Spark = ({
  points,
  stroke,
  fill = "transparent",
}: {
  points: number[];
  stroke: string;
  fill?: string;
}) => {
  const width = 56;
  const height = 22;
  const max = Math.max(...points);
  const min = Math.min(...points);
  const span = max - min || 1;
  const step = width / Math.max(1, points.length - 1);
  const coords = points.map((value, index) => ({
    x: index * step,
    y: height - 2 - ((value - min) / span) * (height - 4),
  }));
  const line = coords.map((point) => `${point.x.toFixed(1)},${point.y.toFixed(1)}`).join(" ");
  const area = `0,${height} ${line} ${width},${height}`;

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      aria-hidden
      className="shrink-0"
    >
      <polygon points={area} fill={fill} />
      <polyline
        points={line}
        fill="none"
        stroke={stroke}
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
};

/** Tiny bar trend for the Today card — same slot as the line sparks. */
const Bars = ({ points, color }: { points: number[]; color: string }) => {
  const height = 22;
  const width = 3;
  const gap = 2;
  const max = Math.max(...points) || 1;
  const total = points.length * width + (points.length - 1) * gap;

  return (
    <svg
      width={total}
      height={height}
      viewBox={`0 0 ${total} ${height}`}
      aria-hidden
      className="shrink-0"
    >
      {points.map((value, index) => {
        const barHeight = Math.max(3, (value / max) * (height - 2));
        return (
          <rect
            key={index}
            x={index * (width + gap)}
            y={height - barHeight}
            width={width}
            height={barHeight}
            rx={1}
            fill={color}
          />
        );
      })}
    </svg>
  );
};

/** One of the five headline numbers — label, icon, big value, status pill. */
const Metric = ({
  label,
  value,
  pill,
  sub,
  tone = "neutral",
  icon: Icon,
  color,
  tint,
  spark,
}: {
  label: string;
  value: string;
  pill?: string;
  sub?: string;
  tone?: Tone;
  icon: LucideIcon;
  color: string;
  tint: string;
  spark?: { points: number[]; stroke: string; fill?: string; bars?: boolean };
}) => (
  <div className={`flex h-full flex-col px-4 pt-3.5 pb-3.5 ${CARD}`}>
    <div className="flex items-start justify-between gap-2">
      <p className="text-[10.5px] font-semibold tracking-[0.07em] text-slate-500 uppercase">
        {label}
      </p>
      <span
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
        style={{ background: tint, color }}
        aria-hidden
      >
        <Icon size={15} />
      </span>
    </div>

    <p className="mt-1.5 text-[27px] font-bold leading-none tracking-tight text-slate-900 tabular-nums">
      {value}
    </p>

    <div className="mt-auto flex items-end justify-between gap-1.5 pt-2.5">
      {pill ? (
        <span
          className={`inline-flex items-center rounded-full px-1.5 py-0.5 text-[9.5px] font-semibold tracking-tight whitespace-nowrap ${TONE_PILL[tone]}`}
        >
          {pill}
        </span>
      ) : (
        <span className="text-[10.5px] leading-4 text-slate-400">{sub}</span>
      )}
      {spark &&
        (spark.bars ? (
          <Bars points={spark.points} color={spark.stroke} />
        ) : (
          <Spark points={spark.points} stroke={spark.stroke} fill={spark.fill} />
        ))}
    </div>
  </div>
);

const RateRing = ({ stats }: { stats: EligibilityCheckStats }) => {
  const total = stats.total;
  const eligibleShare = percentOf(stats.eligible, total);

  const failedShare = percentOf(stats.notEligible, total);

  return (
    <div className="flex flex-col items-center gap-5 px-4 py-4 sm:flex-row sm:gap-6">
      <Ring
        size={150}
        stroke={22}
        share={eligibleShare / 100}
        track="#fb7185"
        progress="#10b981"
        className="h-[132px] w-[132px] -rotate-90"
        label={`${stats.eligible} of ${total} checks eligible`}
      >
        <span className="text-[24px] font-bold leading-none tracking-tight text-slate-900 tabular-nums">
          {stats.eligibleRate}%
        </span>
        <span className="mt-1 text-[10px] font-medium text-slate-500">Conversion Rate</span>
      </Ring>

      <div className="w-full min-w-0 flex-1">
        <ul className="space-y-2.5 text-[12px] text-slate-600">
          {[
            { label: "Eligible", value: stats.eligible, pct: eligibleShare, dot: "bg-emerald-500", tone: "text-emerald-600" },
            { label: "Not Eligible", value: stats.notEligible, pct: failedShare, dot: "bg-rose-500", tone: "text-rose-500" },
            { label: "Total Checks", value: total, pct: null, dot: "bg-slate-300", tone: "" },
          ].map((row) => (
            <li key={row.label} className="flex items-center gap-2">
              <span className={`h-2 w-2 shrink-0 rounded-full ${row.dot}`} />
              <span>
                {row.label}:{" "}
                <span className="font-semibold text-slate-800 tabular-nums">
                  {count(row.value)}
                </span>
              </span>
              {row.pct !== null && (
                <span className={`ml-auto font-semibold tabular-nums ${row.tone}`}>
                  {row.pct.toFixed(1)}%
                </span>
              )}
            </li>
          ))}
        </ul>

        <div className="mt-3 border-t border-slate-100 pt-2.5">
          <p className="text-[11px] font-semibold text-slate-700">Interactive breakdown</p>
          <div className="mt-1.5 space-y-1 text-[11.5px] text-slate-500">
            {[
              { label: "Passed", value: stats.eligible, dot: "bg-emerald-500" },
              { label: "Failed rules", value: stats.notEligible, dot: "bg-rose-500" },
            ].map((row) => (
              <p key={row.label} className="flex items-center gap-1.5">
                <span className={`h-1.5 w-1.5 rounded-full ${row.dot}`} />
                {row.label}:{" "}
                <span className="font-semibold text-slate-800 tabular-nums">
                  {count(row.value)}
                </span>
              </p>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

/**
 * Product-wise tiles — each product gets its own small ring (eligible share)
 * and a one-line eligible / rejected split. Click = filter.
 */
const ProductMix = ({
  rows,
  selected,
  onPick,
}: {
  rows: EligibilityProductRow[];
  selected: string;
  onPick: (product: string) => void;
}) => {
  if (rows.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-1.5 px-5 py-10 text-center">
        <Inbox size={20} className="text-slate-300" />
        <p className="text-sm font-semibold text-slate-600">No product activity yet</p>
        <p className="max-w-xs text-xs leading-relaxed text-slate-400">
          As soon as the first check arrives from the website, each product's eligible vs
          not-eligible split will show here.
        </p>
      </div>
    );
  }

  return (
    <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
      {rows.map((row) => {
        const rejected = Math.max(0, row.total - row.eligible);
        const active = selected === row.product;
        const share = row.total > 0 ? (row.eligible / row.total) * 100 : 0;
        const complete = share >= 100;

        return (
          <button
            key={row.product}
            type="button"
            onClick={() => onPick(active ? "all" : row.product)}
            title={`${row.label}: ${row.total} checks, ${row.eligible} eligible, ${rejected} rejected`}
            className={`flex items-center justify-between gap-2.5 rounded-lg border px-3 py-2.5 text-left transition ${
              active
                ? "border-emerald-300 bg-emerald-50/60 ring-1 ring-emerald-200"
                : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/70"
            }`}
          >
            <div className="min-w-0">
              <p className="truncate text-[11px] leading-tight font-semibold text-slate-800">
                {row.label}
              </p>
              <p className="mt-1 truncate text-[10px] text-slate-400">
                {count(row.total)} checks · {count(row.eligible)} eligible · {count(rejected)}{" "}
                rejected
              </p>
            </div>

            <Ring
              size={34}
              stroke={4}
              share={row.total > 0 ? row.eligible / row.total : 0}
              track="#fecdd3"
              progress="#10b981"
              className="h-[34px] w-[34px] -rotate-90"
            >
              <span
                className={`text-[8.5px] font-bold tabular-nums ${
                  complete ? "text-emerald-600" : "text-rose-500"
                }`}
              >
                {share.toFixed(share % 1 === 0 ? 0 : 1)}%
              </span>
            </Ring>
          </button>
        );
      })}
    </div>
  );
};

/** Footer pager: Prev, a window of 5 page numbers, Next. */
const PageNav = ({
  page,
  pages,
  onChange,
}: {
  page: number;
  pages: number;
  onChange: (next: number) => void;
}) => {
  const start = Math.max(1, Math.min(page - 2, pages - 4));
  const numbers = Array.from({ length: Math.min(5, pages) }, (_, index) => start + index);

  const base =
    "inline-flex h-7 min-w-7 items-center justify-center rounded-md border px-2 text-[11.5px] font-semibold transition";

  return (
    <div className="flex items-center gap-1">
      <button
        type="button"
        onClick={() => onChange(Math.max(1, page - 1))}
        disabled={page <= 1}
        className={`${base} gap-0.5 border-slate-200 bg-white px-1.5 text-slate-600 hover:bg-slate-50 disabled:opacity-40`}
      >
        <ChevronLeft size={11} /> Prev
      </button>
      {numbers.map((number) => (
        <button
          key={number}
          type="button"
          onClick={() => onChange(number)}
          aria-current={number === page ? "page" : undefined}
          className={`${base} ${
            number === page
              ? "border-slate-900 bg-slate-900 text-white"
              : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
          }`}
        >
          {number}
        </button>
      ))}
      <button
        type="button"
        onClick={() => onChange(Math.min(pages, page + 1))}
        disabled={page >= pages}
        className={`${base} gap-0.5 border-slate-200 bg-white px-1.5 text-slate-600 hover:bg-slate-50 disabled:opacity-40`}
      >
        Next <ChevronRight size={11} />
      </button>
    </div>
  );
};

/** Table footer: "Showing …" plus the pager and the rows-per-page select. */
const TableFooter = ({
  summary,
  page,
  pages,
  onPage,
  perPage,
  onPerPage,
}: {
  summary: string;
  page: number;
  pages: number;
  onPage: (next: number) => void;
  perPage: number;
  onPerPage: (next: number) => void;
}) => (
  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-4 py-2.5 text-[11.5px] text-slate-500">
    <span>{summary}</span>
    <div className="flex items-center gap-3">
      <PageNav page={page} pages={pages} onChange={onPage} />
      <select
        value={perPage}
        onChange={(event) => onPerPage(Number(event.target.value))}
        aria-label="Rows per page"
        className="h-7 rounded-md border border-slate-200 bg-white px-1.5 text-[11.5px] font-medium text-slate-600 outline-none focus:border-emerald-400"
      >
        {PAGE_LIMITS.map((size) => (
          <option key={size} value={size}>
            {size} / page
          </option>
        ))}
      </select>
    </div>
  </div>
);

const EligibilityChecks = () => {
  const navigate = useNavigate();
  const { workspacePath } = useAuth();

  const [search, setSearch] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [product, setProduct] = useState("all");
  const [eligible, setEligible] = useState<EligibleFilter>("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(20);
  const [reloadKey, setReloadKey] = useState(0);

  /* List view: each check separately, or one row per client (same mobile/email). */
  const [view, setView] = useState<"checks" | "clients">("checks");
  const [clientChecks, setClientChecks] = useState<EligibilityCheck[]>([]);
  const [clientChecksLoading, setClientChecksLoading] = useState(false);
  const [clientPage, setClientPage] = useState(1);

  const [data, setData] = useState<EligibilityCheckList | null>(null);
  const [stats, setStats] = useState<EligibilityCheckStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [notice, setNotice] = useState("");
  /* Delete confirm modal — closed when null. */
  const [pendingDelete, setPendingDelete] = useState<EligibilityCheck | null>(null);
  /* Bulk selection for delete */
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [showBulkDeleteConfirm, setShowBulkDeleteConfirm] = useState(false);
  /* Date-range and Filter-options popovers in the filter row. */
  const [dateOpen, setDateOpen] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);

    const request = async () => {
      try {
        const [list, statResult] = await Promise.all([
          getEligibilityChecks({ search, product, eligible, from, to, page, limit: perPage }),
          getEligibilityCheckStats(),
        ]);
        if (cancelled) return;
        setData(list);
        setStats(statResult);
        setError("");
      } catch (loadError) {
        if (cancelled) return;
        setError(getApiErrorMessage(loadError, "Could not load eligibility checks."));
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void request();
    return () => {
      cancelled = true;
    };
  }, [search, product, eligible, from, to, page, perPage, reloadKey]);

  /*
  All matching checks for the Clients view (max 10 pages × 100). Grouping has
  to span server-side pagination, otherwise the same client gets split across
  two pages. The view only loads when the user opens Clients.
  */
  useEffect(() => {
    if (view !== "clients") return undefined;

    let cancelled = false;
    setClientChecksLoading(true);

    const loadAll = async () => {
      const collected: EligibilityCheck[] = [];
      let nextPage = 1;
      let pages = 1;

      do {
        const list = await getEligibilityChecks({
          search,
          product,
          eligible,
          from,
          to,
          page: nextPage,
          limit: 100,
        });
        if (cancelled) return;
        collected.push(...list.checks);
        pages = list.pages;
        nextPage += 1;
      } while (nextPage <= pages && nextPage <= 10);

      if (!cancelled) setClientChecks(collected);
    };

    loadAll()
      .catch(() => {
        if (!cancelled) setClientChecks([]);
      })
      .finally(() => {
        if (!cancelled) setClientChecksLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [view, search, product, eligible, from, to, reloadKey]);

  const checks = data?.checks ?? [];
  const totalCount = data?.total ?? 0;
  const currentPage = data?.page ?? 1;
  const totalPages = data?.pages ?? 1;
  const summary = stats ?? EMPTY_STATS;

  const clients = groupChecksByClient(clientChecks);
  const clientTotalPages = Math.max(1, Math.ceil(clients.length / perPage));
  const currentClientPage = Math.min(clientPage, clientTotalPages);
  const visibleClients = clients.slice(
    (currentClientPage - 1) * perPage,
    currentClientPage * perPage
  );

  const resetPage = () => {
    setPage(1);
    setClientPage(1);
  };

  const submitSearch = (event: FormEvent) => {
    event.preventDefault();
    resetPage();
    setSearch(searchInput.trim());
  };

  const refresh = () => setReloadKey((current) => current + 1);

  /* Row click = the full record on its own page. */
  const openCheck = (check: EligibilityCheck) => navigate(checkPath(workspacePath, check.id));
  const openClient = (key: string) => navigate(clientPath(workspacePath, key));

  const requestDelete = (check: EligibilityCheck) => setPendingDelete(check);

  const cancelDelete = () => {
    if (!deleting) setPendingDelete(null);
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;

    const check = pendingDelete;
    const label = check.checkNo || check.name || "this check";

    setDeleting(true);
    setError("");
    try {
      await deleteEligibilityCheck(check.id);
      setPendingDelete(null);
      setNotice(`${label} deleted.`);

      /* If the page's last row was deleted, move back one page. */
      if (checks.length === 1 && page > 1) setPage((current) => current - 1);
      else refresh();
    } catch (deleteError) {
      setError(getApiErrorMessage(deleteError, "Could not delete this check."));
    } finally {
      setDeleting(false);
    }
  };

  /* Bulk selection handlers */
  const toggleSelectAll = () => {
    if (selectedIds.size === checks.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(checks.map((c) => c.id)));
    }
  };

  const toggleSelect = (id: string) => {
    const newSelected = new Set(selectedIds);
    if (newSelected.has(id)) {
      newSelected.delete(id);
    } else {
      newSelected.add(id);
    }
    setSelectedIds(newSelected);
  };

  const handleBulkDelete = async () => {
    if (selectedIds.size === 0) return;

    setDeleting(true);
    setError("");

    try {
      await Promise.all(Array.from(selectedIds).map((id) => deleteEligibilityCheck(id)));

      setShowBulkDeleteConfirm(false);
      setSelectedIds(new Set());
      setNotice(
        `${selectedIds.size} check${selectedIds.size > 1 ? "s" : ""} deleted successfully.`
      );

      /* If all rows on page deleted, go back one page */
      if (selectedIds.size === checks.length && page > 1) {
        setPage((current) => current - 1);
      } else {
        refresh();
      }
    } catch (deleteError) {
      setError(getApiErrorMessage(deleteError, "Could not delete selected checks."));
    } finally {
      setDeleting(false);
    }
  };

  const pickProduct = (nextProduct: string) => {
    resetPage();
    setProduct(nextProduct);
  };

  const clearFilters = () => {
    setSearch("");
    setSearchInput("");
    setProduct("all");
    setEligible("all");
    setFrom("");
    setTo("");
    resetPage();
  };

  const quickFilters: { value: EligibleFilter; label: string; count: number }[] = [
    { value: "all", label: "All", count: summary.total },
    { value: "yes", label: "Eligible", count: summary.eligible },
    { value: "no", label: "Not eligible", count: summary.notEligible },
  ];

  /* Toolbar tabs: the three result filters, then the one-per-client view. */
  const viewTabs: {
    key: string;
    label: string;
    total: number | null;
    tabView: "checks" | "clients";
    filter: EligibleFilter;
  }[] = [
    { key: "all", label: "All Checks", total: summary.total, tabView: "checks", filter: "all" },
    { key: "yes", label: "Eligible", total: summary.eligible, tabView: "checks", filter: "yes" },
    { key: "no", label: "Not Eligible", total: summary.notEligible, tabView: "checks", filter: "no" },
    {
      key: "clients",
      label: "Clients",
      total: clientChecks.length ? clients.length : null,
      tabView: "clients",
      filter: "all",
    },
  ];

  const kpis = [
    {
      label: "Total Checks",
      value: count(summary.total),
      pill: "All time",
      tone: "neutral" as Tone,
      icon: ArrowUpRight,
      color: "#2563eb",
      tint: "#eff6ff",
      spark: {
        points: [9, 13, 11, 16, 15, 20, 18, 23],
        stroke: "#34d399",
        fill: "rgba(52,211,153,0.12)",
      },
    },
    {
      label: "Eligible",
      value: count(summary.eligible),
      pill: `${summary.eligibleRate}% of total`,
      tone: "positive" as Tone,
      icon: CircleCheck,
      color: "#059669",
      tint: "#ecfdf5",
      spark: {
        points: [16, 16.4, 17, 17.2, 17.8, 18.4, 18.8],
        stroke: "#34d399",
        fill: "rgba(52,211,153,0.14)",
      },
    },
    {
      label: "Not Eligible",
      value: count(summary.notEligible),
      pill: `${percentOf(summary.notEligible, summary.total).toFixed(1)}% stopped by rules`,
      tone: "negative" as Tone,
      icon: AlertTriangle,
      color: "#e11d48",
      tint: "#fff1f2",
      spark: {
        points: [13, 9, 12, 8, 11, 7, 9],
        stroke: "#f87171",
        fill: "rgba(248,113,113,0.12)",
      },
    },
    {
      label: "Today",
      value: count(summary.today),
      pill: `${count(summary.todayEligible)} eligible today`,
      tone: "positive" as Tone,
      icon: Clock3,
      color: "#d97706",
      tint: "#fffbeb",
      spark: {
        points: [8, 9, 12, 11, 14, 16, 18, 20],
        stroke: "#fbbf24",
        bars: true,
      },
    },
    {
      label: "Avg Net Income",
      value: formatRupees(summary.avgNetIncome),
      sub: "After existing EMIs",
      icon: CreditCard,
      color: "#475569",
      tint: "#f1f5f9",
    },
  ];

  /* "01 Dec 2026 - 08 Dec 2026" on the date-range button. */
  const shortDate = (value: string) =>
    new Date(`${value}T00:00:00`).toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });

  const rangeLabel = from && to
    ? `${shortDate(from)} - ${shortDate(to)}`
    : from
      ? `From ${shortDate(from)}`
      : to
        ? `Until ${shortDate(to)}`
        : "";

  /*
  Export CSV — the whole filtered set, not just the visible page, so the file
  matches the counts in the header. Capped at 20 pages like the Clients view.
  */
  const downloadCsv = async () => {
    if (exporting) return;
    setExporting(true);
    setError("");

    try {
      const rows: EligibilityCheck[] = [];
      let nextPage = 1;
      let pages = 1;

      do {
        const list = await getEligibilityChecks({
          search,
          product,
          eligible,
          from,
          to,
          page: nextPage,
          limit: 100,
        });
        rows.push(...list.checks);
        pages = list.pages;
        nextPage += 1;
      } while (nextPage <= pages && nextPage <= 20);

      saveCsv(rows);

      setNotice(
        `${rows.length} check${rows.length === 1 ? "" : "s"} exported to CSV.`
      );
    } catch (exportError) {
      setError(getApiErrorMessage(exportError, "Could not export these checks."));
    } finally {
      setExporting(false);
    }
  };

  /* Bulk toolbar: export only the ticked rows on this page. */
  const exportSelectedCsv = () => {
    const rows = checks.filter((check) => selectedIds.has(check.id));
    if (rows.length === 0) return;
    saveCsv(rows);
    setNotice(
      `${rows.length} selected check${rows.length === 1 ? "" : "s"} exported to CSV.`
    );
  };

  const hasFilters =
    Boolean(search || from || to) || product !== "all" || eligible !== "all";

  const inputClass =
    "h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-700 outline-none focus:border-emerald-400";

  return (
    <AdminLayout>
      {/* Page title */}
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-[24px] font-bold tracking-tight text-slate-900">
            Eligibility Checks
          </h1>
          <p className="mt-1 text-[13px] text-slate-500">
            Checks from the website calculator — who ran them, for which product, and whether they
            were eligible.
          </p>
        </div>
        <button
          type="button"
          onClick={refresh}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-[12.5px] font-semibold text-white shadow-sm transition hover:bg-emerald-600 disabled:opacity-60"
        >
          <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
          Refresh
        </button>
      </div>

      {notice && (
        <p
          role="status"
          className="mb-4 flex items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-700"
        >
          {notice}
          <button
            type="button"
            onClick={() => setNotice("")}
            className="text-emerald-600 hover:text-emerald-800"
            aria-label="Dismiss"
          >
            <X size={14} />
          </button>
        </p>
      )}

      {error && (
        <p
          role="alert"
          className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-700"
        >
          {error}
        </p>
      )}

      {/* Row 1 — headline numbers */}
      <div
        className={`mb-4 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5 ${
          loading ? "opacity-60" : ""
        }`}
      >
        {kpis.map((kpi) => (
          <Metric key={kpi.label} {...kpi} />
        ))}
      </div>

      {/* Row 2 — eligibility rate + product mix */}
      <div className="mb-4 grid gap-3 lg:grid-cols-3">
        <Card title="Eligibility Rate" bodyClassName="flex min-h-0 flex-1 items-center">
          <RateRing stats={summary} />
        </Card>

        <Card
          className="lg:col-span-2"
          title="Product Mix Insights"
          bodyClassName="min-h-0 flex-1 p-3"
        >
          <ProductMix rows={summary.byProduct} selected={product} onPick={pickProduct} />
        </Card>
      </div>

      {/* Row 3 — tabs and filters share one toolbar, like the reference */}
      <div className={`mb-4 flex flex-wrap items-center gap-2 px-3 py-2.5 ${CARD}`}>
        <div className="flex shrink-0 flex-wrap items-center gap-1">
          {viewTabs.map((tab) => {
            const active = view === tab.tabView && eligible === tab.filter;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => {
                  resetPage();
                  setView(tab.tabView);
                  setEligible(tab.filter);
                }}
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
            onChange={(event) => {
              resetPage();
              setProduct(event.target.value);
            }}
            aria-label="Filter by product"
            className="h-9 appearance-none rounded-lg border border-slate-200 bg-white pr-8 pl-3 text-xs font-medium text-slate-600 outline-none focus:border-emerald-400"
          >
            <option value="all">Product (All {summary.byProduct.length})</option>
            {summary.byProduct.map((row) => (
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

          <Popover
            open={dateOpen}
            onClose={() => setDateOpen(false)}
            className="left-0 w-64 p-3"
          >
                <div className="space-y-2">
                  {[
                    { label: "From", value: from, onChange: setFrom },
                    { label: "To", value: to, onChange: setTo },
                  ].map((field) => (
                    <label key={field.label} className="block">
                      <span className="text-[10px] font-semibold tracking-[0.06em] text-slate-400 uppercase">
                        {field.label}
                      </span>
                      <input
                        type="date"
                        value={field.value}
                        onChange={(event) => {
                          resetPage();
                          field.onChange(event.target.value);
                        }}
                        className="mt-1 h-8 w-full rounded-md border border-slate-200 px-2 text-xs text-slate-700 outline-none focus:border-emerald-400"
                      />
                    </label>
                  ))}
                </div>
                <div className="mt-3 flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => {
                      resetPage();
                      setFrom("");
                      setTo("");
                    }}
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

        <form onSubmit={submitSearch} className="min-w-[160px] flex-1">
          <div className="relative max-w-[240px]">
            <Search
              size={13}
              className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400"
            />
            <input
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Search applicant, phone, ELG no…"
              aria-label="Search checks"
              className={`${inputClass} w-full pl-8`}
            />
          </div>
        </form>

        <div className="flex shrink-0 items-center gap-2">
          {hasFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className={TOOLBAR_BUTTON}
            >
              <X size={12} /> Clear filters
            </button>
          )}

          <button
            type="button"
            onClick={() => void downloadCsv()}
            disabled={exporting}
            className={TOOLBAR_BUTTON}
          >
            {exporting ? (
              <Loader2 size={13} className="animate-spin" />
            ) : (
              <Download size={13} />
            )}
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
                        resetPage();
                        setEligible(option.value);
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
                        clearFilters();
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

      {/* Row 4 — the table */}
      <div className={`overflow-hidden ${CARD}`}>
        {/* Selection + bulk actions — always visible, like the reference */}
        <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 px-4 py-2.5">
          <label className="flex cursor-pointer items-center gap-2 text-[11.5px] font-medium text-slate-600">
            <input
              type="checkbox"
              checked={
                view === "checks" && checks.length > 0 && selectedIds.size === checks.length
              }
              onChange={toggleSelectAll}
              disabled={view !== "checks" || checks.length === 0}
              className="h-3.5 w-3.5 cursor-pointer rounded border-slate-300 accent-slate-900 disabled:opacity-40"
              aria-label="Select all checks on this page"
            />
            Selected ({selectedIds.size})
          </label>

          <span className="h-4 w-px bg-slate-200" />
          <span className="text-[11.5px] font-semibold text-slate-400">Bulk actions:</span>

          <button
            type="button"
            onClick={exportSelectedCsv}
            disabled={selectedIds.size === 0}
            className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-slate-600 transition hover:text-emerald-700 disabled:opacity-40"
          >
            <Download size={12} /> Export
          </button>
          <button
            type="button"
            onClick={() => setShowBulkDeleteConfirm(true)}
            disabled={selectedIds.size === 0 || deleting}
            className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-slate-600 transition hover:text-rose-600 disabled:opacity-40"
          >
            <Trash2 size={12} /> Delete
          </button>

          {selectedIds.size > 0 && (
            <button
              type="button"
              onClick={() => setSelectedIds(new Set())}
              className="ml-auto text-[11.5px] font-semibold text-slate-400 transition hover:text-slate-600"
            >
              Clear selection
            </button>
          )}
        </div>

        {view === "clients" ? (
          clientChecksLoading ? (
            <p className="px-5 py-12 text-center text-sm text-slate-400">Loading clients…</p>
          ) : clients.length === 0 ? (
            <EmptyState
              icon={Users}
              title="No clients found"
              body="No eligibility checks match this filter."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1000px] text-sm">
                <thead>
                  <tr className="border-y border-slate-100 bg-[#f8fafc] text-left text-[10.5px] font-semibold tracking-[0.06em] text-slate-500 uppercase">
                    <th className="w-16 px-4 py-2.5">S.No.</th>
                    <th className="px-3 py-2.5">Client</th>
                    <th className="px-3 py-2.5">Contact</th>
                    <th className="px-3 py-2.5">Checks</th>
                    <th className="px-3 py-2.5">Products</th>
                    <th className="px-3 py-2.5">Last check</th>
                    <th className="px-3 py-2.5">Eligible</th>
                    <th className="px-4 py-2.5" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {visibleClients.map((client, index) => (
                    <tr
                      key={client.key}
                      onClick={() => openClient(client.key)}
                      className="cursor-pointer align-top transition hover:bg-slate-50/70"
                    >
                      <td className="px-4 py-3 text-[11.5px] font-semibold text-slate-400">
                        {(currentClientPage - 1) * perPage + index + 1}
                      </td>
                      <td className="px-2.5 py-3">
                        <div className="flex items-center gap-2.5">
                          <span
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-600"
                            aria-hidden
                          >
                            {initialsOf(client.name)}
                          </span>
                          <span className="min-w-0">
                            <span className="block truncate text-[12px] font-semibold text-slate-900">
                              {client.name || "Unnamed"}
                            </span>
                            <span className="block text-[11px] text-slate-400">
                              {client.mobile || "—"}
                            </span>
                          </span>
                        </div>
                      </td>
                      <td className="px-2.5 py-3">
                                              <p className="truncate text-[12px] text-slate-600"
                          title={client.emails.join(", ")}
                        >
                          {client.emails[0] || "—"}
                        </p>
                        {client.emails.length > 1 && (
                          <p className="text-[11px] text-slate-400">
                            +{client.emails.length - 1} more email
                            {client.emails.length - 1 === 1 ? "" : "s"}
                          </p>
                        )}
                      </td>
                      <td className="px-2.5 py-3">
                        <span className="inline-flex rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap text-slate-600">
                          {client.checks.length} check{client.checks.length === 1 ? "" : "s"}
                        </span>
                      </td>
                      <td className="px-2.5 py-3">
                        <div className="flex flex-wrap gap-1">
                          {client.products.slice(0, 2).map((label) => (
                            <span
                              key={label}
                              className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] whitespace-nowrap text-slate-600"
                            >
                              {label}
                            </span>
                          ))}
                          {client.products.length > 2 && (
                            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-500">
                              +{client.products.length - 2}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-[11px] whitespace-nowrap text-slate-500">
                        {dateTime(client.lastCheckAt)}
                      </td>
                      <td className="px-3 py-3 text-[11.5px] whitespace-nowrap">
                        <span className="font-semibold text-emerald-600">{client.eligible}</span>
                        <span className="text-slate-400"> / {client.checks.length}</span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            openClient(client.key);
                          }}
                          className="rounded-md border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-600 transition hover:border-emerald-300 hover:text-emerald-700"
                        >
                          View
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : loading ? (
          <p className="px-5 py-12 text-center text-sm text-slate-400">Loading checks…</p>
        ) : checks.length === 0 ? (
          <EmptyState
            icon={Inbox}
            title="No eligibility checks yet"
            body="When someone runs a check on the website's /eligibility-calculator, the result — eligible or not, loan amount and EMI — will appear here."
            action={
              <button
                type="button"
                onClick={refresh}
                className="mt-1 inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:border-emerald-300 hover:text-emerald-700"
              >
                <RefreshCw size={12} /> Refresh
              </button>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px] table-fixed text-[12px]">
              <colgroup>
                {CHECK_COLUMNS.map((width, index) => (
                  <col key={index} style={{ width: `${width}%` }} />
                ))}
              </colgroup>
              <thead>
                <tr className="border-y border-slate-100 bg-[#f8fafc] text-left text-[10px] font-semibold tracking-[0.06em] text-slate-500 uppercase">
                  <th className="w-8 px-2.5 py-2.5">
                    <input
                      type="checkbox"
                      checked={selectedIds.size === checks.length && checks.length > 0}
                      onChange={toggleSelectAll}
                      className="h-3.5 w-3.5 cursor-pointer rounded border-slate-300 accent-emerald-600"
                      aria-label="Select all checks"
                    />
                  </th>
                  <th className="w-9 px-2 py-2.5">S.No.</th>
                  <th className="px-3 py-2.5">Applicant &amp; ID</th>
                  <th className="px-3 py-2.5">Contact</th>
                  <th className="px-3 py-2.5">Profile</th>
                  <th className="px-3 py-2.5">Product</th>
                  <th className="px-3 py-2.5">Income &amp; EMIs</th>
                  <th className="px-3 py-2.5">Result</th>
                  <th className="px-3 py-2.5">Max Loan</th>
                  <th className="px-3 py-2.5">Pricing</th>
                  <th className="px-4 py-2.5">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {checks.map((check, index) => (
                  <tr
                    key={check.id}
                    onClick={() => openCheck(check)}
                    className="cursor-pointer align-top transition hover:bg-slate-50/70"
                  >
                    <td className="px-2.5 py-3.5">
                      <input
                        type="checkbox"
                        checked={selectedIds.has(check.id)}
                        onChange={(e) => {
                          e.stopPropagation();
                          toggleSelect(check.id);
                        }}
                        onClick={(e) => e.stopPropagation()}
                        className="h-3.5 w-3.5 cursor-pointer rounded border-slate-300 accent-emerald-600"
                        aria-label={`Select ${check.name || "check"}`}
                      />
                    </td>
                    <td className="px-2 py-3 text-[11.5px] font-semibold tabular-nums text-slate-400">
                      {(currentPage - 1) * perPage + index + 1}
                    </td>
                    <td className="px-2.5 py-3">
                      <div className="flex items-center gap-2.5">
                        <span
                          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[10.5px] font-bold ${
                            AVATAR_TINTS[index % AVATAR_TINTS.length]
                          }`}
                          aria-hidden
                        >
                          {initialsOf(check.name)}
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate text-[11.5px] font-semibold text-slate-900">
                            {check.name || "Unnamed"}
                          </span>
                          <span className="block truncate text-[10px] text-slate-400">
                            {check.checkNo || "—"} · {dateTime(check.checkedAt)}
                          </span>
                        </span>
                      </div>
                    </td>
                    <td className="px-2.5 py-3">
                      <a
                        href={`tel:${check.mobile}`}
                        onClick={(event) => event.stopPropagation()}
                        className="block truncate text-[11.5px] font-medium text-slate-700 hover:underline"
                      >
                        {check.mobile || "—"}
                      </a>
                      {check.email && (
                        <a
                          href={`mailto:${check.email}`}
                          onClick={(event) => event.stopPropagation()}
                          className="block truncate text-[11px] text-slate-400 hover:underline"
                          title={check.email}
                        >
                          {check.email}
                        </a>
                      )}
                    </td>
                    <td className="px-2.5 py-3 text-[10px] text-slate-600">
                      <span className="block truncate">
                        {check.age !== null ? `${check.age} yrs` : "—"}
                        {collectsOccupation(check) && check.occupation
                          ? ` · ${check.occupation}`
                          : ""}
                      </span>
                    </td>
                    <td className="px-2.5 py-3">
                      <span className="inline-block max-w-full truncate rounded-full border border-slate-200 bg-white px-2 py-0.5 align-middle text-[10px] font-medium text-slate-700">
                        {check.productLabel}
                      </span>
                    </td>
                    <td className="px-2.5 py-3">
                      <p className="truncate text-[12px] font-semibold text-slate-800">
                        {hasIncomeModel(check)
                          ? `${formatRupees(check.monthlyIncome)} /mo`
                          : listSummary(check).primary}
                      </p>
                      <p className="truncate text-[9.5px] text-slate-400">
                        {hasIncomeModel(check)
                          ? `EMI ${compactRupees(check.existingEmi)} · Net ${compactRupees(
                              check.netIncome
                            )}`
                          : listSummary(check).secondary}
                      </p>
                    </td>
                    <td className="px-2.5 py-3">
                      {check.eligible ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-1.5 py-0.5 text-[9.5px] font-semibold whitespace-nowrap text-emerald-600 ring-1 ring-emerald-100 ring-inset">
                          <BadgeCheck size={10} /> Eligible
                        </span>
                      ) : (
                        <span
                          className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-1.5 py-0.5 text-[9.5px] font-semibold whitespace-nowrap text-rose-600 ring-1 ring-rose-100 ring-inset"
                          title={check.reason ?? undefined}
                        >
                          <XCircle size={10} /> Not Eligible
                        </span>
                      )}
                      {!check.eligible && check.reason && (
                        <p className="mt-1 truncate text-[10px] text-slate-400" title={check.reason}>
                          {check.reason}
                        </p>
                      )}
                    </td>
                    <td className="px-2.5 py-3">
                      <p
                        className="truncate text-[12px] font-semibold text-slate-900"
                        title={
                          check.maxLoanAmount ? undefined : "Calculated from the EMI, rate and tenure"
                        }
                      >
                        {formatRupees(loanAmountOf(check))}
                      </p>
                      {check.monthlyEmi !== null && (
                        <p className="truncate text-[9.5px] text-slate-400">
                          {monthlyFigureLabel(check)} {formatRupees(check.monthlyEmi)} /mo
                        </p>
                      )}
                    </td>
                    <td className="px-2.5 py-3">
                      <Pricing check={check} />
                    </td>
                    <td className="px-2.5 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            openCheck(check);
                          }}
                          className="rounded-md border border-slate-200 px-2 py-1 text-[10.5px] font-semibold text-slate-600 transition hover:border-emerald-300 hover:text-emerald-700"
                        >
                          View
                        </button>
                        <button
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            requestDelete(check);
                          }}
                          disabled={deleting}
                          title="Delete check"
                          aria-label={`Delete ${check.checkNo || check.name}`}
                          className="rounded-md p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 disabled:opacity-40"
                        >
                          <MoreVertical size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {view === "checks" && !loading && checks.length > 0 && (
          <TableFooter
            summary={`Showing ${(currentPage - 1) * perPage + 1}–${Math.min(
              currentPage * perPage,
              totalCount
            )} of ${count(totalCount)} checks · Page ${currentPage} of ${totalPages}`}
            page={currentPage}
            pages={totalPages}
            onPage={setPage}
            perPage={perPage}
            onPerPage={(size) => {
              setPerPage(size);
              resetPage();
            }}
          />
        )}

        {view === "clients" && !clientChecksLoading && clients.length > 0 && (
          <TableFooter
            summary={`Showing ${(currentClientPage - 1) * perPage + 1}–${Math.min(
              currentClientPage * perPage,
              clients.length
            )} of ${count(clients.length)} clients · Page ${currentClientPage} of ${clientTotalPages}`}
            page={currentClientPage}
            pages={clientTotalPages}
            onPage={setClientPage}
            perPage={perPage}
            onPerPage={(size) => {
              setPerPage(size);
              resetPage();
            }}
          />
        )}
      </div>

      {/* Delete confirm — deleting a record is permanent, so ask once */}
      {pendingDelete && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/50 p-4"
          onClick={cancelDelete}
        >
          <div
            role="alertdialog"
            aria-modal="true"
            aria-label="Delete eligibility check"
            className="w-full max-w-sm rounded-2xl bg-white p-5 text-center shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-rose-50 text-rose-600">
              <Trash2 size={20} />
            </span>
            <h2 className="mt-3 text-base font-bold text-slate-900">Delete this check?</h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">
              {pendingDelete.checkNo ? `${pendingDelete.checkNo} · ` : ""}
              The record for {pendingDelete.name || "Unnamed"} will be deleted permanently — it
              cannot be recovered.
            </p>
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={cancelDelete}
                disabled={deleting}
                className="flex-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void confirmDelete()}
                disabled={deleting}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-rose-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-rose-700 disabled:opacity-60"
              >
                {deleting ? <Loader2 size={13} className="animate-spin" /> : <Trash2 size={13} />}
                {deleting ? "Deleting…" : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bulk Delete Confirmation Modal */}
      {showBulkDeleteConfirm && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/50 p-4"
          onClick={() => !deleting && setShowBulkDeleteConfirm(false)}
        >
          <div
            role="alertdialog"
            aria-modal="true"
            aria-label="Delete selected checks"
            className="w-full max-w-md rounded-2xl bg-white p-6 text-center shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-rose-50 text-rose-600">
              <Trash2 size={24} />
            </span>
            <h2 className="mt-4 text-lg font-bold text-slate-900">
              Delete {selectedIds.size} check{selectedIds.size > 1 ? "s" : ""}?
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              You are about to permanently delete{" "}
              <span className="font-semibold">{selectedIds.size}</span> eligibility check
              {selectedIds.size > 1 ? "s" : ""}. This action cannot be undone.
            </p>
            <div className="mt-6 flex gap-3">
              <button
                type="button"
                onClick={() => setShowBulkDeleteConfirm(false)}
                disabled={deleting}
                className="flex-1 rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleBulkDelete()}
                disabled={deleting}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-rose-700 disabled:opacity-60"
              >
                {deleting ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    Deleting...
                  </>
                ) : (
                  <>
                    <Trash2 size={16} />
                    Delete All
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
};

export default EligibilityChecks;
