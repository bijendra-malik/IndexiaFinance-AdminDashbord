import { formatRupees, type EligibilityCheck } from "../../api/eligibilityChecks";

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

/* What the monthly figure means: EMI where income is tested, interest at full
   draw on limits that are not repaid in EMIs (working capital, OD/CC). */
export const monthlyFigureLabel = (check: EligibilityCheck): string =>
  hasIncomeModel(check) ? "EMI" : "Interest";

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

  const monthly = check.emi;
  return {
    primary: check.binding || "Indicative limit",
    secondary:
      monthly !== null && monthly > 0
        ? `Interest ${formatRupees(monthly)}/mo`
        : "Turnover / asset based",
  };
};

const CAP_HINTS: Record<string, string> = {
  cost: "Project cost minus promoter contribution",
  asset: "Property value × sanctioned LTV",
  dscr: "Sized from the rent / cash flow at a 1.25× DSCR",
  foir: "Income × FOIR, less the EMIs already running",
};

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

/*
Home aur LAP ka formula — saved check ke numbers se, taaki admin wahi rule
dekhe jo engine ne lagaya: income par FOIR, phir property value par LTV cap.
*/
export const loanFormula = (check: EligibilityCheck): string | null => {
  const foir = check.foirPercent ?? 70;
  const tenurePart =
    check.roi !== null && check.tenureMonths !== null
      ? `, at ${check.roi}% p.a. over ${check.tenureMonths} months`
      : "";

  if (check.home) {
    return `Loan = smaller of the loan whose EMI fits ${foir}% of counted income${tenurePart} and ${check.home.ltvPercent || 90}% of the property's market value.`;
  }

  const property = check.property;
  if (property) {
    const rentPart = property.rentCounted > 0 ? " + 75% of the rent" : "";
    const ltvPart = property.ltvPercent ? `${property.ltvPercent}% of` : "the LTV applied to";
    const existingPart =
      property.existingLoan > 0
        ? `, less the ${formatRupees(property.existingLoan)} already borrowed against it`
        : "";
    return `Loan = smaller of the loan whose EMI fits ${foir}% of counted income${rentPart}${tenurePart} and ${ltvPart} the property's market value${existingPart}.`;
  }

  return null;
};

/** "How the amount was calculated" — numbered steps, by product. */
export const calculationSteps = (check: EligibilityCheck): BreakdownStep[] => {
  const incomeModel = hasIncomeModel(check);
  const steps = incomeModel ? incomeSteps(check) : capSteps(check);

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
