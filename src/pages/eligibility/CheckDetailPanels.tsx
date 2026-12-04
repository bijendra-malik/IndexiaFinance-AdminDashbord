import { Link } from "react-router-dom";
import {
  ArrowUpRight,
  BadgeCheck,
  CalendarClock,
  ClipboardList,
  Info,
  Loader2,
  Mail,
  Phone,
  Users,
  Wallet,
  XCircle,
} from "lucide-react";
import { formatRupees, type EligibilityCheck } from "../../api/eligibilityChecks";
import {
  BRAND,
  BRAND_HOVER_TEXT,
  BRAND_SOFT,
  BRAND_TEXT,
  checkPath,
  cityLabel,
  creditBand,
  dateOnly,
  dateTime,
  initialsOf,
  percentOf,
  propertyLtvBasis,
  reasonCodeLabel,
} from "./eligibilityUtils";
import {
  calculationSteps,
  collectsOccupation,
  foirCapPercent,
  hasIncomeModel,
  leaseRates,
  loanFormula,
  paysEmi,
  sentenceList,
  tenureText,
  totalInterest,
} from "./checkBreakdown";
import { Field, Metric, Section } from "./eligibilityDetailParts";

/*
==========================================
Check detail panels

Each panel takes one record and shows one thing. The page only decides which
panel appears when — no data fetching inside — so editing one panel leaves the
rest untouched.
==========================================
*/

export const ApplicantHeader = ({
  check,
  historyCount,
  clientHref,
}: {
  check: EligibilityCheck;
  historyCount: number;
  clientHref: string;
}) => (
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
            <span
              className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${BRAND_SOFT} ${BRAND_TEXT}`}
            >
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
            <span className="font-mono text-[11px] text-slate-500">{check.checkNo || check.id}</span>
            <span className="inline-flex items-center gap-1">
              <CalendarClock size={11} className="text-slate-400" /> {dateTime(check.checkedAt)}
            </span>
            <span className="inline-flex items-center gap-1">
              <Info size={11} className="text-slate-400" /> {check.source || "website"}
            </span>
          </p>

          <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
            {check.mobile && (
              <a
                href={`tel:${check.mobile}`}
                className="inline-flex items-center gap-1 text-slate-700 hover:underline"
              >
                <Phone size={11} className="text-slate-400" /> {check.mobile}
              </a>
            )}
            {check.email && (
              <a
                href={`mailto:${check.email}`}
                className="inline-flex items-center gap-1 break-all text-slate-700 hover:underline"
              >
                <Mail size={11} className="text-slate-400" /> {check.email}
              </a>
            )}
          </p>
        </div>
      </div>

      <Link
        to={clientHref}
        className={`inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 transition hover:border-slate-300 ${BRAND_HOVER_TEXT}`}
      >
        <Users size={13} /> Client profile ({historyCount})
        <ArrowUpRight size={12} />
      </Link>
    </div>
  </div>
);

const ResultTile = ({ label, value }: { label: string; value: string }) => (
  <div className="rounded-xl bg-emerald-50/80 px-3.5 py-2.5 ring-1 ring-emerald-100">
    <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-emerald-700">
      {label}
    </p>
    <p className="mt-0.5 text-sm font-bold tabular-nums text-slate-900">{value}</p>
  </div>
);

/*
Website ka result card bilkul wahi fields dikhata hai, isliye dashboard bhi wahi
order rakhta hai: bank/NBFC badge → approx amount + rate/tenure → eligibility,
monthly EMI, total interest → "Based on …" line. Har number saved check se aata
hai (interest = EMI × tenure − principal), dashboard ka apna koi andaaza nahi.
*/
export const ResultCard = ({ check }: { check: EligibilityCheck }) => {
  const headline = check.headline ?? check.maxLoanAmount;
  const monthly = check.monthlyEmi;
  const monthlyLabel = check.monthlyLabel || (paysEmi(check) ? "Monthly EMI" : "Interest");
  const interest = totalInterest(check);
  const tenure = tenureText(check.tenureMonths);

  /* Wahi footnote jo website par card ke neeche aata hai. */
  const basis: string[] = [];
  if (check.monthlyIncome > 0) {
    basis.push(`${formatRupees(check.monthlyIncome)} monthly net income`);
  }
  if (hasIncomeModel(check)) basis.push(`${formatRupees(check.existingEmi)} of EMIs`);
  if (check.creditScore > 0) basis.push(`a credit score of ${Math.round(check.creditScore)}`);

  return (
    <section
      className={`overflow-hidden rounded-2xl border bg-white shadow-sm lg:col-span-2 ${
        check.eligible ? "border-emerald-200" : "border-rose-200"
      }`}
    >
      <div
        className="px-5 py-5 text-white sm:px-6"
        style={{
          background: check.eligible
            ? BRAND
            : "linear-gradient(135deg, rgb(159,18,57), rgb(190,24,93))",
        }}
      >
        <span className="inline-flex rounded-full bg-white/15 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.14em] ring-1 ring-white/25">
          {check.eligible ? "A bank or NBFC may offer" : "Not eligible"}
        </span>

        <p className="mt-3 text-[11px] font-bold uppercase tracking-[0.14em] text-white/75">
          {check.eligible ? check.headlineLabel || "Approx." : "Why it stopped"}
        </p>
        <p className="mt-0.5 text-4xl font-extrabold tracking-tight tabular-nums">
          {check.eligible ? formatRupees(headline) : check.reason || "Not eligible"}
        </p>
        <p className="mt-1 text-xs font-semibold text-white/80">
          {check.eligible
            ? [check.roi !== null ? `${check.roi}% p.a.` : null, tenure]
                .filter(Boolean)
                .join(" · ") || "Rate and tenure shared by the lender"
            : check.message || "No message was stored for this check."}
        </p>
      </div>

      <div className="px-5 py-4 sm:px-6">
        <div className="grid gap-2.5 sm:grid-cols-3">
          <ResultTile label="Your eligibility" value={formatRupees(headline)} />
          <ResultTile
            label={monthlyLabel}
            value={monthly === null ? "—" : formatRupees(monthly)}
          />
          {interest !== null && (
            <ResultTile label="Total interest" value={formatRupees(interest)} />
          )}
        </div>

        {basis.length > 0 && (
          <p className="mt-3 text-[11px] leading-relaxed text-slate-500">
            Based on {sentenceList(basis)}.
          </p>
        )}

        {check.eligible && check.message && (
          <p className="mt-1 text-[11px] leading-relaxed text-slate-400">{check.message}</p>
        )}

        {check.reasonCode && (
          <span className="mt-2 inline-flex rounded-md bg-rose-50 px-2 py-1 font-mono text-[10px] font-semibold uppercase tracking-wide text-rose-700 ring-1 ring-rose-200">
            {reasonCodeLabel(check.reasonCode)}
          </span>
        )}

        {check.suggestions.length > 0 && (
          <div className="mt-3 rounded-xl bg-slate-50 px-3.5 py-3 ring-1 ring-slate-200">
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

        {check.binding && (
          <div className="mt-3.5">
            <Metric
              label="Bounded by"
              value={check.binding}
              hint="Cap that decided the amount"
              brand
            />
          </div>
        )}
      </div>
    </section>
  );
};

/* Only fields the form actually asked for are shown — no 0 / default values. */
export const SnapshotPanel = ({ check }: { check: EligibilityCheck }) => {
  const band = check.creditScore > 0 ? creditBand(check.creditScore) : null;
  /* Band and FOIR cap as saved by the engine; the local label is only a fallback. */
  const foirCap = foirCapPercent(check);
  const bandHint = [check.credit?.band || band?.label, foirCap !== null ? `${foirCap}% FOIR cap` : ""]
    .filter(Boolean)
    .join(" · ");

  return (
    <Section title="Applicant snapshot" subtitle="What the applicant entered">
      <dl className="grid grid-cols-2 gap-x-4 gap-y-3.5">
        {check.dateOfBirth && <Field label="Date of birth" value={dateOnly(check.dateOfBirth)} />}
        {check.age !== null && <Field label="Age" value={`${check.age} yrs`} />}
        {band && (
          <Field
            label="Credit score"
            value={String(Math.round(check.creditScore))}
            hint={bandHint || undefined}
            warning={band.warning}
          />
        )}
        {collectsOccupation(check) && check.occupation && (
          <Field label="Occupation" value={check.occupation} />
        )}
        {check.monthlyIncome > 0 && (
          <Field label="Monthly income" value={formatRupees(check.monthlyIncome)} />
        )}
        {check.product && <Field label="Product code" value={check.product} />}
      </dl>
    </Section>
  );
};

export const BreakdownPanel = ({ check }: { check: EligibilityCheck }) => {
  const incomeModel = hasIncomeModel(check);
  const steps = calculationSteps(check);
  const formula = loanFormula(check);

  return (
    <Section
      title="How the amount was calculated"
      subtitle={
        check.lease
          ? "Rent → net rent → supported EMI, then the two caps"
          : incomeModel
            ? "Income → FOIR → EMI headroom → amount caps"
            : "Every cap on the amount, smallest one decides"
      }
    >
      <ol className="grid gap-2.5 sm:grid-cols-2">
        {steps.map((step, index) => (
          <li
            key={`${index}-${step.label}`}
            className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-2.5"
          >
            <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white text-[10px] font-bold text-slate-500 ring-1 ring-slate-200">
              {index + 1}
            </span>
            <span className="min-w-0">
              <span className="block text-[10px] font-bold uppercase tracking-wide text-slate-400">
                {step.label}
              </span>
              <span className="mt-0.5 block text-sm font-bold tabular-nums text-slate-800">
                {step.value}
              </span>
              {step.hint && (
                <span className="mt-0.5 block text-[10px] leading-snug text-slate-400">
                  {step.hint}
                </span>
              )}
            </span>
          </li>
        ))}
      </ol>

      {check.foirIncome > 0 && (
        <p className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-[11px] leading-relaxed text-slate-400">
          Max EMI = FOIR income × {foirCapPercent(check) ?? 70}% · EMI headroom = Max EMI − existing
          EMI.
          {check.property && check.property.rentCounted > 0 &&
            " In rented-out LAP, only 75% of the rent is added to counted income."}
        </p>
      )}

      {formula && (
        <p className="mt-2 rounded-lg bg-slate-50 px-3 py-2 text-[11px] leading-relaxed text-slate-500">
          <span className="font-semibold text-slate-600">Formula: </span>
          {formula}
        </p>
      )}
    </Section>
  );
};

export const CapsPanel = ({ check }: { check: EligibilityCheck }) => {
  /* LRD me income model nahi hota, par uske rent/property caps hi poora result hain. */
  if (check.caps.length === 0 || (!hasIncomeModel(check) && !check.lease)) return null;

  const maxCap = check.caps.reduce((max, cap) => Math.max(max, cap.value), 0);

  return (
    <Section
      title="Amount caps"
      subtitle="The smallest cap decides the final amount"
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
                    className={`h-full rounded-full ${isBinding ? "bg-amber-400" : "bg-slate-300"}`}
                    style={{ width: `${width}%` }}
                  />
                </div>
              </li>
            );
          })}
      </ul>
    </Section>
  );
};

/* Home loan — the form's property value and co-applicant. The 90% cap already
   appears in the amount caps panel, so it is not repeated here. */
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
  const leaseLeft = years > 0 ? `${years} yr${restMonths ? ` ${restMonths} mo` : ""}` : `${restMonths} mo`;

  return (
    <Section title="Lease rental discounting" subtitle="Rent, lease left and the property behind it">
      <dl className="grid grid-cols-2 gap-x-4 gap-y-3.5 sm:grid-cols-3">
        <Field
          label="Monthly rent"
          value={formatRupees(lease.rent)}
          hint={`${formatRupees(lease.annualRent)} a year`}
        />
        <Field
          label="Lease left"
          value={leaseLeft}
          hint="The loan cannot outrun the lease"
        />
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
   are the bank's caps, so they appear separately. Final = the smallest of the
   three. */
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
          <Wallet size={11} /> 1 · Loan capacity from income
          {isBinding(incomeCap) && <BindingBadge />}
        </p>
        <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-4">
          {check.monthlyIncome > 0 && (
            <Field
              label="Borrower income"
              value={formatRupees(check.monthlyIncome)}
              hint="Monthly, net"
            />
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
            <Field
              label="Max EMI allowed"
              value={formatRupees(check.maxEmi)}
              hint="FOIR income × FOIR %"
            />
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
            Market value {formatRupees(commercial.propertyValue)} — the bank funds only {commercial.ltvPercent}% of this.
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

export const RecordPanel = ({ check }: { check: EligibilityCheck }) => (
  <Section title="Record" subtitle="Server-side identifiers">
    <dl className="space-y-3.5">
      <Field label="Check no." value={check.checkNo || "—"} />
      <Field label="Checked at" value={dateTime(check.checkedAt)} />
      <Field label="Product" value={check.productLabel} />
      <Field label="Product key" value={check.productKey || check.product || "—"} />
      {check.decision && (
        <Field
          label="Decision"
          value={check.decision.replace(/\b\w/g, (letter) => letter.toUpperCase())}
        />
      )}
      <Field label="Category" value={check.family || "—"} />
      <Field label="Source" value={check.source || "website"} />
      <div>
        <dt className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Record ID</dt>
        <dd className="mt-1 break-all font-mono text-[11px] text-slate-500">{check.id || "—"}</dd>
      </div>
    </dl>
    <p className="mt-4 flex items-start gap-1.5 rounded-lg bg-slate-50 px-2.5 py-2 text-[10px] leading-relaxed text-slate-400">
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
    <Section
      title="Applicant activity"
      subtitle="Checks made with the same mobile / email"
      action={
        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-500">
          {loading ? "…" : history.length}
        </span>
      }
    >
      {loading ? (
        <p className="flex items-center gap-2 text-xs text-slate-400">
          <Loader2 size={12} className="animate-spin" /> Loading history…
        </p>
      ) : others.length === 0 ? (
        <p className="rounded-lg border border-slate-200 bg-slate-50/60 px-3 py-3 text-xs text-slate-500">
          This is the only check for this mobile / email. The client used the calculator once.
        </p>
      ) : (
        <ul className="divide-y divide-slate-100 overflow-hidden rounded-lg border border-slate-200">
          {others.slice(0, 8).map((row) => (
            <li key={row.id}>
              <Link
                to={checkPath(workspacePath, row.id)}
                className="flex items-center justify-between gap-3 px-3 py-2 transition hover:bg-slate-50"
              >
                <span className="min-w-0">
                  <span className="block truncate text-xs font-semibold text-slate-700">
                    {row.productLabel}
                  </span>
                  <span className="block text-[10px] text-slate-400">{dateTime(row.checkedAt)}</span>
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

      {others.length > 8 && (
        <Link
          to={clientHref}
          className={`mt-2 inline-flex items-center gap-1 text-[11px] font-semibold hover:underline ${BRAND_TEXT}`}
        >
          Open full client profile ({history.length} checks) <ArrowUpRight size={11} />
        </Link>
      )}
    </Section>
  );
};

/* This is the eligibility calculator's result — approval happens on the application. */
export const DecisionCard = ({ workspacePath }: { workspacePath: string }) => (
  <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
    <p className="flex items-center gap-2 text-sm font-semibold text-slate-700">
      <Wallet size={15} className="text-sky-700" /> Need a decision?
    </p>
    <p className="mt-1 text-xs leading-relaxed text-slate-500">
      Eligibility is only the calculator's result — final approval happens on the
      customer's loan application.
    </p>
    <Link
      to={`${workspacePath}/customers`}
      className={`mt-2.5 inline-flex items-center gap-1 text-xs font-semibold hover:underline ${BRAND_TEXT}`}
    >
      <ClipboardList size={12} /> Find this customer
    </Link>
  </div>
);

