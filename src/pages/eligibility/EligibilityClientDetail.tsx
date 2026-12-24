import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, useParams } from "react-router-dom";
import {
  AlertTriangle,
  ArrowLeft,
  BadgeCheck,
  CalendarDays,
  ChevronDown,
  Check,
  Copy,
  Download,
  Loader2,
  Mail,
  Phone,
  RefreshCw,
  Search,
  Users,
  XCircle,
} from "lucide-react";
import AdminLayout from "../../components/layout/AdminLayout";
import { useAuth } from "../../context/AuthContext";
import { getApiErrorMessage } from "../../utils/apiError";
import { initialsOf } from "../../utils/auditFormat";
import {
  formatRupees,
  getEligibilityChecks,
  type EligibilityCheck,
} from "../../api/eligibilityChecks";
import { hasIncomeModel } from "./checkBreakdown";
import {
  checkPath,
  contactKeysOf,
  count,
  dateOnly,
  dateTime,
  groupChecksByClient,
  matchesClientKey,
  percentOf,
} from "./eligibilityUtils";
import { saveEligibilityCsv } from "./eligibilityCsv";
import { Breadcrumb } from "./eligibilityDetailParts";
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
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [menuOpen, setMenuOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  /* The same checks as a table or as a timeline, newest first in both. */
  const [layout, setLayout] = useState<"table" | "timeline">("table");

  useEffect(() => {
    if (!rawKey) {
      setChecks([]);
      setLoading(false);
      return undefined;
    }

    let cancelled = false;
    setLoading(true);

    /*
    A profile can hold more than one phone or email: one check saved a second
    number, the next one a work email. Start at the key in the URL, then search
    each contact of that profile (max 8 searches) until it stops growing.
    */
    const loadProfile = async () => {
      const collected = new Map<string, EligibilityCheck>();
      const tried = new Set<string>();
      const queue = [rawKey];

      const profileOf = () =>
        groupChecksByClient([...collected.values()]).find((candidate) =>
          candidate.checks.some((check) => matchesClientKey(check, rawKey))
        );

      while (queue.length > 0 && tried.size < 8) {
        const needle = (queue.shift() ?? "").trim();
        const token = needle.toLowerCase();
        if (!token || tried.has(token)) continue;
        tried.add(token);

        const list = await getEligibilityChecks({ search: needle, limit: 100 });
        list.checks.forEach((check) => collected.set(check.id, check));

        /* Follow this profile's contacts only, not every result row's. */
        for (const check of profileOf()?.checks ?? []) {
          for (const contact of contactKeysOf(check)) {
            if (!tried.has(contact)) queue.push(contact);
          }
        }
      }

      return profileOf()?.checks ?? [];
    };

    loadProfile()
      .then((found) => {
        if (cancelled) return;
        setChecks(found);
        setError(found.length === 0 ? "No eligibility checks found for this customer." : "");
      })
      .catch((loadError: unknown) => {
        if (cancelled) return;
        setChecks([]);
        setError(getApiErrorMessage(loadError, "Could not load this customer."));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [rawKey, reloadKey]);

  const listPath = `${workspacePath}/eligibility-checks`;
  const client = useMemo(() => groupChecksByClient(checks)[0] ?? null, [checks]);
  /* Another name on the same phone/email — show it, do not hide it. */
  const otherNames = useMemo(() => {
    const primary = (client?.name ?? "").toLowerCase();
    return (client?.names ?? []).filter((name) => name.toLowerCase() !== primary);
  }, [client]);
  const eligible = checks.filter((check) => check.eligible).length;
  const rejected = checks.length - eligible;
  const eligibleRate = Math.round(percentOf(eligible, checks.length));

  /* Best offer = the highest eligible amount; its product/rate label the tile. */
  const bestCheck = checks.reduce<EligibilityCheck | null>(
    (best, check) =>
      check.eligible &&
      check.maxLoanAmount !== null &&
      check.maxLoanAmount > (best?.maxLoanAmount ?? 0)
        ? check
        : best,
    null
  );

  /* The group is sorted newest first. */
  const latest = checks[0] ?? null;

  /* One row per product this client has a check for — no empty product rows. */
  const products = useMemo(() => {
    const rows = new Map<string, { label: string; total: number; eligible: number }>();
    checks.forEach((check) => {
      const row = rows.get(check.productLabel) ?? { label: check.productLabel, total: 0, eligible: 0 };
      rows.set(check.productLabel, row);
      row.total += 1;
      if (check.eligible) row.eligible += 1;
    });

    /* Most checks first, then by name. */
    return [...rows.values()].sort(
      (left, right) => right.total - left.total || left.label.localeCompare(right.label)
    );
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

  /* "Home Loan · 20 Yrs @ 8% p.a." — the line under the best offer. */
  const tenureShort = (months: number | null) =>
    !months || months <= 0 ? "" : months % 12 === 0 ? `${months / 12} Yrs` : `${months} Months`;

  const bestHint = bestCheck
    ? [
        bestCheck.productLabel,
        tenureShort(bestCheck.tenureMonths),
        bestCheck.roi !== null ? `@ ${bestCheck.roi}% p.a.` : "",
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
          <Breadcrumb listPath={listPath} current={`Client: ${client.name || "Unnamed"}`} />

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
                    Customer Profile
                  </span>
                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-600">
                    <Check size={11} strokeWidth={3} /> {checks.length} Checks · {eligibleRate}% Eligible
                  </span>
                  {rejected > 0 && (
                    <span className={`${CHIP} bg-rose-50 text-rose-700 ring-1 ring-rose-200`}>
                      <XCircle size={11} /> {rejected} Not eligible
                    </span>
                  )}
                  {otherNames.length > 0 && (
                    <span
                      title="Another check saved a different name for the same phone or email."
                      className={`${CHIP} bg-amber-50 text-amber-800 ring-1 ring-amber-200`}
                    >
                      <AlertTriangle size={11} /> Also seen as {otherNames.join(", ")}
                    </span>
                  )}
                </div>

                <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                  {client.mobiles.map((mobile) => (
                    <a key={mobile} href={`tel:${mobile}`} className={CONTACT_CHIP}>
                      <Phone size={11} className="text-slate-400" /> {prettyPhone(mobile)}
                    </a>
                  ))}
                  {client.emails.map((email) => (
                    <a key={email} href={`mailto:${email}`} className={`${CONTACT_CHIP} break-all`}>
                      <Mail size={11} className="shrink-0 text-slate-400" /> {email}
                    </a>
                  ))}
                  {client.mobiles.length === 0 && client.emails.length === 0 && (
                    <span className="text-slate-400">No contact saved on these checks</span>
                  )}

                  <span
                    title="Same phone or same email = one profile. Contact details are what the applicant typed; the dashboard does not mark them verified."
                    className="ml-1 text-[10.5px] font-medium text-slate-400"
                  >
                    Grouped by phone or email · email not verified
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
                </Popover>
              </div>
            </div>
          </div>

          {/* KPI strip */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Kpi label="Total Checks" value={count(checks.length)} hint="Calculator runs" />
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

              {/* Filter runs only when a product is picked here. */}
              <div className="relative shrink-0">
                <select
                  value={productFilter ?? "all"}
                  onChange={(event) => {
                    setProductFilter(event.target.value === "all" ? null : event.target.value);
                    setPage(1);
                  }}
                  aria-label="Filter table by product"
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
            </div>

            <div className="flex flex-wrap gap-2">
              {products.map((product) => {
                const active = productFilter === product.label;
                return (
                  <button
                    key={product.label}
                    type="button"
                    onClick={() => {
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
                placeholder="Search check ID, product, name, mobile…"
                aria-label="Search this client's checks"
                className="h-8 w-full rounded-md border border-slate-200 bg-white pr-2.5 pl-8 text-[11.5px] text-slate-700 outline-none focus:border-emerald-400"
              />
            </div>

            <span className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 text-[11px] font-medium text-slate-500">
              <CalendarDays size={12} className="text-slate-400" /> {rangeLabel}
            </span>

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

              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1 rounded-md bg-slate-100 p-0.5">
                  {(
                    [
                      { key: "table", label: "Table" },
                      { key: "timeline", label: "Timeline" },
                    ] as { key: "table" | "timeline"; label: string }[]
                  ).map((option) => (
                    <button
                      key={option.key}
                      type="button"
                      onClick={() => setLayout(option.key)}
                      aria-pressed={layout === option.key}
                      className={`rounded px-2 py-1 text-[10.5px] font-semibold transition ${
                        layout === option.key
                          ? "bg-white text-slate-800 shadow-sm"
                          : "text-slate-500 hover:text-slate-700"
                      }`}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
                <span className="text-[10px] text-slate-400">Latest first</span>
              </div>
            </div>

            <div className={layout === "table" ? "overflow-x-auto" : "hidden"}>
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

            {layout === "timeline" && pageChecks.length > 0 && (
              <ol className="relative space-y-3 px-4 py-4">
                <span
                  className="absolute top-6 bottom-6 left-[26px] w-px bg-slate-200"
                  aria-hidden
                />
                {pageChecks.map((check) => (
                  <li key={check.id} className="relative flex gap-3 pl-0">
                    <span
                      className={`relative z-10 mt-1 flex h-4 w-4 shrink-0 items-center justify-center rounded-full ring-4 ring-white ${
                        check.eligible ? "bg-emerald-500" : "bg-rose-400"
                      }`}
                      aria-hidden
                    />
                    <div className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex rounded-full bg-sky-50 px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap text-sky-700 ring-1 ring-sky-100">
                          {check.productLabel}
                        </span>
                        {check.eligible ? (
                          <span className={`${CHIP} bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200`}>
                            <BadgeCheck size={10} /> Eligible
                          </span>
                        ) : (
                          <span className={`${CHIP} bg-rose-50 text-rose-700 ring-1 ring-rose-200`}>
                            <XCircle size={10} /> Not eligible
                          </span>
                        )}
                        <span className="ml-auto text-[10px] whitespace-nowrap text-slate-400">
                          {dateTime(check.checkedAt)}
                        </span>
                      </div>

                      <p className="mt-1 text-[11px] text-slate-600">
                        <span className="font-mono text-[10.5px] font-semibold text-slate-500">
                          {check.checkNo || check.id.slice(-6)}
                        </span>
                        {hasIncomeModel(check) ? ` · ${formatRupees(check.monthlyIncome)}/mo` : ""}
                        {check.maxLoanAmount !== null ? ` · Up to ${formatRupees(check.maxLoanAmount)}` : ""}
                      </p>

                      {!check.eligible && check.reason && (
                        <p className="mt-0.5 text-[10px] text-slate-400">{check.reason}</p>
                      )}

                      <Link
                        to={checkPath(workspacePath, check.id)}
                        className="mt-1.5 inline-flex items-center gap-1 text-[10.5px] font-semibold text-emerald-700 hover:underline"
                      >
                        View details
                      </Link>
                    </div>
                  </li>
                ))}
              </ol>
            )}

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
