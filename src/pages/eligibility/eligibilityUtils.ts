import type { EligibilityCheck } from "../../api/eligibilityChecks";
import { paysEmi } from "./checkBreakdown";

/*
==========================================
Eligibility page helpers

The list page, client page and check-detail page all need the same numbers — so
city naming, LTV basis, property cap, dates and client grouping live in one
place here. Otherwise three copies drift apart.
==========================================
*/

export const BRAND = "linear-gradient(135deg, rgb(6,106,156), rgb(38,174,144))";

/* Brand text and soft background — these strings used to be copy-pasted 8-10
   times per file, so changing one hex meant hunting everywhere. */
export const BRAND_TEXT = "text-[rgb(6,106,156)]";
export const BRAND_SOFT = "bg-[rgba(6,106,156,0.08)]";
/* Hover only works when the whole class is a literal — hence a separate token. */
export const BRAND_HOVER_TEXT = "hover:text-[rgb(6,106,156)]";

/*
LAP property: the city's real value is the select label — Metropolitan / Large
City / Smaller Town (a 0 / 5 / 10% LTV cut). Only old records hold A / B / C,
so those are mapped to the names.
*/
const CITY_NAMES: Record<string, string> = {
  a: "Metropolitan",
  metropolitan: "Metropolitan",
  b: "Large City",
  "large city": "Large City",
  c: "Smaller Town",
  "smaller town": "Smaller Town",
};

const cityNameOf = (value: string) =>
  CITY_NAMES[value.trim().toLowerCase()] || value.trim();

export const cityLabel = (value: string) => cityNameOf(value) || "—";

/*
Credit score bands: the floor stops the estimate, while the three bands above
it only label the 70% FOIR the engine applies to every one of them.
*/
export const CREDIT_FLOOR = 650;

/* Callers show this only when a score was entered (creditScore > 0). */
export const creditBand = (score: number): { label: string; warning: boolean } => {
  if (score < CREDIT_FLOOR) return { label: `Below ${CREDIT_FLOOR} · no estimate`, warning: true };
  const label =
    score >= 750
      ? "750 and above · excellent"
      : score >= 700
        ? "700 to 749 · good"
        : "650 to 699 · fair";
  return { label, warning: false };
};

const PROPERTY_LTV_BASE: Record<string, number> = {
  Residential: 80,
  Commercial: 70,
  Industrial: 65,
  Other: 70,
};

const CITY_LTV_CUT: Record<string, number> = {
  Metropolitan: 0,
  "Large City": 5,
  "Smaller Town": 10,
};

/* "Residential 80% − 10% city cut" — how the LTV was built, in one line. */
export const propertyLtvBasis = (property: { type: string; city: string }) => {
  const type = property.type || "Residential";
  const base = PROPERTY_LTV_BASE[type] ?? 70;
  const cut = CITY_LTV_CUT[cityNameOf(property.city)] ?? 0;
  return cut > 0 ? `${type} ${base}% − ${cut}% city cut` : `${type} ${base}%`;
};

export const count = (value: number) => value.toLocaleString("en-IN");

export const percentOf = (part: number, total: number) => (total > 0 ? (part / total) * 100 : 0);

export const dateTime = (value?: string | null) => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

/* Date of birth is a calendar date, not a moment — no time part. */
export const dateOnly = (value?: string | null) => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

export const initialsOf = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("") || "?";

/* Every rejected check has a rule — turn the code into a readable label. */
export const reasonCodeLabel = (code: string) =>
  code
    .toLowerCase()
    .split("_")
    .join(" ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());

/*
All checks of one client — same mobile or email = same client. So the list shows
one row instead of Ravi Kumar's 15, with all his checks inside.
*/
export type ClientGroup = {
  key: string;
  name: string;
  mobile: string;
  emails: string[];
  checks: EligibilityCheck[];
  eligible: number;
  lastCheckAt: string | null;
  products: string[];
};

export const clientKeyOf = (check: EligibilityCheck) =>
  check.mobile.trim() || check.email.trim().toLowerCase() || check.name.trim().toLowerCase();

export const groupChecksByClient = (checks: EligibilityCheck[]): ClientGroup[] => {
  const groups = new Map<string, ClientGroup>();

  for (const check of checks) {
    const key = clientKeyOf(check);
    if (!key) continue;

    let group = groups.get(key);
    if (!group) {
      group = {
        key,
        name: check.name || "Unnamed",
        mobile: check.mobile,
        emails: [],
        checks: [],
        eligible: 0,
        lastCheckAt: null,
        products: [],
      };
      groups.set(key, group);
    }

    group.checks.push(check);
    if (check.email && !group.emails.includes(check.email)) group.emails.push(check.email);
    if (check.eligible) group.eligible += 1;
    if (check.productLabel && !group.products.includes(check.productLabel)) {
      group.products.push(check.productLabel);
    }
    /* Newest check wins — the API order must not decide "last check". */
    if (
      check.checkedAt &&
      (!group.lastCheckAt || new Date(check.checkedAt) > new Date(group.lastCheckAt))
    ) {
      group.lastCheckAt = check.checkedAt;
    }
  }

  return [...groups.values()];
};

/* Small money label in the income / EMI sub-lines — "EMI ₹10K · Net ₹90K". */
export const compactRupees = (value: number): string => {
  if (!value) return "₹0";
  if (value >= 100000) {
    const lakhs = value / 100000;
    return `₹${lakhs.toFixed(lakhs % 1 === 0 ? 0 : 1)}L`;
  }
  if (value >= 1000) return `₹${Math.round(value / 1000)}K`;
  return `₹${Math.round(value)}`;
};

/*
Max loan for every row — eligible or not. The saved amount wins; when a
rejected check kept no amount but did save the EMI, rate and tenure, the
principal is derived from that EMI with the same amortisation formula.
*/
export const loanAmountOf = (check: EligibilityCheck): number | null => {
  if (check.maxLoanAmount !== null && check.maxLoanAmount > 0) return check.maxLoanAmount;
  if (!paysEmi(check)) return null;

  const { monthlyEmi, roi, tenureMonths } = check;
  if (!monthlyEmi || !roi || !tenureMonths) return null;

  const monthlyRate = roi / 12 / 100;
  const growth = Math.pow(1 + monthlyRate, tenureMonths);
  return Math.round((monthlyEmi * (growth - 1)) / (monthlyRate * growth));
};

/** Makes a route-safe path from the client key (mobile / email / name). */
export const clientPath = (workspacePath: string, key: string) =>
  `${workspacePath}/eligibility-checks/client/${encodeURIComponent(key)}`;

/** The full-detail page of one check. */
export const checkPath = (workspacePath: string, id: string) =>
  `${workspacePath}/eligibility-checks/${encodeURIComponent(id)}`;
