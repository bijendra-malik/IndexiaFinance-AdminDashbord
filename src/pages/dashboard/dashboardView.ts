import type { ComponentType } from "react";
import { ShieldCheck, UserRound } from "lucide-react";
import { LOAN_TYPES } from "../../constants/loanTypes";

/** Product rows have no dependable slug, so fall back to matching the label. */
export const productSlug = (row: { slug?: string; label?: string }): string | undefined =>
  row.slug ??
  LOAN_TYPES.find((loan) => loan.label.toLowerCase() === (row.label ?? "").toLowerCase())?.slug;

export type TabId = "products" | "applications" | "updates" | "accounts";

/** Rows shown in the two summary cards; the header "View all" opens the rest. */
export const CARD_ROWS = 5;

export const TABS: { id: TabId; label: string }[] = [
  { id: "products", label: "By Product" },
  { id: "applications", label: "Recent Applications" },
  { id: "updates", label: "Admin Updates" },
  { id: "accounts", label: "Recent Accounts" },
];

/*
Super admin aur regular admin ka dashboard ek jaisa nahi dikhna chahiye — role
ke hisaab se hero, tab accent aur highlight colour badalte hain, layout same
rehta hai.
*/
export interface RoleTheme {
  label: string;
  icon: ComponentType<{ size?: number; className?: string }>;
  gradient: string;
  accent: string;
  soft: string;
}

export const ROLE_THEME: Record<"super" | "admin", RoleTheme> = {
  super: {
    label: "Super admin view",
    icon: ShieldCheck,
    gradient: "linear-gradient(135deg, rgb(6,106,156) 0%, rgb(17,146,138) 58%, rgb(38,174,144) 100%)",
    accent: "rgb(6,106,156)",
    soft: "rgba(6,106,156,0.1)",
  },
  admin: {
    label: "Admin view",
    icon: UserRound,
    gradient: "linear-gradient(135deg, rgb(49,46,129) 0%, rgb(67,56,202) 52%, rgb(14,165,233) 100%)",
    accent: "rgb(67,56,202)",
    soft: "rgba(67,56,202,0.1)",
  },
};
