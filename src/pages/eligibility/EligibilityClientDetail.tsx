import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  BadgeCheck,
  CalendarDays,
  ChevronDown,
  ClipboardList,
  Check,
  Copy,
  Download,
  Loader2,
  Mail,
  Phone,
  RefreshCw,
  Search,
  Users,
  X,
  XCircle,
} from "lucide-react";
import AdminLayout from "../../components/layout/AdminLayout";
import { useAuth } from "../../context/AuthContext";
import { getApiErrorMessage } from "../../utils/apiError";
import {
  formatRupees,
  getEligibilityChecks,
  type EligibilityCheck,
} from "../../api/eligibilityChecks";
import { hasIncomeModel } from "./checkBreakdown";
import {
  checkPath,
  count,
  dateOnly,
  dateTime,
  groupChecksByClient,
  initialsOf,
  percentOf,
} from "./eligibilityUtils";
import { saveEligibilityCsv } from "./eligibilityCsv";
import { Popover } from "./components/EligibilityUi";

/*
==========================================
Client eligibility profile — /eligibility-checks/client/:key

`/key` is the same client key that groups the list: mobile, otherwise email,
otherwise name. This used to be a modal; it is its own page now, because this
is where an admin sees one person's checks together — which product they were
eligible for, how much they got, and when they last checked.

Header → four KPIs → product coverage pills (click to filter) → table.
Every row goes straight to that check's detail page.
==========================================
*/

const CARD = "rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]";

const KPI_LABEL = "text-[9.5px] font-bold uppercase tracking-[0.1em] text-slate-400";
const CHIP = "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold";
const CONTACT_CHIP =
  "inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2 py-1 text-[10.5px] font-medium text-slate-600 transition hover:border-slate-300 hover:text-slate-900";

/** A saved mobile as "+91 98765 43210". Other formats stay as they are. */
const prettyPhone = (value: string) => {
  const digits = value.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) {
    return `+91 ${digits.slice(2, 7)} ${digits.slice(7)}`;
  }
  if (digits.length === 10) return `+91 ${digits.slice(0, 5)} ${digits.slice(5)}`;
  return value;
};

type ResultTab = "all" | "yes" | "no";

/** Decorative trend line in the Total Checks tile — no figures are read from it. */
const KpiSpark = () => (
  <svg width="64" height="34" viewBox="0 0 64 34" aria-hidden className="shrink-0">
    <polygon points="0,34 0,26 9,22 18,25 27,17 36,19 45,10 54,13 64,7 64,34" fill="rgba(16,185,129,0.12)" />
    <polyline
      points="0,26 9,22 18,25 27,17 36,19 45,10 54,13 64,7"
      fill="none"
      stroke="#10b981"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

/** Eligible-rate ring — the same geometry as the list page, sized for a KPI tile. */
const KpiRing = ({ pct }: { pct: number }) => {
  const size = 38;
  const stroke = 5;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      className="shrink-0 -rotate-90"
      role="img"
      aria-label={`${pct}% eligible`}
    >
      <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="#d1fae5" strokeWidth={stroke} />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke="#10b981"
        strokeWidth={stroke}
        strokeLinecap="butt"
        strokeDasharray={`${circumference * Math.min(1, pct / 100)} ${circumference}`}
      />
    </svg>
  );
};

const Kpi = ({
  label,
  value,
  hint,
  children,
}: {
  label: string;
  value: string;
  hint: string;
  children?: ReactNode;
}) => (
  <div className={`${CARD} flex items-start justify-between gap-3 px-4 py-3.5`}>
    <div className="min-w-0">
      <p className={KPI_LABEL}>{label}</p>
      <p className="mt-1.5 truncate text-[21px] font-bold leading-none tracking-tight text-slate-900 tabular-nums">
        {value}
      </p>
      <p className="mt-1.5 text-[10px] leading-snug text-slate-400">{hint}</p>
    </div>
    {children}
  </div>
);

/** Row action: copy the check number (the row already opens the detail page). */
const CopyIdButton = ({ check }: { check: EligibilityCheck }) => {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(check.checkNo || check.id);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      /* Clipboard can be blocked — the ID is already visible in the row. */
    }
  };

  return (
    <button
      type="button"
      onClick={() => void copy()}
      title={copied ? "Copied" : "Copy check ID"}
      aria-label={`Copy ${check.checkNo || check.name} check ID`}
      className="rounded-md p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
    >
      {copied ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
    </button>
  );
};

const EligibilityClientDetail = () => {
  const { key = "" } = useParams<{ key: string }>();
  const { workspacePath } = useAuth();

  /* React Router already decodes the param, but handle manually built links too. */
  const rawKey = useMemo(() => {
    try {
      return decodeURIComponent(key).trim();
    } catch {
      return key.trim();
    }
  }, [key]);

  const [checks, setChecks] = useState<EligibilityCheck[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  /* Toolbar: result tabs, free-text search and the product pill filter. */
  const [tab, setTab] = useState<ResultTab>("all");
  const [search, setSearch] = useState("");
  const [productFilter, setProductFilter] = useState<string | null>(null);
  const [filterByProduct, setFilterByProduct] = useState(false);
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [menuOpen, setMenuOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!rawKey) {
      setChecks([]);
      setLoading(false);
      return undefined;
    }

    let cancelled = false;
    setLoading(true);

    const matches = (check: EligibilityCheck) => {
      const mobile = check.mobile.trim();
      const email = check.email.trim().toLowerCase();
      const name = check.name.trim().toLowerCase();
      const needle = rawKey.toLowerCase();
      /* Group key = mobile || email || name — so match on all three. */
      return mobile === rawKey || email === needle || (!mobile && !email && name === needle);
    };

    getEligibilityChecks({ search: rawKey, limit: 100 })
      .then((list) => {
        if (cancelled) return;
        const found = list.checks.filter(matches);
        setChecks(found);
        setError(found.length === 0 ? "No eligibility checks found for this client." : "");
      })
      .catch((loadError: unknown) => {
        if (cancelled) return;
        setChecks([]);
        setError(getApiErrorMessage(loadError, "Could not load this client."));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [rawKey, reloadKey]);

  const listPath = `${workspacePath}/eligibility-checks`;
  const [client] = groupChecksByClient(checks);
  const eligible = checks.filter((check) => check.eligible).length;
  const rejected = checks.length - eligible;
  const eligibleRate = Math.round(percentOf(eligible, checks.length));

  /* Best offer = the highest eligible amount; its product/rate label the tile. */
  const bestCheck = checks.reduce<EligibilityCheck | null>((best, check) => {
    if (!check.eligible || check.maxLoanAmount === null) return best;
    return !best || best.maxLoanAmount === null || check.maxLoanAmount > best.maxLoanAmount
      ? check
      : best;
  }, null);

  const latest = checks.reduce<EligibilityCheck | null>(
    (last, check) =>
      check.checkedAt && (!last || new Date(check.checkedAt) > new Date(last.checkedAt ?? 0))
        ? check
        : last,
    null
  );

  const products = useMemo(() => {
    const map = new Map<string, { label: string; total: number; eligible: number }>();
    checks.forEach((check) => {
      const row = map.get(check.product) ?? { label: check.productLabel, total: 0, eligible: 0 };
      row.total += 1;
      if (check.eligible) row.eligible += 1;
      map.set(check.product, row);
    });
    return [...map.values()].sort((left, right) => right.total - left.total);
  }, [checks]);

  /* Earliest → latest check, the range the table covers. */
  const rangeLabel = useMemo(() => {
    const dates = checks
      .map((check) => check.checkedAt)
      .filter((value): value is string => Boolean(value))
      .sort();
    if (dates.length === 0) return "No activity";
    return `${dateOnly(dates[0])} - ${dateOnly(dates[dates.length - 1])}`;
  }, [checks]);

  const visibleChecks = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return checks.filter((check) => {
      if (tab === "yes" && !check.eligible) return false;
      if (tab === "no" && check.eligible) return false;
      if (productFilter && check.productLabel !== productFilter) return false;
      if (!needle) return true;
      return [check.checkNo, check.productLabel, check.name, check.mobile, check.email]
        .join(" ")
        .toLowerCase()
        .includes(needle);
    });
  }, [checks, tab, productFilter, search]);

  /* Table paging — 10 rows by default, like the reference. */
  const totalPages = Math.max(1, Math.ceil(visibleChecks.length / perPage));
  const currentPage = Math.min(page, totalPages);
  const pageChecks = visibleChecks.slice(
    (currentPage - 1) * perPage,
    currentPage * perPage
  );
  const firstRow = visibleChecks.length === 0 ? 0 : (currentPage - 1) * perPage + 1;
  const lastRow = Math.min(currentPage * perPage, visibleChecks.length);
  const pageNumbers = Array.from(
    { length: Math.min(5, totalPages) },
    (_, index) => Math.max(1, Math.min(currentPage - 2, totalPages - 4)) + index
  );

  /* How this record's client was matched to the group key. */
  const matchLabel =
    client && client.mobile && rawKey === client.mobile
      ? "Same Mobile"
      : client && client.emails.some((email) => email.toLowerCase() === rawKey.toLowerCase())
        ? "Same Email"
        : "Same Name";

  const copyKey = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      /* Clipboard can be blocked — the value is on screen. */
    }
    setMenuOpen(false);
  };

  /* "Home Loan · 20 Yrs @ 8.0% p.a." — the line under the best offer. */
  const tenureShort = (months: number | null) => {
    if (!months || months <= 0) return null;
    return months % 12 === 0 ? `${months / 12} Yrs` : `${months} Months`;
  };

  const bestHint = bestCheck
    ? [
        bestCheck.productLabel,
        [
          tenureShort(bestCheck.tenureMonths),
          bestCheck.roi !== null ? `@ ${bestCheck.roi}% p.a.` : null,
        ]
          .filter(Boolean)
          .join(" "),
      ]
        .filter(Boolean)
        .join(" · ")
    : "No eligible offer yet";

  const lastTime = latest?.checkedAt
    ? (dateTime(latest.checkedAt).split(",")[1]?.trim() ?? "").toUpperCase()
    : "";

  return (
    <AdminLayout>
      {loading && checks.length === 0 && (
        <div className="flex items-center justify-center gap-2 py-20 text-sm text-slate-400">
          <Loader2 size={17} className="animate-spin" /> Loading client…
        </div>
      )}

      {!loading && error && (
        <div className={`${CARD} px-5 py-12 text-center`}>
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
            <Users size={22} />
          </span>
          <p className="mt-2 text-sm font-semibold text-slate-700">{error}</p>
          <p className="mt-1 text-xs text-slate-400">Client key: {rawKey || "—"}</p>
          <Link
            to={listPath}
            className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
          >
            <ArrowLeft size={12} /> Back to all checks
          </Link>
        </div>
      )}

      {client && (
        <div className="space-y-3.5">
          {/* Identity + match clarity + primary actions */}
          <div className={`${CARD} flex flex-wrap items-start justify-between gap-4 px-5 py-4`}>
            <div className="flex min-w-0 items-start gap-3.5">
              <span
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-indigo-600 text-[15px] font-bold text-white"
                aria-hidden
              >
                {initialsOf(client.name)}
              </span>

              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="truncate text-[17px] font-bold tracking-tight text-slate-900">
                    {client.name || "Unnamed"}
                  </h1>
                  <span className="text-[9px] font-bold uppercase tracking-[0.14em] text-slate-400">
                    Eligibility Client
                  </span>
                  <span className={`${CHIP} border border-slate-200 bg-white text-slate-600`}>
                    <span className="flex h-3 w-3 items-center justify-center rounded-full bg-emerald-500 text-white">
                      <Check size={8} strokeWidth={3.5} />
                    </span>
                    Verified Profile
                  </span>
                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-600">
                    <Check size={11} strokeWidth={3} /> {checks.length} Checks · {eligibleRate}% Eligible
                  </span>
                  {rejected > 0 && (
                    <span className={`${CHIP} bg-rose-50 text-rose-700 ring-1 ring-rose-200`}>
                      <XCircle size={11} /> {rejected} Not eligible
                    </span>
                  )}
                </div>

                <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                  {client.mobile && (
                    <a href={`tel:${client.mobile}`} className={CONTACT_CHIP}>
                      <Phone size={11} className="text-slate-400" /> {prettyPhone(client.mobile)}
                    </a>
                  )}
                  {client.emails.map((email) => (
                    <a key={email} href={`mailto:${email}`} className={`${CONTACT_CHIP} break-all`}>
                      <Mail size={11} className="shrink-0 text-slate-400" /> {email}
                    </a>
                  ))}
                  {!client.mobile && client.emails.length === 0 && (
                    <span className="text-slate-400">No contact saved on these checks</span>
                  )}

                  <span
                    title="Checks are grouped by mobile number, or by email when no mobile is saved."
                    className="ml-1 text-[10.5px] font-medium text-slate-400"
                  >
                    Primary · Match: {matchLabel}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Link
                to={listPath}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-[11.5px] font-semibold text-slate-600 transition hover:bg-slate-50"
              >
                <ArrowLeft size={12} /> Back to Checks
              </Link>
              <button
                type="button"
                onClick={() => saveEligibilityCsv(checks)}
                disabled={checks.length === 0}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-[11.5px] font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
              >
                <Download size={12} /> Download Client Report
              </button>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setMenuOpen((value) => !value)}
                  aria-expanded={menuOpen}
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 text-[11.5px] font-semibold text-slate-600 transition hover:bg-slate-50"
                >
                  Actions <ChevronDown size={12} className="text-slate-400" />
                </button>

                <Popover open={menuOpen} onClose={() => setMenuOpen(false)} className="right-0 w-52 p-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setReloadKey((value) => value + 1);
                      setMenuOpen(false);
                    }}
                    disabled={loading}
                    className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[11.5px] font-medium text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
                  >
                    <RefreshCw size={12} className={loading ? "animate-spin" : "text-slate-400"} /> Refresh
                  </button>
                  <button
                    type="button"
                    onClick={() => void copyKey(client.mobile || client.key)}
                    className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[11.5px] font-medium text-slate-600 transition hover:bg-slate-50"
                  >
                    <Copy size={12} className="text-slate-400" />
                    {copied ? "Copied" : "Copy mobile / client key"}
                  </button>
                  <Link
                    to={listPath}
                    className="flex items-center gap-2 rounded-md px-2 py-1.5 text-[11.5px] font-medium text-slate-600 transition hover:bg-slate-50"
                  >
                    <ClipboardList size={12} className="text-slate-400" /> All eligibility checks
                  </Link>
                </Popover>
              </div>
            </div>
          </div>

          {/* KPI strip */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Kpi label="Total Checks" value={count(checks.length)} hint="Calculator runs">
              <KpiSpark />
            </Kpi>
            <Kpi
              label="Eligibility Rate"
              value={`${eligibleRate}%`}
              hint={`${eligible} of ${checks.length} passed`}
            >
              <KpiRing pct={eligibleRate} />
            </Kpi>
            <Kpi
              label="Best Indicative Offer"
              value={bestCheck ? formatRupees(bestCheck.maxLoanAmount) : "—"}
              hint={bestHint}
            />
            <Kpi
              label="Last Check"
              value={latest?.checkedAt ? dateOnly(latest.checkedAt) : "—"}
              hint={
                latest
                  ? [lastTime, latest.productLabel].filter(Boolean).join(" · ")
                  : "No activity"
              }
            >
              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[9px] font-semibold text-slate-500">
                Latest
              </span>
            </Kpi>
          </div>

          {/* Product coverage — click a pill to filter the table below */}
          <section className={`${CARD} px-4 py-3.5`}>
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-[13px] font-semibold text-slate-800">
                Product Coverage{" "}
                <span className="font-normal text-slate-400">
                  ({products.length} Product{products.length === 1 ? "" : "s"} Tried)
                </span>
              </h2>
              <div className="flex items-center gap-3">
                {filterByProduct && productFilter && (
                  <button
                    type="button"
                    onClick={() => setProductFilter(null)}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-slate-700"
                  >
                    <X size={11} /> Clear filter
                  </button>
                )}

                <button
                  type="button"
                  role="switch"
                  aria-checked={filterByProduct}
                  onClick={() => {
                    const next = !filterByProduct;
                    setFilterByProduct(next);
                    if (!next) setProductFilter(null);
                    setPage(1);
                  }}
                  className="inline-flex items-center gap-2 text-[10.5px] font-medium text-slate-500"
                >
                  <span
                    className={`relative h-3.5 w-6 rounded-full transition ${
                      filterByProduct ? "bg-emerald-500" : "bg-slate-300"
                    }`}
                  >
                    <span
                      className={`absolute top-0.5 h-2.5 w-2.5 rounded-full bg-white transition-all ${
                        filterByProduct ? "left-3" : "left-0.5"
                      }`}
                    />
                  </span>
                  Filter table by product
                </button>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {products.map((product) => {
                const active = filterByProduct && productFilter === product.label;
                return (
                  <button
                    key={product.label}
                    type="button"
                    onClick={() => {
                      setFilterByProduct(true);
                      setProductFilter(active ? null : product.label);
                      setPage(1);
                    }}
                    aria-pressed={active}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10.5px] font-semibold transition ${
                      product.eligible === 0
                        ? "border-transparent bg-rose-50 text-rose-700 hover:bg-rose-100"
                        : active
                          ? "border-emerald-600 bg-emerald-600 text-white"
                          : "border-transparent bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        product.eligible > 0 ? "bg-emerald-500" : "bg-rose-400"
                      }`}
                    />
                    {product.label}: {product.eligible}/{product.total} passed
                  </button>
                );
              })}
            </div>
          </section>

          {/* Toolbar: result tabs, search, range, export */}
          <div className={`${CARD} flex flex-wrap items-center gap-2 px-3 py-2`}>
            <div className="flex shrink-0 flex-wrap items-center gap-1">
              {(
                [
                  { key: "all", label: "All Checks", total: checks.length },
                  { key: "yes", label: "Passed", total: eligible },
                  { key: "no", label: "Failed / Rejected", total: rejected },
                ] as { key: ResultTab; label: string; total: number }[]
              ).map((option) => (
                <button
                  key={option.key}
                  type="button"
                  onClick={() => {
                    setTab(option.key);
                    setPage(1);
                  }}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-[11.5px] font-semibold transition ${
                    tab === option.key
                      ? "bg-slate-100 text-slate-900"
                      : "text-slate-500 hover:bg-slate-50 hover:text-slate-700"
                  }`}
                >
                  {option.label}
                  <span className="font-normal text-slate-400 tabular-nums">
                    ({count(option.total)})
                  </span>
                </button>
              ))}
            </div>

            <div className="relative ml-auto min-w-[170px] flex-1 sm:max-w-[260px]">
              <Search
                size={12}
                className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-slate-400"
              />
              <input
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(1);
                }}
                placeholder="Search check ID, product, amount…"
                aria-label="Search this client's checks"
                className="h-8 w-full rounded-md border border-slate-200 bg-white pr-2.5 pl-8 text-[11.5px] text-slate-700 outline-none focus:border-emerald-400"
              />
            </div>

            <span className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 text-[11px] font-medium text-slate-500">
              <CalendarDays size={12} className="text-slate-400" /> {rangeLabel}
            </span>

            <div className="relative shrink-0">
              <select
                value={productFilter ?? "all"}
                onChange={(event) => {
                  setProductFilter(event.target.value === "all" ? null : event.target.value);
                  setFilterByProduct(event.target.value !== "all");
                  setPage(1);
                }}
                aria-label="Filter by product"
                className="h-8 appearance-none rounded-md border border-slate-200 bg-white pr-7 pl-2.5 text-[11px] font-medium text-slate-600 outline-none focus:border-emerald-400"
              >
                <option value="all">Product: All</option>
                {products.map((product) => (
                  <option key={product.label} value={product.label}>
                    {product.label}
                  </option>
                ))}
              </select>
              <ChevronDown
                size={11}
                className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 text-slate-400"
              />
            </div>

            <button
              type="button"
              onClick={() => saveEligibilityCsv(visibleChecks)}
              disabled={visibleChecks.length === 0}
              className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 text-[11px] font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
            >
              <Download size={12} /> Export CSV
            </button>
          </div>

          {/* All checks */}
          <section className={`overflow-hidden ${CARD}`}>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3">
              <h2 className="text-[13px] font-semibold text-slate-800">
                All Eligibility Checks
                <span className="ml-1.5 font-normal text-slate-400">({visibleChecks.length})</span>
              </h2>
              <span className="text-[10px] text-slate-400">Latest first</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[940px] text-[11.5px]">
                <thead>
                  <tr className="border-b border-slate-100 bg-[#f8fafc] text-left text-[9.5px] font-bold uppercase tracking-[0.06em] text-slate-500">
                    <th className="px-4 py-2.5">Check ID &amp; Date</th>
                    <th className="px-3 py-2.5">Product</th>
                    <th className="px-3 py-2.5">Income &amp; EMIs</th>
                    <th className="px-3 py-2.5">Status</th>
                    <th className="px-3 py-2.5">Max Loan Offer</th>
                    <th className="px-3 py-2.5">Pricing &amp; Tenure</th>
                    <th className="px-4 py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pageChecks.map((check) => {
                    const href = checkPath(workspacePath, check.id);
                    const income = hasIncomeModel(check);

                    return (
                      <tr key={check.id} className="transition hover:bg-slate-50/70">
                        <td className="px-4 py-2.5">
                          <span className="block font-mono text-[10.5px] font-semibold text-slate-700">
                            {check.checkNo || check.id.slice(-6)}
                          </span>
                          <span className="block text-[10px] text-slate-400">
                            {dateOnly(check.checkedAt)} ·{" "}
                            {dateTime(check.checkedAt).split(",")[1]?.trim() ?? "—"}
                          </span>
                        </td>
                        <td className="px-3 py-2.5">
                          <span className="inline-flex rounded-full bg-sky-50 px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap text-sky-700 ring-1 ring-sky-100">
                            {check.productLabel}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-[10.5px]">
                          <p className="font-semibold text-slate-700">
                            {income
                              ? `${formatRupees(check.monthlyIncome)}/mo`
                              : (check.binding ?? "Indicative limit")}
                          </p>
                          <p className="text-slate-400">
                            {income
                              ? `Net: ${formatRupees(check.netIncome)}`
                              : "Turnover / asset based"}
                          </p>
                        </td>
                        <td className="px-3 py-2.5">
                          {check.eligible ? (
                            <span className={`${CHIP} bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200`}>
                              <BadgeCheck size={10} /> Eligible
                            </span>
                          ) : (
                            <span className={`${CHIP} bg-rose-50 text-rose-700 ring-1 ring-rose-200`}>
                              <XCircle size={10} /> Not eligible
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap">
                          <p className="text-[11px] font-bold text-slate-900 tabular-nums">
                            {check.eligible ? formatRupees(check.maxLoanAmount) : "—"}
                          </p>
                          {check.monthlyEmi !== null && (
                            <p className="text-[9.5px] text-slate-400">
                              EMI: {formatRupees(check.monthlyEmi)}/month
                            </p>
                          )}
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap">
                          {check.roi === null ? (
                            <span className="text-[10.5px] font-medium text-amber-700">
                              Rate on request
                            </span>
                          ) : (
                            <span className="text-[10.5px] text-slate-600">
                              {check.roi}% p.a.
                              {check.tenureMonths ? ` · ${check.tenureMonths} mo` : ""}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="flex items-center justify-end gap-1">
                            <Link
                              to={href}
                              className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-[10px] font-semibold text-slate-600 transition hover:border-emerald-300 hover:text-emerald-700"
                            >
                              View Details
                            </Link>
                            <CopyIdButton check={check} />
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {visibleChecks.length === 0 && (
              <p className="px-5 py-10 text-center text-xs text-slate-400">
                No checks match these filters.
              </p>
            )}

            {visibleChecks.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-4 py-2.5 text-[10.5px] text-slate-500">
                <span>
                  Showing {firstRow}–{lastRow} of {count(visibleChecks.length)} checks
                </span>

                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setPage(Math.max(1, currentPage - 1))}
                      disabled={currentPage <= 1}
                      className="inline-flex h-7 items-center rounded-md border border-slate-200 bg-white px-2 text-[10.5px] font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-40"
                    >
                      Prev
                    </button>
                    {pageNumbers.map((number) => (
                      <button
                        key={number}
                        type="button"
                        onClick={() => setPage(number)}
                        aria-current={number === currentPage ? "page" : undefined}
                        className={`inline-flex h-7 w-7 items-center justify-center rounded-md border text-[10.5px] font-semibold transition ${
                          number === currentPage
                            ? "border-slate-900 bg-slate-900 text-white"
                            : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                        }`}
                      >
                        {number}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setPage(Math.min(totalPages, currentPage + 1))}
                      disabled={currentPage >= totalPages}
                      className="inline-flex h-7 items-center rounded-md border border-slate-200 bg-white px-2 text-[10.5px] font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-40"
                    >
                      Next
                    </button>
                  </div>

                  <select
                    value={perPage}
                    onChange={(event) => {
                      setPerPage(Number(event.target.value));
                      setPage(1);
                    }}
                    aria-label="Rows per page"
                    className="h-7 rounded-md border border-slate-200 bg-white px-1.5 text-[10.5px] font-medium text-slate-600 outline-none focus:border-emerald-400"
                  >
                    {[10, 20, 50, 100].map((size) => (
                      <option key={size} value={size}>
                        {size} / page
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}
          </section>
        </div>
      )}
    </AdminLayout>
  );
};

export default EligibilityClientDetail;
