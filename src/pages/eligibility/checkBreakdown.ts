import { formatRupees, type EligibilityCheck } from "../../api/eligibilityChecks";

/*
==========================================
Check breakdown — pure helpers

Detail page pehle apne render ke andar 90+ lines me steps bana raha tha. Wo
logic yahan hai: koi React nahi, koi state nahi — sirf ek check andar, steps
bahar. Isse page chhota rehta hai aur nayi row types add karna aasan hai.
==========================================
*/

export interface BreakdownStep {
  label: string;
  value: string;
  hint?: string;
}

/*
Income model sirf un products ka hai jahan calculator income / EMI poochta hai
(term, commercial-with-income, LAP rent). Project, gold, shares, education aur
LRD income par chalte hi nahi — unke record me ye fields 0 rehte hain, isliye
unhe steps me dikhana galat tasveer deta tha.
*/
export const hasIncomeModel = (check: EligibilityCheck): boolean =>
  check.monthlyIncome > 0 ||
  check.existingEmi > 0 ||
  check.maxEmi > 0 ||
  check.foirIncome > 0;

/* Occupation sirf term products me poochha jata hai; baaki me backend default
   "Salaried" store karta hai, jo form ka jawab nahi hai. */
export const collectsOccupation = (check: EligibilityCheck): boolean =>
  check.family === "term";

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
      hint: `Rent ${formatRupees(check.property.monthlyRent)} ka 75%`,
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

/* Income-based model na ho to caps hi poora calculation hain. */
const capSteps = (check: EligibilityCheck): BreakdownStep[] =>
  check.caps.map((cap) => ({
    label: cap.label,
    value: formatRupees(cap.value),
    hint: CAP_HINTS[cap.key],
  }));

/** "Amount kaise nikla" — numbered steps, product ke hisaab se. */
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
