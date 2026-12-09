import { useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  ArrowUpRight,
  CalendarDays,
  Check,
  ChevronDown,
  ClipboardList,
  Copy,
  Gauge,
  IndianRupee,
  Info,
  Loader2,
  Mail,
  Package,
  Percent,
  Phone,
  Users,
} from "lucide-react";
import { formatRupees, type EligibilityCheck } from "../../api/eligibilityChecks";
import {
  checkPath,
  cityLabel,
  creditBand,
  dateOnly,
  dateTime,
  initialsOf,
  propertyLtvBasis,
  reasonCodeLabel,
} from "./eligibilityUtils";
import {
  calculationSteps,
  capHint,
  collectsOccupation,
  foirCapPercent,
  hasIncomeModel,
  leaseRates,
  sentenceList,
  totalInterest,
} from "./checkBreakdown";
import { Field, Section } from "./eligibilityDetailParts";
import { Popover } from "./components/EligibilityUi";

/*
==========================================
Check detail panels

Each panel takes one record and shows one thing. The page only decides which
panel appears when — no data fetching inside — so editing one panel leaves the
rest untouched.

Layout follows the underwriter view: applicant strip, indicative offer next to
the binding constraint, then the financial strip, the calculation funnel and
the cap comparison. Snapshot, record meta, history and actions sit in the rail.
==========================================
*/

const CARD = "rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]";

export const ApplicantHeader = ({
  check,
  historyCount,
  clientHref,
  applicationsHref,
  listPath,
}: {
  check: EligibilityCheck;
  historyCount: number;
  clientHref: string;
  applicationsHref: string;
  listPath: string;
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const copyId = async () => {
    try {
      await navigator.clipboard.writeText(check.checkNo || check.id);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      /* Clipboard can be blocked — the ID is on screen and in the record card. */
    }
    setMenuOpen(false);
  };

  return (
    <div className={`${CARD} flex flex-wrap items-center justify-between gap-4 px-5 py-4`}>
      <div className="flex min-w-0 items-center gap-3.5">
        <span
          className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#2563eb] to-[#7c3aed] text-lg font-bold text-white"
          aria-hidden
        >
          {initialsOf(check.name)}
        </span>

        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="truncate text-xl font-bold tracking-tight text-slate-900">
              {check.name || "Unnamed applicant"}
            </h1>
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
              {check.productLabel}
            </span>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                check.eligible
                  ? "bg-emerald-50 text-emerald-700"
                  : "bg-rose-50 text-rose-700"
              }`}
            >
              {check.eligible ? "Eligible" : "Not eligible"}
            </span>
          </div>

          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-500">
            <span className="font-semibold text-slate-600">
              {check.checkNo || check.id}
            </span>
            <span className="text-slate-300">·</span>
            <span>{dateTime(check.checkedAt)}</span>
            <span className="text-slate-300">·</span>
            <span>{check.source || "Website Calculator"}</span>
          </p>

          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            {check.mobile && (
              <a
                href={`tel:${check.mobile}`}
                className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-1.5 py-0.5 text-[10.5px] text-slate-600 transition hover:border-slate-300 hover:text-slate-900"
              >
                <Phone size={10} className="text-slate-400" /> {check.mobile}
              </a>
            )}
            {check.email && (
              <a
                href={`mailto:${check.email}`}
                className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-1.5 py-0.5 text-[10.5px] break-all text-slate-600 transition hover:border-slate-300 hover:text-slate-900"
              >
                <Mail size={10} className="text-slate-400" /> {check.email}
              </a>
            )}
          </div>
        </div>
      </div>

      <div className="flex shrink-0 flex-wrap items-center gap-2">
        <Link
          to={clientHref}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-[11.5px] font-semibold text-slate-700 transition hover:bg-slate-50"
        >
          <Users size={13} className="text-slate-500" /> Client Profile{" "}
          <span className="font-normal text-slate-400">({historyCount} Checks)</span>
        </Link>

        <Link
          to={applicationsHref}
          className="inline-flex h-9 items-center rounded-lg bg-[#0f766e] px-3.5 text-[11.5px] font-semibold text-white transition hover:bg-[#115e59]"
        >
          Proceed to Application
        </Link>

        <div className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen((open) => !open)}
            aria-expanded={menuOpen}
            className="inline-flex h-9 items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 text-[11.5px] font-semibold text-slate-600 transition hover:bg-slate-50"
          >
            Actions <ChevronDown size={12} className="text-slate-400" />
          </button>

          <Popover open={menuOpen} onClose={() => setMenuOpen(false)} className="right-0 w-56 p-1.5">
            <button
              type="button"
              onClick={() => void copyId()}
              className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[11.5px] font-medium text-slate-600 transition hover:bg-slate-50"
            >
              {copied ? (
                <Check size={12} className="text-emerald-600" />
              ) : (
                <Copy size={12} className="text-slate-400" />
              )}
              {copied ? "Check ID copied" : "Copy check ID"}
            </button>
            <Link
              to={listPath}
              className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-[11.5px] font-medium text-slate-600 transition hover:bg-slate-50"
            >
              <ClipboardList size={12} className="text-slate-400" /> All eligibility checks
            </Link>
          </Popover>
        </div>
      </div>
    </div>
  );
};

/*
Indicative offer: the website's headline numbers, unchanged. Eligible uses the
brand teal; a rejected check shows the reason and what the applicant was told.
*/
export const OfferPanel = ({ check }: { check: EligibilityCheck }) => {
  const headline = check.headline ?? check.maxLoanAmount;
  const interest = totalInterest(check);
  const monthly = check.monthlyEmi;
  const totalPayable =
    monthly !== null && check.tenureMonths ? Math.round(monthly * check.tenureMonths) : null;

  if (!check.eligible) {
    return (
      <section className="flex flex-col overflow-hidden rounded-xl bg-gradient-to-br from-rose-800 to-rose-600 px-5 py-5 text-white">
        <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-white/80">
          Not eligible
        </p>
        <p className="mt-1.5 text-2xl font-extrabold tracking-tight">
          {check.reason || "Stopped by a policy rule"}
        </p>
        <p className="mt-1 text-[11.5px] leading-relaxed text-white/80">
          {check.message || "No message was stored for this check."}
        </p>
        {check.reasonCode && (
          <span className="mt-3 inline-flex w-fit rounded-md bg-white/15 px-2 py-1 font-mono text-[10px] font-semibold uppercase tracking-wide ring-1 ring-white/25">
            {reasonCodeLabel(check.reasonCode)}
          </span>
        )}
      </section>
    );
  }

  const basis: string[] = [];
  if (check.monthlyIncome > 0) basis.push(`${formatRupees(check.monthlyIncome)} monthly net income`);
  if (hasIncomeModel(check)) basis.push(`${formatRupees(check.existingEmi)} existing EMIs`);
  if (check.creditScore > 0) basis.push(`${Math.round(check.creditScore)} Credit Score`);

  /* "11% p.a. · 10-Year Tenure (120 Months)" */
  const tenure =
    check.tenureMonths === null
      ? null
      : check.tenureMonths % 12 === 0
        ? `${check.tenureMonths / 12}-Year Tenure (${check.tenureMonths} Months)`
        : `${check.tenureMonths}-Month Tenure`;

  return (
    <section className="flex flex-col overflow-hidden rounded-xl bg-gradient-to-br from-[#0b6b5f] to-[#12a37f] px-5 py-5 text-white">
      <p className="text-[11px] font-semibold tracking-tight text-white/90">
        Approved Indicative Loan Offer
      </p>
      <p className="mt-1.5 text-[34px] font-extrabold leading-none tracking-tight tabular-nums">
        {formatRupees(headline)}
      </p>
      <p className="mt-1.5 text-[11.5px] font-medium text-white/80">
        {[check.roi !== null ? `${check.roi}% p.a.` : null, tenure]
          .filter(Boolean)
          .join(" · ") || "Rate and tenure shared by the lender"}
      </p>

      <div className="mt-3.5 flex flex-wrap gap-1.5">
        {monthly !== null && (
          <span className="rounded-md bg-black/15 px-2.5 py-1 text-[10px] font-semibold text-white/90">
            Monthly EMI: {formatRupees(monthly)}
          </span>
        )}
        {interest !== null && (
          <span className="rounded-md bg-black/15 px-2.5 py-1 text-[10px] font-semibold text-white/90">
            Total Interest: {formatRupees(interest)}
          </span>
        )}
        {totalPayable !== null && (
          <span className="rounded-md bg-black/15 px-2.5 py-1 text-[10px] font-semibold text-white/90">
            Total Payable: {formatRupees(totalPayable)}
          </span>
        )}
      </div>

      {basis.length > 0 && (
        <p className="mt-auto pt-3 text-[10.5px] leading-relaxed text-white/75">
          Based on {sentenceList(basis)}.
        </p>
      )}
    </section>
  );
};

/** The cap that decided the amount, with the numbers behind it. */
export const BindingPanel = ({ check }: { check: EligibilityCheck }) => {
  const foir = foirCapPercent(check);

  if (!check.binding) return null;

  /* The largest cap that did not bind — what the loan could have reached. */
  const otherCap = [...check.caps]
    .filter((cap) => cap.label !== check.binding)
    .sort((left, right) => right.value - left.value)[0];
  const capped = check.maxLoanAmount;

  /* A repayment-capacity binding is the FOIR rule winning over collateral. */
  const byRepayment = /repay|foir|income/i.test(check.binding);

  return (
    <section className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-4">
      <p className="rounded-md bg-amber-100 px-2.5 py-1.5 text-[10.5px] font-bold text-amber-800">
        <span className="uppercase tracking-[0.06em]">Binding constraint:</span> {check.binding}
      </p>

      <p className="mt-2.5 text-[11px] leading-relaxed text-slate-600">
        {byRepayment && foir !== null
          ? `Determined by debt-to-income limits (FOIR ${foir}%) rather than collateral value.`
          : "The smallest cap decides the indicative amount."}
      </p>

      {otherCap && capped !== null && otherCap.value > capped && (
        <p className="mt-2 text-[11px] leading-relaxed text-slate-600">
          {otherCap.label} was {formatRupees(otherCap.value)}, but {check.binding.toLowerCase()} capped
          the loan at {formatRupees(capped)}.
        </p>
      )}
    </section>
  );
};

/** Decorative trend line in each tile — no figures are read from it. */
const MiniTrend = ({ color, fill }: { color: string; fill?: string }) => (
  <svg width="58" height="30" viewBox="0 0 58 30" aria-hidden className="shrink-0">
    {fill && <polygon points="0,30 0,24 10,18 20,21 30,12 40,14 50,6 58,8 58,30" fill={fill} />}
    <polyline
      points="0,24 10,18 20,21 30,12 40,14 50,6 58,8"
      fill="none"
      stroke={color}
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

/* Tile trends: the line is decorative, so only the palette is named here. */
const TREND = {
  slate: { color: "#94a3b8" },
  teal: { color: "#2dd4bf", fill: "rgba(45,212,191,0.18)" },
  green: { color: "#22c55e" },
};

type SummaryMetric = {
  label: string;
  value: string;
  trend: { color: string; fill?: string };
  highlight?: boolean;
};

/** What the loan earns over its full tenure — only where the record has a full EMI model. */
export const FinancialSummary = ({ check }: { check: EligibilityCheck }) => {
  const { monthlyEmi, tenureMonths: tenure, maxLoanAmount: principal } = check;
  if (!check.eligible || !monthlyEmi || !tenure || !principal) return null;

  /* Null interest (no income model on the record) shows an em dash, not ₹0. */
  const interest = totalInterest(check);

  const metrics: SummaryMetric[] = [
    { label: "Total Payable", value: formatRupees(monthlyEmi * tenure), trend: TREND.slate },
    { label: "Total Interest", value: formatRupees(interest), trend: TREND.slate },
    {
      label: "Monthly Interest Income",
      value: interest === null ? "—" : formatRupees(interest / tenure),
      trend: TREND.teal,
    },
    {
      label: "Profit Margin",
      value: interest === null ? "—" : `${((interest / principal) * 100).toFixed(2)}%`,
      trend: TREND.green,
      highlight: true,
    },
  ];

  return (
    <Section title="Financial & Profit Summary">
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {metrics.map((metric) => (
          <div key={metric.label} className="rounded-lg border border-slate-200 px-3 py-2.5">
            <p className="text-[10.5px] font-medium text-slate-500">{metric.label}</p>
            <div className="mt-2 flex items-end justify-between gap-1.5">
              <span
                className={`text-[19px] font-bold leading-none tracking-tight tabular-nums ${
                  metric.highlight ? "text-emerald-600" : "text-slate-900"
                }`}
              >
                {metric.value}
              </span>
              <MiniTrend {...metric.trend} />
            </div>
          </div>
        ))}
      </div>
    </Section>
  );
};

/** Snapshot: only fields the calculator actually asked for. */
export const SnapshotPanel = ({ check }: { check: EligibilityCheck }) => {
  const band = check.creditScore > 0 ? creditBand(check.creditScore) : null;
  const foirCap = foirCapPercent(check);

  const rows: { icon: typeof CalendarDays; label: string; value: string; hint?: string }[] = [];

  if (check.dateOfBirth) {
    rows.push({
      icon: CalendarDays,
      label: "Date of Birth",
      value: dateOnly(check.dateOfBirth),
      hint: check.age !== null ? `${check.age} yrs` : undefined,
    });
  }
  if (band) {
    rows.push({
      icon: Gauge,
      label: "Credit Score",
      value: `${Math.round(check.creditScore)}`,
      hint: check.credit?.band || band.label,
    });
  }
  if (check.monthlyIncome > 0) {
    rows.push({
      icon: IndianRupee,
      label: "Monthly Income",
      value: formatRupees(check.monthlyIncome),
      hint: check.annualIncome > 0 ? `${formatRupees(check.annualIncome)}/yr` : undefined,
    });
  }
  if (collectsOccupation(check) && check.occupation) {
    rows.push({ icon: Users, label: "Occupation", value: check.occupation });
  }
  rows.push({ icon: Package, label: "Product", value: check.productLabel });
  if (foirCap !== null) {
    rows.push({ icon: Percent, label: "FOIR Cap", value: `${foirCap}%` });
  }

  return (
    <Section title="Applicant Snapshot">
      <ul className="divide-y divide-slate-100">
        {rows.map((row) => {
          const Icon = row.icon;
          return (
            <li key={row.label} className="flex items-center justify-between gap-3 py-2">
              <span className="inline-flex items-center gap-2 text-[11px] text-slate-500">
                <Icon size={13} className="text-slate-400" /> {row.label}
              </span>
              <span className="text-right">
                <span className="block text-[11.5px] font-semibold text-slate-800 tabular-nums">
                  {row.value}
                </span>
                {row.hint && (
                  <span className="block text-[10px] leading-snug text-slate-400">{row.hint}</span>
                )}
              </span>
            </li>
          );
        })}
      </ul>
    </Section>
  );
};

const MetaRow = ({ label, value, mono }: { label: string; value: string; mono?: boolean }) => (
  <div className="flex items-start justify-between gap-3 py-1.5">
    <dt className="shrink-0 text-[11px] text-slate-500">{label}</dt>
    <dd
      className={`min-w-0 break-all text-right text-[11px] font-semibold text-slate-800 ${
        mono ? "font-mono text-[10px]" : ""
      }`}
    >
      {value}
    </dd>
  </div>
);

export const RecordPanel = ({ check }: { check: EligibilityCheck }) => (
  <Section title="System Record Meta">
    <dl className="divide-y divide-slate-100">
      <MetaRow label="Check ID" value={check.checkNo || check.id} mono />
      <MetaRow label="Timestamp" value={dateTime(check.checkedAt)} />
      <MetaRow label="Source" value={check.source || "Website Calculator"} />
      <MetaRow
        label="Decision Status"
        value={
          check.eligible
            ? "Approved / Eligible"
            : check.decision
              ? check.decision.replace(/\b\w/g, (letter) => letter.toUpperCase())
              : "Not eligible"
        }
      />
      <MetaRow label="Record ID" value={check.id} mono />
    </dl>
    <p className="mt-3 flex items-start gap-1.5 rounded-lg bg-slate-50 px-2.5 py-2 text-[10px] leading-relaxed text-slate-400">
      <Info size={11} className="mt-0.5 shrink-0" />
      This is a snapshot — if the rate card or policy changes later, the old record stays as it was.
    </p>
  </Section>
);

export const ActivityPanel = ({
  history,
  currentId,
  loading,
  workspacePath,
  clientHref,
}: {
  history: EligibilityCheck[];
  currentId: string;
  loading: boolean;
  workspacePath: string;
  clientHref: string;
}) => {
  const others = history.filter((row) => row.id !== currentId);

  return (
    <Section title={`Applicant History (${loading ? "…" : history.length} Checks)`}>
      {loading ? (
        <p className="flex items-center gap-2 text-xs text-slate-400">
          <Loader2 size={12} className="animate-spin" /> Loading history…
        </p>
      ) : others.length === 0 ? (
        <p className="rounded-lg border border-slate-200 bg-slate-50/60 px-3 py-3 text-xs text-slate-500">
          This is the only check for this mobile / email. The client used the calculator once.
        </p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {others.slice(0, 4).map((row) => (
            <li key={row.id}>
              <Link
                to={checkPath(workspacePath, row.id)}
                className="flex items-center justify-between gap-3 py-2 transition hover:bg-slate-50/70"
              >
                <span className="shrink-0 text-[10.5px] text-slate-500">
                  {dateTime(row.checkedAt)}
                </span>
                <span className="flex min-w-0 items-center justify-end gap-1.5">
                  <span className="truncate rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600">
                    {row.productLabel}
                  </span>
                  <span
                    className={`shrink-0 text-[11px] font-semibold tabular-nums ${
                      row.eligible ? "text-slate-700" : "text-rose-600"
                    }`}
                  >
                    {row.eligible ? formatRupees(row.maxLoanAmount) : "Not eligible"}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <Link
        to={clientHref}
        className="mt-2.5 inline-flex items-center gap-1 text-[11px] font-semibold text-sky-700 hover:underline"
      >
        View All {history.length} History Records <ArrowUpRight size={11} />
      </Link>
    </Section>
  );
};

/** Step-by-step funnel — the same numbered steps for every product family. */
export const FunnelPanel = ({ check }: { check: EligibilityCheck }) => {
  const steps = calculationSteps(check);

  return (
    <Section
      title="How Eligibility Was Calculated (Step-by-Step Funnel)"
      subtitle={
        check.lease
          ? "Rent → net rent → supported EMI, then the two caps"
          : hasIncomeModel(check)
            ? "Income → FOIR → EMI headroom → loan capacity"
            : "Every cap on the amount, smallest one decides"
      }
    >
      <ol className="grid grid-cols-2 gap-x-3 gap-y-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7">
        {steps.map((step, index) => (
          <li key={`${index}-${step.label}`} className="min-w-0">
            <div className="flex items-center">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-[11px] font-bold text-emerald-700 ring-1 ring-emerald-200">
                {index + 1}
              </span>
              {index < steps.length - 1 && (
                <span className="ml-1 h-px flex-1 border-t border-dashed border-slate-300" />
              )}
            </div>
            <p className="mt-2 text-[9.5px] font-bold uppercase leading-tight tracking-[0.04em] text-slate-500">
              {step.label}
            </p>
            <p className="mt-1 text-sm font-bold leading-tight text-slate-900 tabular-nums">
              {step.value}
            </p>
            {step.hint && (
              <p className="mt-0.5 text-[10px] leading-snug text-slate-400">{step.hint}</p>
            )}
          </li>
        ))}
      </ol>
    </Section>
  );
};

/**
 * Dual cap comparison — bars are scaled to the biggest cap, so the binding one
 * also shows how far it sits below the others. The binding cap is amber.
 */
export const CapsPanel = ({ check }: { check: EligibilityCheck }) => {
  /* LRD has no income model, but its rent/property caps are the whole result. */
  if (check.caps.length === 0 || (!hasIncomeModel(check) && !check.lease)) return null;

  const caps = [...check.caps].sort((left, right) => right.value - left.value);
  const maxCap = caps[0].value;

  const capCard = (cap: { key: string; label: string; value: number }) => {
    const isBinding = check.binding === cap.label;
    const pct = maxCap > 0 ? Math.round((cap.value / maxCap) * 100) : 0;

    return (
      <div key={`${cap.key}-${cap.label}`} className="min-w-0">
        <p
          className={`truncate text-[11px] font-semibold ${
            isBinding ? "text-amber-700" : "text-slate-700"
          }`}
        >
          {cap.label} Cap{isBinding ? " (BINDING)" : ""}
        </p>

        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
          <span
            className={`text-xl font-bold leading-none tracking-tight tabular-nums ${
              isBinding ? "text-amber-700" : "text-slate-900"
            }`}
          >
            {formatRupees(cap.value)}
          </span>
          {isBinding && (
            <span className="inline-flex items-center gap-1 rounded bg-amber-100 px-1.5 py-0.5 text-[8.5px] font-bold uppercase tracking-wide text-amber-700">
              <AlertTriangle size={9} /> Binding constraint
            </span>
          )}
        </div>

        <p className="mt-1 truncate text-[10px] text-slate-400">
          {isBinding
            ? `Compared to ${pct}% of the largest cap`
            : (capHint(cap.key) ?? "Cap applied by the engine")}
        </p>

        <div className="mt-2 flex items-center gap-2">
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-200">
            <div
              className={`h-full rounded-full ${isBinding ? "bg-emerald-500" : "bg-emerald-700"}`}
              style={{ width: `${pct}%` }}
            />
          </div>
          <span className="w-8 shrink-0 text-right text-[10px] font-semibold text-slate-500 tabular-nums">
            {pct}%
          </span>
        </div>
      </div>
    );
  };

  return (
    <Section
      title={caps.length === 2 ? "Dual Cap Evaluation & Rule Matching" : "Cap Evaluation & Rule Matching"}
    >
      <div className="grid gap-6 sm:grid-cols-2">{caps.map(capCard)}</div>
    </Section>
  );
};

/* Home loan — the form's property value and co-applicant. The 90% cap already
   appears in the cap panel, so it is not repeated here. */
export const HomePanel = ({ check }: { check: EligibilityCheck }) => {
  const home = check.home;
  if (!home) return null;

  return (
    <Section title="Home loan" subtitle="Property value, LTV and co-applicant">
      <dl className="grid grid-cols-2 gap-x-4 gap-y-3.5 sm:grid-cols-3">
        <Field label="Property market value" value={formatRupees(home.propertyValue)} />
        <Field
          label="LTV applied"
          value={`${home.ltvPercent}%`}
          hint="Share of the value the bank funds"
        />
        {home.coApplicantIncome > 0 && (
          <Field
            label="Co-applicant income"
            value={formatRupees(home.coApplicantIncome)}
            hint="Added to counted income"
          />
        )}
        {home.coApplicantEmi > 0 && (
          <Field
            label="Co-applicant EMI"
            value={formatRupees(home.coApplicantEmi)}
            hint="Added to existing EMI"
          />
        )}
      </dl>
    </Section>
  );
};

/* LAP property block — only when the record has a property snapshot. */
export const PropertyPanel = ({ check }: { check: EligibilityCheck }) => {
  const property = check.property;
  if (!property) return null;

  return (
    <Section title="Property (LAP)" subtitle="Asset value, LTV and rent treatment">
      <dl className="grid grid-cols-2 gap-x-4 gap-y-3.5 sm:grid-cols-3">
        <Field
          label="Property type"
          value={
            property.type === "Other" && property.typeOther
              ? `Other — ${property.typeOther}`
              : property.type || "—"
          }
        />
        <Field label="Usage" value={property.usage || "—"} />
        <Field label="City category" value={cityLabel(property.city)} />
        <Field label="Market value" value={formatRupees(property.marketValue)} />
        <Field label="Existing loan" value={formatRupees(property.existingLoan)} />
        {property.ltvPercent !== null && (
          <Field
            label="LTV applied"
            value={`${property.ltvPercent}%`}
            hint={propertyLtvBasis(property)}
          />
        )}
        {property.rentCounted > 0 && (
          <>
            <Field label="Monthly rent" value={formatRupees(property.monthlyRent)} />
            <Field label="Rent counted (75%)" value={`+${formatRupees(property.rentCounted)}`} />
          </>
        )}
        {property.coApplicantIncome > 0 && (
          <Field
            label="Co-applicant income"
            value={formatRupees(property.coApplicantIncome)}
            hint="Added to counted income"
          />
        )}
        {property.coApplicantEmi > 0 && (
          <Field
            label="Co-applicant EMI"
            value={formatRupees(property.coApplicantEmi)}
            hint="Added to existing EMI"
          />
        )}
      </dl>
    </Section>
  );
};

/* LRD rent par chalta hai, income par nahi. Yahan rent discount ke inputs
   dikhte hain; rent/property se bane do caps CapsPanel me already hain. */
export const LeasePanel = ({ check }: { check: EligibilityCheck }) => {
  const lease = check.lease;
  if (!lease) return null;

  const { deductionPct, coveragePct } = leaseRates(lease);
  const years = Math.floor(lease.leaseMonths / 12);
  const restMonths = lease.leaseMonths % 12;
  const leaseLeft =
    years > 0 ? `${years} yr${restMonths ? ` ${restMonths} mo` : ""}` : `${restMonths} mo`;

  return (
    <Section title="Lease rental discounting" subtitle="Rent, lease left and the property behind it">
      <dl className="grid grid-cols-2 gap-x-4 gap-y-3.5 sm:grid-cols-3">
        <Field
          label="Monthly rent"
          value={formatRupees(lease.rent)}
          hint={`${formatRupees(lease.annualRent)} a year`}
        />
        <Field label="Lease left" value={leaseLeft} hint="The loan cannot outrun the lease" />
        <Field
          label="Net rent"
          value={formatRupees(lease.netRent)}
          hint={`After a ${deductionPct}% deduction`}
        />
        <Field
          label="Supported EMI"
          value={formatRupees(lease.supportedEmi)}
          hint={`${coveragePct}% of the net rent`}
        />
        <Field label="Property market value" value={formatRupees(lease.propertyValue)} />
        <Field
          label="LTV applied"
          value={`${Math.round(lease.ltv * 100)}%`}
          hint="Share of the value the bank funds"
        />
      </dl>
    </Section>
  );
};

/* Commercial purchase — capacity from income is the main view; LTV and DSCR
   are the bank's caps, so they appear separately. Final = the smallest. */
const BindingBadge = () => (
  <span className="ml-1.5 rounded bg-amber-50 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-amber-700 ring-1 ring-amber-200">
    binding
  </span>
);

export const CommercialPanel = ({ check }: { check: EligibilityCheck }) => {
  const commercial = check.commercial;
  if (!commercial) return null;

  const capOf = (key: string) => check.caps.find((cap) => cap.key === key) ?? null;
  const incomeCap = capOf("foir");
  const ltvCap = capOf("asset");
  const dscrCap = capOf("dscr");
  const isBinding = (cap: { label: string } | null) =>
    cap !== null && check.binding !== null && check.binding === cap.label;

  /* DSCR cap: the 1.25× rent cover — that EMI is what builds the cap. */
  const dscrEmi = commercial.monthlyRent > 0 ? Math.round(commercial.monthlyRent / 1.25) : 0;
  const tenureHint =
    check.tenureMonths && check.roi !== null
      ? `${check.tenureMonths} months @ ${check.roi}% p.a.`
      : undefined;

  return (
    <Section
      title="Commercial purchase"
      subtitle="Income drives eligibility — LTV and DSCR are the bank's caps"
    >
      <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 px-4 py-3.5">
        <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-emerald-700">
          1 · Loan capacity from income
          {isBinding(incomeCap) && <BindingBadge />}
        </p>
        <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-4">
          {check.monthlyIncome > 0 && (
            <Field label="Borrower income" value={formatRupees(check.monthlyIncome)} hint="Monthly, net" />
          )}
          {commercial.coApplicantIncome > 0 && (
            <Field
              label="Co-applicant"
              value={`+${formatRupees(commercial.coApplicantIncome)}`}
              hint="Added to FOIR income"
            />
          )}
          {check.foirIncome > 0 && (
            <Field
              label="FOIR income"
              value={formatRupees(check.foirIncome)}
              hint="Income the FOIR is applied to"
            />
          )}
          {check.foirPercent !== null && (
            <Field
              label="FOIR applied"
              value={`${check.foirPercent}%`}
              hint="Max share of income for EMI"
            />
          )}
          {check.maxEmi > 0 && (
            <Field label="Max EMI allowed" value={formatRupees(check.maxEmi)} hint="FOIR income × FOIR %" />
          )}
          {check.existingEmi > 0 && (
            <Field
              label="Existing EMI"
              value={`− ${formatRupees(check.existingEmi)}`}
              hint="Deducted from headroom"
            />
          )}
          <Field
            label="EMI headroom"
            value={formatRupees(check.emiHeadroom)}
            hint="Max EMI − existing EMI"
          />
          <Field
            label="Loan from income"
            value={incomeCap ? formatRupees(incomeCap.value) : "—"}
            hint={tenureHint ?? "Present value of the headroom"}
          />
        </dl>
      </div>

      <p className="mt-4 text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">
        2 · Bank discounts (caps)
      </p>
      <div className="mt-2 grid gap-2.5 sm:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-3">
          <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
            LTV · value × {commercial.ltvPercent}%
            {isBinding(ltvCap) && <BindingBadge />}
          </p>
          <p className="mt-1 text-base font-bold tabular-nums text-slate-800">
            {ltvCap ? formatRupees(ltvCap.value) : "—"}
          </p>
          <p className="mt-0.5 text-[10px] leading-snug text-slate-400">
            Market value {formatRupees(commercial.propertyValue)} — the bank funds only{" "}
            {commercial.ltvPercent}% of this.
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-3">
          <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
            DSCR · rent ÷ 1.25
            {isBinding(dscrCap) && <BindingBadge />}
          </p>
          <p className="mt-1 text-base font-bold tabular-nums text-slate-800">
            {dscrCap ? formatRupees(dscrCap.value) : "—"}
          </p>
          <p className="mt-0.5 text-[10px] leading-snug text-slate-400">
            {commercial.monthlyRent > 0
              ? `Rent ${formatRupees(commercial.monthlyRent)} ÷ 1.25 = ${formatRupees(dscrEmi)} EMI capacity.`
              : "No rent entered — no DSCR cap."}
          </p>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-end justify-between gap-3 rounded-xl border border-slate-200 px-4 py-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">
            3 · Final eligible — smallest of the three
          </p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-slate-900">
            {formatRupees(check.maxLoanAmount)}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {check.monthlyEmi !== null ? `EMI ${formatRupees(check.monthlyEmi)}` : "EMI —"}
            {tenureHint ? ` · ${tenureHint}` : ""}
          </p>
        </div>
        <div className="text-right">
          <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">
            Bounded by
          </p>
          <p className="mt-1 max-w-[16rem] text-sm font-semibold text-slate-800">
            {check.binding ?? "—"}
          </p>
        </div>
      </div>
    </Section>
  );
};

/* This is the eligibility calculator's result — approval happens on the application. */
export const DecisionCard = ({
  workspacePath,
  clientHref,
}: {
  workspacePath: string;
  clientHref: string;
}) => (
  <Section title="Underwriter Action">
    <p className="text-[11.5px] leading-relaxed text-slate-500">
      Eligibility is only the calculator's result — final approval happens on the customer's loan
      application.
    </p>
    <div className="mt-3 flex flex-wrap gap-2">
      <Link
        to={`${workspacePath}/customers`}
        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-2 text-[11.5px] font-semibold text-white transition hover:bg-emerald-600"
      >
        <ClipboardList size={12} /> Find this customer
      </Link>
      <Link
        to={clientHref}
        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-[11.5px] font-semibold text-slate-600 transition hover:bg-slate-50"
      >
        <Users size={12} /> Client profile
      </Link>
    </div>
  </Section>
);
