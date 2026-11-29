import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowUpRight,
  BadgeCheck,
  CalendarClock,
  ClipboardList,
  Info,
  Loader2,
  Mail,
  Phone,
  RefreshCw,
  Users,
  Wallet,
  XCircle,
} from "lucide-react";
import AdminLayout from "../../components/layout/AdminLayout";
import { useAuth } from "../../context/AuthContext";
import { getApiErrorMessage } from "../../utils/apiError";
import {
  formatRupees,
  getEligibilityCheck,
  getEligibilityChecks,
  type EligibilityCheck,
} from "../../api/eligibilityChecks";
import {
  BRAND,
  checkPath,
  cityLabel,
  clientKeyOf,
  clientPath,
  dateTime,
  initialsOf,
  percentOf,
  propertyCapOf,
  propertyLtvBasis,
  reasonCodeLabel,
} from "./eligibilityUtils";

/*
==========================================
Eligibility check detail — /eligibility-checks/:checkId

Pehle ye sab ek popup me thha: list par click karte hi modal khulta tha aur
poora calculation usi ke andar scroll hota tha. Ab poora record apne page par
hai — link share ho sakta hai, browser back kaam karta hai, aur print/zoom par
kuch cut nahi hota.

Page ka order wahi hai jo admin poochta hai:
  1. Kaun tha (applicant) aur kya result aaya
  2. Kaise nikla (income → FOIR → caps → amount)
  3. Usi client ke baaki checks
==========================================
*/

const Metric = ({
  label,
  value,
  hint,
  tone = "text-slate-800",
}: {
  label: string;
  value: string;
  hint?: string;
  tone?: string;
}) => (
  <div className="rounded-xl border border-white/70 bg-white/80 px-3.5 py-2.5 backdrop-blur">
    <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">{label}</p>
    <p className={`mt-1 text-base font-bold leading-tight tabular-nums ${tone}`}>{value}</p>
    {hint && <p className="mt-0.5 text-[10px] leading-snug text-slate-400">{hint}</p>}
  </div>
);

const Field = ({ label, value, hint }: { label: string; value: string; hint?: string }) => (
  <div>
    <dt className="text-[10px] font-bold uppercase tracking-wide text-slate-400">{label}</dt>
    <dd className="mt-1 break-words text-sm font-semibold text-slate-700">{value}</dd>
    {hint && <p className="mt-0.5 text-[10px] leading-snug text-slate-400">{hint}</p>}
  </div>
);

const Section = ({
  title,
  subtitle,
  children,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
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

const EligibilityCheckDetail = () => {
  const { checkId = "" } = useParams<{ checkId: string }>();
  const { workspacePath } = useAuth();

  const [check, setCheck] = useState<EligibilityCheck | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [history, setHistory] = useState<EligibilityCheck[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  useEffect(() => {
    if (!checkId) return undefined;
    let cancelled = false;
    setLoading(true);

    getEligibilityCheck(checkId)
      .then((fresh) => {
        if (cancelled) return;
        if (!fresh.id) {
          setCheck(null);
          setError("This eligibility check was not found. It may have been deleted.");
          return;
        }
        setCheck(fresh);
        setError("");
      })
      .catch((loadError: unknown) => {
        if (cancelled) return;
        setCheck(null);
        setError(getApiErrorMessage(loadError, "Could not load this eligibility check."));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [checkId, reloadKey]);

  /* Same mobile / email ke baaki checks — client ka poora calculator history. */
  useEffect(() => {
    const mobile = check?.mobile.trim() ?? "";
    const email = check?.email.trim().toLowerCase() ?? "";
    if (!mobile && !email) {
      setHistory([]);
      return undefined;
    }

    let cancelled = false;
    setHistoryLoading(true);

    getEligibilityChecks({ search: mobile || email, limit: 100 })
      .then((list) => {
        if (cancelled) return;
        setHistory(
          list.checks.filter(
            (row) =>
              (mobile && row.mobile.trim() === mobile) ||
              (email && row.email.trim().toLowerCase() === email)
          )
        );
      })
      .catch(() => {
        if (!cancelled) setHistory([]);
      })
      .finally(() => {
        if (!cancelled) setHistoryLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [check?.mobile, check?.email]);

  const listPath = `${workspacePath}/eligibility-checks`;
  const otherChecks = history.filter((row) => row.id !== check?.id);
  const maxCap = check?.caps.reduce((max, cap) => Math.max(max, cap.value), 0) ?? 0;

  /*
  Har product ek hi tarah calculate nahi hota: term / commercial apni income aur
  FOIR par chalte hain, project loan sirf cost − promoter funds aur DSCR par,
  gold sirf value × LTV par. Jo field record me hai hi nahi use "₹0" dikhana
  galat tasveer deta tha — isliye steps product-wise bante hain.
  */
  const hasIncomeModel =
    (check?.monthlyIncome ?? 0) > 0 ||
    (check?.existingEmi ?? 0) > 0 ||
    (check?.maxEmi ?? 0) > 0 ||
    (check?.foirIncome ?? 0) > 0;

  const capHints: Record<string, string> = {
    cost: "Project cost minus promoter contribution",
    asset: "Property value × sanctioned LTV",
    dscr: "Sized from the rent / cash flow at a 1.25× DSCR",
    foir: "Income × FOIR, less the EMIs already running",
  };

  const calculationSteps: { label: string; value: string; hint?: string }[] = [];
  if (check) {
    if (hasIncomeModel) {
      calculationSteps.push({
        label: "Monthly income",
        value: formatRupees(check.monthlyIncome),
        hint:
          check.annualIncome > 0
            ? `Annual ${formatRupees(check.annualIncome)}`
            : "Income declared in the calculator",
      });
      if (check.property && check.property.rentCounted > 0) {
        calculationSteps.push({
          label: "Rental income (75%)",
          value: `+${formatRupees(check.property.rentCounted)}`,
          hint: `Rent ${formatRupees(check.property.monthlyRent)} ka 75%`,
        });
      }
      if (check.existingEmi > 0) {
        calculationSteps.push({
          label: "Existing EMI",
          value: formatRupees(check.existingEmi),
          hint: "Loans already running",
        });
      }
      if (check.monthlyIncome > 0) {
        calculationSteps.push({
          label: "Income after EMI",
          value: formatRupees(check.netIncome),
          hint: "Take-home left for a new EMI",
        });
      }
      if (check.foirPercent !== null) {
        calculationSteps.push({
          label: "FOIR applied",
          value: `${check.foirPercent}%`,
          hint: `On ${formatRupees(check.foirIncome)} counted income`,
        });
      }
      if (check.maxEmi > 0) {
        calculationSteps.push({
          label: "Max EMI allowed",
          value: formatRupees(check.maxEmi),
          hint: "FOIR income × FOIR %",
        });
      }
      if (check.emiHeadroom > 0) {
        calculationSteps.push({
          label: "EMI headroom",
          value: formatRupees(check.emiHeadroom),
          hint: "Max EMI − existing EMI",
        });
      }
    } else {
      /* Income-based model nahi hai — caps hi poora calculation hain. */
      for (const cap of check.caps) {
        calculationSteps.push({
          label: cap.label,
          value: formatRupees(cap.value),
          hint: capHints[cap.key],
        });
      }
    }

    calculationSteps.push({
      label: hasIncomeModel ? "Loan sanctioned capacity" : "Indicative amount",
      value: formatRupees(check.maxLoanAmount),
      hint:
        check.tenureMonths && check.roi !== null
          ? `${check.tenureMonths} months @ ${check.roi}% p.a.`
          : "After all caps",
    });
  }

  return (
    <AdminLayout>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Link
          to={listPath}
          className="inline-flex items-center gap-2 text-sm text-slate-500 transition hover:text-slate-800"
        >
          <ArrowLeft size={16} /> Eligibility checks
        </Link>

        <button
          type="button"
          onClick={() => setReloadKey((key) => key + 1)}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw size={14} className={loading ? "animate-spin" : ""} /> Refresh
        </button>
      </div>

      {loading && !check && (
        <div className="flex items-center justify-center gap-2 py-20 text-sm text-slate-400">
          <Loader2 size={17} className="animate-spin" /> Loading check…
        </div>
      )}

      {error && !check && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-5 py-10 text-center" role="alert">
          <XCircle size={22} className="mx-auto text-rose-400" />
          <p className="mt-2 text-sm font-semibold text-rose-700">{error}</p>
          <Link to={listPath} className="mt-2 inline-block text-xs font-semibold text-rose-700 underline">
            Back to all checks
          </Link>
        </div>
      )}

      {check && (
        <div className="space-y-4">
          {/* Applicant header */}
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-4 px-5 py-4">
              <div className="flex min-w-0 items-start gap-3.5">
                <span
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-base font-extrabold text-white shadow-sm"
                  style={{ background: BRAND }}
                  aria-hidden
                >
                  {initialsOf(check.name)}
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="truncate text-lg font-bold text-slate-900">
                      {check.name || "Unnamed applicant"}
                    </h1>
                    <span className="rounded-full bg-[rgba(6,106,156,0.08)] px-2 py-0.5 text-[11px] font-semibold text-[rgb(6,106,156)]">
                      {check.productLabel}
                    </span>
                    {check.eligible ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700 ring-1 ring-emerald-200">
                        <BadgeCheck size={12} /> Eligible
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-bold text-rose-700 ring-1 ring-rose-200">
                        <XCircle size={12} /> Not eligible
                      </span>
                    )}
                  </div>
                  <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                    <span className="font-mono text-[11px] text-slate-500">
                      {check.checkNo || check.id}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <CalendarClock size={11} className="text-slate-400" />
                      {dateTime(check.checkedAt)}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Info size={11} className="text-slate-400" />
                      {check.source || "website"}
                    </span>
                  </p>
                  <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                    {check.mobile && (
                      <a
                        href={`tel:${check.mobile}`}
                        className="inline-flex items-center gap-1 text-slate-700 hover:text-[rgb(6,106,156)]"
                      >
                        <Phone size={11} className="text-slate-400" /> {check.mobile}
                      </a>
                    )}
                    {check.email && (
                      <a
                        href={`mailto:${check.email}`}
                        className="inline-flex items-center gap-1 break-all text-slate-700 hover:text-[rgb(6,106,156)]"
                      >
                        <Mail size={11} className="text-slate-400" /> {check.email}
                      </a>
                    )}
                  </p>
                </div>
              </div>

              <Link
                to={clientPath(workspacePath, clientKeyOf(check))}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 transition hover:border-[rgb(6,106,156)] hover:text-[rgb(6,106,156)]"
              >
                <Users size={13} /> Client profile ({history.length})
                <ArrowUpRight size={12} />
              </Link>
            </div>
          </div>

          {/* Result + pricing */}
          <div className="grid gap-4 lg:grid-cols-3">
            <section
              className={`relative overflow-hidden rounded-2xl border p-5 shadow-sm lg:col-span-2 ${
                check.eligible
                  ? "border-emerald-200 bg-emerald-50/50"
                  : "border-rose-200 bg-rose-50/50"
              }`}
            >
              <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500">
                {check.eligible ? "Eligible up to" : "Why it stopped"}
              </p>
              <p
                className={`mt-1 text-3xl font-bold tracking-tight tabular-nums ${
                  check.eligible ? "text-emerald-800" : "text-rose-800"
                }`}
              >
                {check.eligible ? formatRupees(check.maxLoanAmount) : check.reason || "Not eligible"}
              </p>
              <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-slate-600">
                {check.message ||
                  (check.eligible
                    ? `Up to ${formatRupees(check.maxLoanAmount)} for ${check.tenureMonths ?? "—"} months at ${check.roi ?? "—"}% p.a.`
                    : "No message was stored for this check.")}
              </p>

              {check.reasonCode && (
                <span className="mt-2 inline-flex rounded-md bg-white px-2 py-1 font-mono text-[10px] font-semibold uppercase tracking-wide text-rose-700 ring-1 ring-rose-200">
                  {reasonCodeLabel(check.reasonCode)}
                </span>
              )}

              {check.suggestions.length > 0 && (
                <div className="mt-3 rounded-xl bg-white/70 px-3.5 py-3 ring-1 ring-white">
                  <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">
                    What the applicant was told
                  </p>
                  <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs leading-relaxed text-slate-600">
                    {check.suggestions.map((suggestion) => (
                      <li key={suggestion}>{suggestion}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                <Metric
                  label="ROI"
                  value={check.roi === null ? "On request" : `${check.roi}%`}
                  hint="p.a."
                />
                <Metric
                  label="Tenure"
                  value={check.tenureMonths === null ? "—" : `${check.tenureMonths} mo`}
                  hint="Repayment period"
                />
                <Metric
                  label="Est. EMI"
                  value={check.emi === null ? "—" : formatRupees(check.emi)}
                  hint="Per month"
                />
                <Metric
                  label="Bounded by"
                  value={check.binding ?? "—"}
                  hint="Cap that decided the amount"
                  tone="text-[rgb(6,106,156)]"
                />
              </div>
            </section>

            <Section title="Applicant snapshot" subtitle="What the applicant entered">
              <dl className="grid grid-cols-2 gap-x-4 gap-y-3.5">
                {check.age !== null && <Field label="Age" value={`${check.age} yrs`} />}
                {check.creditScore > 0 && (
                  <Field
                    label="Credit score"
                    value={String(Math.round(check.creditScore))}
                    hint={check.creditScore >= 750 ? "Strong" : "Below 750"}
                  />
                )}
                {/*
                Project / commercial calculator occupation poochte hi nahi — backend
                default "Salaried" store karta hai, isliye form ka field na dikhe.
                */}
                {check.family !== "project" && check.occupation && (
                  <Field label="Occupation" value={check.occupation} />
                )}
                {check.monthlyIncome > 0 && (
                  <Field label="Monthly income" value={formatRupees(check.monthlyIncome)} />
                )}
                {check.product && <Field label="Product code" value={check.product} />}
              </dl>
            </Section>
          </div>

          {/* Calculation */}
          <div className="grid gap-4 lg:grid-cols-3">
            <div className="space-y-4 lg:col-span-2">
              <Section
                title="How the amount was calculated"
                subtitle={
                  hasIncomeModel
                    ? "Income → FOIR → EMI headroom → amount caps"
                    : "Every cap on the amount, smallest one decides"
                }
              >
                <ol className="grid gap-2.5 sm:grid-cols-2">
                  {calculationSteps.map((row, index) => (
                    <li
                      key={row.label}
                      className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-2.5"
                    >
                      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white text-[10px] font-bold text-slate-500 ring-1 ring-slate-200">
                        {index + 1}
                      </span>
                      <span className="min-w-0">
                        <span className="block text-[10px] font-bold uppercase tracking-wide text-slate-400">
                          {row.label}
                        </span>
                        <span className="mt-0.5 block text-sm font-bold tabular-nums text-slate-800">
                          {row.value}
                        </span>
                        <span className="mt-0.5 block text-[10px] leading-snug text-slate-400">
                          {row.hint}
                        </span>
                      </span>
                    </li>
                  ))}
                </ol>

                {check.foirIncome > 0 && (
                  <p className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-[11px] leading-relaxed text-slate-400">
                    Max EMI = FOIR income × {check.foirPercent ?? 70}% · EMI headroom = Max EMI −
                    existing EMI. LAP me rent ka 75% FOIR income me joda jata hai.
                  </p>
                )}
              </Section>

              {hasIncomeModel && check.caps.length > 0 && (
                <Section
                  title="Amount caps"
                  subtitle="Sabse chhoti cap hi final amount banati hai"
                  action={
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-500">
                      {check.caps.length} cap{check.caps.length === 1 ? "" : "s"}
                    </span>
                  }
                >
                  <ul className="space-y-2.5">
                    {[...check.caps]
                      .sort((left, right) => right.value - left.value)
                      .map((cap) => {
                        const isBinding = check.binding !== null && cap.label === check.binding;
                        const width = maxCap > 0 ? Math.max(3, percentOf(cap.value, maxCap)) : 0;

                        return (
                          <li key={`${cap.key}-${cap.label}`}>
                            <div className="flex items-center justify-between gap-3 text-xs">
                              <span className="flex min-w-0 items-center gap-1.5 font-semibold text-slate-600">
                                <span className="truncate">{cap.label}</span>
                                {isBinding && (
                                  <span className="shrink-0 rounded bg-amber-50 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-amber-700 ring-1 ring-amber-200">
                                    binding
                                  </span>
                                )}
                              </span>
                              <span className="shrink-0 font-bold tabular-nums text-slate-800">
                                {formatRupees(cap.value)}
                              </span>
                            </div>
                            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100">
                              <div
                                className={`h-full rounded-full ${
                                  isBinding ? "bg-amber-400" : "bg-slate-300"
                                }`}
                                style={{ width: `${width}%` }}
                              />
                            </div>
                          </li>
                        );
                      })}
                  </ul>
                </Section>
              )}

              {check.property && (
                <Section title="Property (LAP)" subtitle="Asset value, LTV and rent treatment">
                  <dl className="grid grid-cols-2 gap-x-4 gap-y-3.5 sm:grid-cols-3">
                    <Field
                      label="Property type"
                      value={
                        check.property.type === "Other" && check.property.typeOther
                          ? `Other — ${check.property.typeOther}`
                          : check.property.type || "—"
                      }
                    />
                    <Field label="Usage" value={check.property.usage || "—"} />
                    <Field label="City category" value={cityLabel(check.property.city)} />
                    <Field label="Market value" value={formatRupees(check.property.marketValue)} />
                    <Field
                      label="Existing loan"
                      value={formatRupees(check.property.existingLoan)}
                    />
                    <Field
                      label="Property cap"
                      value={formatRupees(propertyCapOf(check))}
                      hint={
                        check.property.existingLoan > 0
                          ? "Market value × LTV − existing loan"
                          : "Market value × LTV"
                      }
                    />
                    {check.property.ltvPercent !== null && (
                      <Field
                        label="LTV applied"
                        value={`${check.property.ltvPercent}%`}
                        hint={propertyLtvBasis(check.property)}
                      />
                    )}
                    {check.property.usage === "Rented out" && (
                      <>
                        <Field
                          label="Monthly rent"
                          value={formatRupees(check.property.monthlyRent)}
                        />
                        <Field
                          label="Rent counted (75%)"
                          value={`+${formatRupees(check.property.rentCounted)}`}
                        />
                      </>
                    )}
                  </dl>
                </Section>
              )}
            </div>

            <div className="space-y-4">
              <Section title="Record" subtitle="Server-side identifiers">
                <dl className="space-y-3.5">
                  <Field label="Check no." value={check.checkNo || "—"} />
                  <Field label="Checked at" value={dateTime(check.checkedAt)} />
                  <Field label="Product" value={check.productLabel} />
                  <Field label="Category" value={check.family || "—"} />
                  <Field label="Source" value={check.source || "website"} />
                  <div>
                    <dt className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                      Record ID
                    </dt>
                    <dd className="mt-1 font-mono text-[11px] break-all text-slate-500">
                      {check.id || "—"}
                    </dd>
                  </div>
                </dl>
                <p className="mt-4 flex items-start gap-1.5 rounded-lg bg-slate-50 px-2.5 py-2 text-[10px] leading-relaxed text-slate-400">
                  <Info size={11} className="mt-0.5 shrink-0" />
                  Ye snapshot hai — rate card ya policy baad me badle to purana record waisa hi
                  rehta hai.
                </p>
              </Section>

              <Section
                title="Applicant activity"
                subtitle="Same mobile / email se kiye gaye checks"
                action={
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-500">
                    {historyLoading ? "…" : history.length}
                  </span>
                }
              >
                {historyLoading ? (
                  <p className="flex items-center gap-2 text-xs text-slate-400">
                    <Loader2 size={12} className="animate-spin" /> Loading history…
                  </p>
                ) : otherChecks.length === 0 ? (
                  <p className="rounded-lg border border-slate-200 bg-slate-50/60 px-3 py-3 text-xs text-slate-500">
                    Is mobile / email par sirf yahi check hai. Client ne calculator ek hi baar use
                    kiya.
                  </p>
                ) : (
                  <ul className="divide-y divide-slate-100 overflow-hidden rounded-lg border border-slate-200">
                    {otherChecks.slice(0, 8).map((row) => (
                      <li key={row.id}>
                        <Link
                          to={checkPath(workspacePath, row.id)}
                          className="flex items-center justify-between gap-3 px-3 py-2 transition hover:bg-slate-50"
                        >
                          <span className="min-w-0">
                            <span className="block truncate text-xs font-semibold text-slate-700">
                              {row.productLabel}
                            </span>
                            <span className="block text-[10px] text-slate-400">
                              {dateTime(row.checkedAt)}
                            </span>
                          </span>
                          <span className="flex shrink-0 items-center gap-1.5">
                            <span
                              className={`text-xs font-semibold ${
                                row.eligible ? "text-slate-700" : "text-rose-600"
                              }`}
                            >
                              {row.eligible ? formatRupees(row.maxLoanAmount) : "Not eligible"}
                            </span>
                            <ArrowUpRight size={12} className="text-slate-300" />
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}

                {otherChecks.length > 8 && (
                  <Link
                    to={clientPath(workspacePath, clientKeyOf(check))}
                    className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-[rgb(6,106,156)] hover:underline"
                  >
                    Open full client profile ({history.length} checks) <ArrowUpRight size={11} />
                  </Link>
                )}
              </Section>

              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <p className="flex items-center gap-2 text-sm font-semibold text-slate-700">
                  <Wallet size={15} className="text-sky-700" /> Need a decision?
                </p>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">
                  Eligibility sirf calculator ka result hai — final approval customer ke loan
                  application par hoti hai.
                </p>
                <Link
                  to={`${workspacePath}/customers`}
                  className="mt-2.5 inline-flex items-center gap-1 text-xs font-semibold text-[rgb(6,106,156)] hover:underline"
                >
                  <ClipboardList size={12} /> Find this customer
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
};

export default EligibilityCheckDetail;
