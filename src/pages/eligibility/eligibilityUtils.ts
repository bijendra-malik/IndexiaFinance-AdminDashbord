import type { EligibilityCheck } from "../../api/eligibilityChecks";

/*
==========================================
Eligibility page helpers

List page, client page aur check-detail page teeno ko ek hi numbers chahiye —
isliye city naming, LTV basis, property cap, dates aur client grouping yahan
ek jagah rehte hain. Warna teen copies alag-alag drift kar jaati hain.
==========================================
*/

export const BRAND = "linear-gradient(135deg, rgb(6,106,156), rgb(38,174,144))";

/* Brand ka text aur soft background — pehle ye strings har file me 8-10 baar
   copy-paste thi, ek hex badalne par sab jagah dhoondhna padta tha. */
export const BRAND_TEXT = "text-[rgb(6,106,156)]";
export const BRAND_SOFT = "bg-[rgba(6,106,156,0.08)]";
/* Hover sirf tab kaam karta hai jab poora class literal ho — isliye alag token. */
export const BRAND_HOVER_TEXT = "hover:text-[rgb(6,106,156)]";

/*
LAP property: City ki asli value select ka label hai — Metropolitan / Large
City / Smaller Town (LTV me 0 / 5 / 10% cut). Sirf purane records me A / B / C
pada hai, isliye unko naam me badalte hain.
*/
const CITY_NAMES: Record<string, string> = {
  a: "Metropolitan",
  metropolitan: "Metropolitan",
  b: "Large City",
  "large city": "Large City",
  c: "Smaller Town",
  "smaller town": "Smaller Town",
};

export const cityNameOf = (value: string) =>
  CITY_NAMES[value.trim().toLowerCase()] || value.trim();

export const cityLabel = (value: string) => cityNameOf(value) || "—";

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

/* "Residential 80% − 10% city cut" — LTV kaise bana, ek line me. */
export const propertyLtvBasis = (property: { type: string; city: string }) => {
  const type = property.type || "Residential";
  const base = PROPERTY_LTV_BASE[type] ?? 70;
  const cut = CITY_LTV_CUT[cityNameOf(property.city)] ?? 0;
  return cut > 0 ? `${type} ${base}% − ${cut}% city cut` : `${type} ${base}%`;
};

/* Property cap = engine ka asset cap (market value × LTV − existing loan). */
export const propertyCapOf = (check: EligibilityCheck) => {
  const property = check.property;
  if (!property) return 0;
  const asset = check.caps.find((cap) => cap.key === "asset");
  if (asset) return asset.value;
  return Math.max(
    0,
    Math.round(property.marketValue * ((property.ltvPercent ?? 0) / 100) - property.existingLoan)
  );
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

export const dateOnly = (value?: string | null) => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
};

export const initialsOf = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("") || "?";

/* Har rejected check ka ek rule hota hai — code ko padhne layak label me badlo. */
export const reasonCodeLabel = (code: string) =>
  code
    .toLowerCase()
    .split("_")
    .join(" ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());

/*
Ek hi client ke saare checks — same mobile ya email = same client. Isse list me
Ravi Kumar ki 15 rows ki jagah ek row aati hai, aur andar uske sab checks.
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
    if (!group.lastCheckAt && check.checkedAt) group.lastCheckAt = check.checkedAt;
  }

  return [...groups.values()];
};

/** Client key (mobile / email / name) se route safe banata hai. */
export const clientPath = (workspacePath: string, key: string) =>
  `${workspacePath}/eligibility-checks/client/${encodeURIComponent(key)}`;

/** Ek check ka full-detail page. */
export const checkPath = (workspacePath: string, id: string) =>
  `${workspacePath}/eligibility-checks/${encodeURIComponent(id)}`;
