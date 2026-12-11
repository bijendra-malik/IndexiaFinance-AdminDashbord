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
All checks of one customer — the same phone OR the same email means the same
person, so the list shows one row instead of eight, with every product check
inside the profile.

Matching is a union: one check may carry the phone and another the email (a
typo or a second number), and both must still land in one profile. When a check
has no phone and no email we fall back to the name, but only for that check.

OTP verification is not stored on these rows, so a phone or email here is just
what the applicant typed — nothing is marked as verified.
*/
export type ClientGroup = {
  key: string;
  /** Name on the newest check — the one the header shows. */
  name: string;
  /** Every different name saved on this profile, newest first. More than one
      means the same phone or email was typed with two names. */
  names: string[];
  /** Main phone (first one seen); other numbers of the same profile follow. */
  mobile: string;
  mobiles: string[];
  emails: string[];
  checks: EligibilityCheck[];
  eligible: number;
  lastCheckAt: string | null;
  products: string[];
};

/** Phone as digits; a country code is dropped so +91 and 0 prefixes match. */
export const phoneKeyOf = (value: string) => {
  const digits = value.replace(/\D/g, "");
  return digits.length > 10 ? digits.slice(-10) : digits;
};

export const emailKeyOf = (value: string) => value.trim().toLowerCase();

/** The phone and email a check can be found by, in that order. */
export const contactKeysOf = (check: EligibilityCheck): string[] =>
  [phoneKeyOf(check.mobile), emailKeyOf(check.email)].filter(Boolean);

export const clientKeyOf = (check: EligibilityCheck) =>
  phoneKeyOf(check.mobile) || emailKeyOf(check.email) || check.name.trim().toLowerCase();

/** True when this check belongs to the profile opened with `key`. */
export const matchesClientKey = (check: EligibilityCheck, key: string) => {
  const needle = key.trim().toLowerCase();
  if (!needle) return false;

  const phone = phoneKeyOf(check.mobile);
  const email = emailKeyOf(check.email);

  if (needle.includes("@")) return email === needle;

  const phoneNeedle = phoneKeyOf(needle);
  if (phoneNeedle.length === 10) return phone === phoneNeedle;

  /* Name only groups a check that has no contact detail at all. */
  return !phone && !email && check.name.trim().toLowerCase() === needle;
};

const compareNewestFirst = (left: EligibilityCheck, right: EligibilityCheck) => {
  const leftTime = left.checkedAt ? new Date(left.checkedAt).getTime() : 0;
  const rightTime = right.checkedAt ? new Date(right.checkedAt).getTime() : 0;
  return rightTime - leftTime;
};

export const groupChecksByClient = (checks: EligibilityCheck[]): ClientGroup[] => {
  /* Union-find: each contact token points at one check, and shared tokens
     join the two checks into the same profile. */
  const parent = checks.map((_, index) => index);

  const find = (index: number): number => {
    let root = index;
    while (parent[root] !== root) root = parent[root];
    while (parent[index] !== root) {
      const next = parent[index];
      parent[index] = root;
      index = next;
    }
    return root;
  };

  const union = (left: number, right: number) => {
    const leftRoot = find(left);
    const rightRoot = find(right);
    if (leftRoot !== rightRoot) parent[rightRoot] = leftRoot;
  };

  const seen = new Map<string, number>();

  checks.forEach((check, index) => {
    /* Phone and email never collide (one is digits, one has @), so they share
       one token space. A check with no contact detail can only match a name. */
    const name = check.name.trim().toLowerCase();
    const keys = contactKeysOf(check);
    const tokens = keys.length > 0 ? keys : name ? [`n:${name}`] : [];

    for (const token of tokens) {
      const known = seen.get(token);
      if (known === undefined) seen.set(token, index);
      else union(known, index);
    }
  });

  const buckets = new Map<number, EligibilityCheck[]>();
  checks.forEach((check, index) => {
    const root = find(index);
    const bucket = buckets.get(root) ?? [];
    bucket.push(check);
    buckets.set(root, bucket);
  });

  return [...buckets.values()].map((rows) => {
    const ordered = [...rows].sort(compareNewestFirst);
    const latest = ordered[0];
    const group: ClientGroup = {
      key: clientKeyOf(latest),
      name: latest.name || "Unnamed",
      names: [],
      mobile: latest.mobile,
      mobiles: [],
      emails: [],
      checks: [],
      eligible: 0,
      lastCheckAt: null,
      products: [],
    };
    const phones = new Set<string>();
    const names = new Set<string>();

    /* Newest first, the order every table on the page uses. */
    for (const check of ordered) {
      group.checks.push(check);

      /* Keep each name once; the same person may type different casing. */
      const name = check.name.trim();
      const nameKey = name.toLowerCase();
      if (name && !names.has(nameKey)) {
        names.add(nameKey);
        group.names.push(name);
      }
      if (check.eligible) group.eligible += 1;
      if (check.productLabel && !group.products.includes(check.productLabel)) {
        group.products.push(check.productLabel);
      }

      /* One chip per number: +91 98765 43210 and 9876543210 are the same. */
      const phone = check.mobile.trim();
      const phoneKey = phoneKeyOf(phone);
      if (phoneKey && !phones.has(phoneKey)) {
        phones.add(phoneKey);
        group.mobiles.push(phone);
      }

      const email = emailKeyOf(check.email);
      if (email && !group.emails.includes(email)) group.emails.push(email);

      if (
        check.checkedAt &&
        (!group.lastCheckAt || new Date(check.checkedAt) > new Date(group.lastCheckAt))
      ) {
        group.lastCheckAt = check.checkedAt;
      }
    }

    /* The first saved number is the one the list and the copy action show. */
    group.mobile = group.mobiles[0] ?? latest.mobile;

    return group;
  });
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
