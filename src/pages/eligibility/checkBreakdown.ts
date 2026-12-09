import {
  formatRupees,
  type EligibilityCheck,
  type EligibilityLease,
} from "../../api/eligibilityChecks";

/*
==========================================
Check breakdown — pure helpers

The detail page used to build its 90+ lines of steps inside its own render.
That logic lives here: no React, no state — one check in, steps out. This keeps
the page small and makes new row types easy to add.
==========================================
*/

interface BreakdownStep {
  label: string;
  value: string;
  hint?: string;
}

/*
Only products whose calculator asks for income / EMI have an income model
(term, commercial-with-income, LAP rent). Project, gold, shares, education and
LRD never run on income — those fields stay 0 in their record, so showing them
as steps would paint the wrong picture.
*/
export const hasIncomeModel = (check: EligibilityCheck): boolean =>
  check.monthlyIncome > 0 ||
  check.existingEmi > 0 ||
  check.maxEmi > 0 ||
  check.foirIncome > 0;

/* Occupation is only asked for term products; the backend stores the default
   "Salaried" for the rest, which is not what the form answered. */
export const collectsOccupation = (check: EligibilityCheck): boolean =>
  check.family === "term";

/* LRD rent discount karke EMI me repay hota hai — income test nahi, par figure
   EMI hi hai. Gold loan bhi 12 mahine ki EMI me repay hota hai, income diye
   bina bhi. Working capital / OD-CC limits EMI me repay nahi hoti. */
export const paysEmi = (check: EligibilityCheck): boolean =>
  hasIncomeModel(check) || check.lease !== null || check.family === "gold";

/* FOIR % the engine applied — the saved foirPercent wins, otherwise the credit
   block's cap (0.7 = 70%). Both come from the record, never from a local guess. */
export const foirCapPercent = (check: EligibilityCheck): number | null =>
  check.foirPercent ??
  (check.credit && check.credit.foirCap > 0 ? Math.round(check.credit.foirCap * 100) : null);

/* What the monthly figure means: EMI where the loan is repaid in EMIs, interest
   at full draw on limits that are not (working capital, OD/CC). */
export const monthlyFigureLabel = (check: EligibilityCheck): string =>
  paysEmi(check) ? "EMI" : "Interest";

/* List rows: income products show income / EMI, the rest show the cap that
   decided the limit instead of a row of zeros the record never used. */
export const listSummary = (check: EligibilityCheck): { primary: string; secondary: string } => {
  if (hasIncomeModel(check)) {
    const secondary = [
      check.annualIncome > 0 ? `${formatRupees(check.annualIncome)}/yr` : "",
      `${monthlyFigureLabel(check)} ${formatRupees(check.existingEmi)}`,
      `net ${formatRupees(check.netIncome)}`,
    ]
      .filter(Boolean)
      .join(" · ");
    return { primary: `${formatRupees(check.monthlyIncome)}/mo`, secondary };
  }

  const monthly = check.monthlyEmi;
  return {
    primary: check.binding || "Indicative limit",
    secondary:
      monthly !== null && monthly > 0
        ? `${monthlyFigureLabel(check)} ${formatRupees(monthly)}/mo`
        : "Turnover / asset based",
  };
};

const CAP_HINTS: Record<string, string> = {
  cost: "Project cost minus promoter contribution",
  asset: "Property value × sanctioned LTV",
  dscr: "Sized from the rent / cash flow at a 1.25× DSCR",
  foir: "Income × FOIR, less the EMIs already running",
  lease: "Present value of the covered net rent over the remaining lease",
};

/* What a cap measures — shown next to each bar in the cap comparison. */
export const capHint = (key: string): string | null => CAP_HINTS[key] ?? null;

const incomeSteps = (check: EligibilityCheck): BreakdownStep[] => {
  const steps: BreakdownStep[] = [];

  if (check.monthlyIncome > 0) {
    steps.push({
      label: "Monthly income",
      value: formatRupees(check.monthlyIncome),
      hint: check.annualIncome > 0 ? `Annual ${formatRupees(check.annualIncome)}` : undefined,
    });
  }

  if (check.property && check.property.rentCounted > 0) {
    steps.push({
      label: "Rental income (75%)",
      value: `+${formatRupees(check.property.rentCounted)}`,
      hint: `75% of the ${formatRupees(check.property.monthlyRent)} rent`,
    });
  }

  if (check.existingEmi > 0) {
    steps.push({
      label: "Existing EMI",
      value: formatRupees(check.existingEmi),
      hint: "Loans already running",
    });
  }

  if (check.monthlyIncome > 0) {
    steps.push({
      label: "Income after EMI",
      value: formatRupees(check.netIncome),
      hint: "Take-home left for a new EMI",
    });
  }

  if (check.foirPercent !== null) {
    steps.push({
      label: "FOIR applied",
      value: `${check.foirPercent}%`,
      hint: `On ${formatRupees(check.foirIncome)} counted income`,
    });
  }

  if (check.maxEmi > 0) {
    steps.push({
      label: "Max EMI allowed",
      value: formatRupees(check.maxEmi),
      hint: "FOIR income × FOIR %",
    });
  }

  if (check.emiHeadroom > 0) {
    steps.push({
      label: "EMI headroom",
      value: formatRupees(check.emiHeadroom),
      hint: "Max EMI − existing EMI",
    });
  }

  return steps;
};

/* Without an income model, the caps alone are the whole calculation. */
const capSteps = (check: EligibilityCheck): BreakdownStep[] =>
  check.caps.map((cap) => ({
    label: cap.label,
    value: formatRupees(cap.value),
    hint: CAP_HINTS[cap.key],
  }));

/* LRD ka deduction aur coverage engine ke lease block se, saved numbers par. */
export const leaseRates = (lease: EligibilityLease) => ({
  deductionPct: lease.rent > 0 ? Math.round((1 - lease.netRent / lease.rent) * 100) : 0,
  coveragePct: lease.netRent > 0 ? Math.round((lease.supportedEmi / lease.netRent) * 100) : 0,
});

/* LRD ke steps sirf rent ke inputs hain — dono caps CapsPanel me alag dikhte hain,
   warna wahi number do jagah repeat hota. */
const leaseSteps = (lease: EligibilityLease): BreakdownStep[] => {
  const { deductionPct, coveragePct } = leaseRates(lease);
  return [
    {
      label: "Monthly rent",
      value: formatRupees(lease.rent),
      hint: `${formatRupees(lease.annualRent)} a year`,
    },
    {
      label: "Net rent",
      value: formatRupees(lease.netRent),
      hint: `After a ${deductionPct}% deduction`,
    },
    {
      label: "Supported EMI",
      value: formatRupees(lease.supportedEmi),
      hint: `${coveragePct}% of the net rent`,
    },
  ];
};

/*
Home, LAP aur LRD ka formula — saved check ke numbers se, taaki admin wahi rule
dekhe jo engine ne lagaya: income par FOIR ya rent discount, phir property
value par LTV cap.
*/
export const loanFormula = (check: EligibilityCheck): string | null => {
  const lease = check.lease;
  if (lease) {
    const { deductionPct, coveragePct } = leaseRates(lease);
    const tenure =
      check.roi !== null && check.tenureMonths !== null
        ? ` at ${check.roi}% p.a. over ${check.tenureMonths} months`
        : "";
    return `Loan = smaller of the present value of ${coveragePct}% of the net rent (${deductionPct}% deducted from the rent) over the remaining lease${tenure} and the property's market value × ${Math.round(lease.ltv * 100)}% LTV.`;
  }

  const property = check.home ?? check.property;
  if (!property) return null;

  const foir = foirCapPercent(check) ?? 70;
  const tenure =
    check.roi !== null && check.tenureMonths !== null
      ? `, at ${check.roi}% p.a. over ${check.tenureMonths} months`
      : "";
  /* Rent aur existing loan sirf LAP ke property block me aate hain. */
  const rent = check.property && check.property.rentCounted > 0 ? " + 75% of the rent" : "";
  const ltv = property.ltvPercent !== null ? ` × ${property.ltvPercent}% LTV` : "";
  const existing =
    check.property && check.property.existingLoan > 0
      ? `, less the ${formatRupees(check.property.existingLoan)} already borrowed against it`
      : "";

  return `Loan = smaller of the loan whose EMI fits ${foir}% of counted income${rent}${tenure} and the property's market value${ltv}${existing}.`;
};

/*
Website ka result card teen figure dikhata hai: eligibility, monthly EMI aur
total interest. Interest API me nahi aata, par EMI × tenure − principal se exact
nikalta hai (₹62,996 × 60 − ₹28,32,000 = ₹9,47,760), isliye ek hi jagah compute
hota hai — dono page yahi use karein.
*/
export const totalInterest = (check: EligibilityCheck): number | null => {
  /* Sirf EMI wale loans par: limits (working capital / OD-CC) me monthly figure
     interest hota hai, wahan yeh formula galat number deta. */
  if (!hasIncomeModel(check)) return null;
  const principal = check.maxLoanAmount;
  const monthly = check.monthlyEmi;
  if (!principal || principal <= 0) return null;
  if (monthly === null || monthly <= 0) return null;
  if (!check.tenureMonths || check.tenureMonths <= 0) return null;
  const interest = Math.round(monthly * check.tenureMonths - principal);
  return interest > 0 ? interest : null;
};

/* "12% p.a. · 5 years" — tenure waise hi jaisa website headline ke neeche likhta hai. */
export const tenureText = (months: number | null): string => {
  if (!months || months <= 0) return "";
  if (months % 12 === 0) {
    const years = months / 12;
    return `${years} year${years === 1 ? "" : "s"}`;
  }
  return `${months} months`;
};

/* "₹90,000 monthly net income, ₹0 of EMIs and a credit score of 700" */
export const sentenceList = (items: string[]): string =>
  items.length <= 1
    ? (items[0] ?? "")
    : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;

/** "How the amount was calculated" — numbered steps, by product. */
export const calculationSteps = (check: EligibilityCheck): BreakdownStep[] => {
  const incomeModel = hasIncomeModel(check);
  const steps = check.lease
    ? leaseSteps(check.lease)
    : incomeModel
      ? incomeSteps(check)
      : capSteps(check);

  steps.push({
    label: incomeModel ? "Loan sanctioned capacity" : "Indicative amount",
    value: formatRupees(check.maxLoanAmount),
    hint:
      check.tenureMonths && check.roi !== null
        ? `${check.tenureMonths} months @ ${check.roi}% p.a.`
        : undefined,
  });

  return steps;
};
