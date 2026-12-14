/**
 * Module access — one list for the type, the labels, validation and the team table.
 *
 * The keys are the same three strings the backend stores in `moduleAccess`
 * (`MODULE_ACCESS_KEYS` in the backend's `adminLoanAccess.js`). To add a module,
 * add it here: the create/edit wizard, the team table, the route guard and the
 * access summary all read this list.
 */
export const ADMIN_MODULES = [
  {
    key: "customers",
    label: "Customers",
    description: "Registered customers list",
  },
  {
    key: "franchises",
    label: "Franchises",
    description: "Franchises, plans & franchise customers",
  },
  {
    key: "eligibility",
    label: "Eligibility checks",
    description: "Website calculator checks — only the ones assigned to this admin",
  },
] as const;

export type ModuleKey = (typeof ADMIN_MODULES)[number]["key"];

export const MODULE_KEYS: readonly ModuleKey[] = ADMIN_MODULES.map((module) => module.key);

export const MODULE_LABEL = Object.fromEntries(
  ADMIN_MODULES.map((module) => [module.key, module.label])
) as Record<ModuleKey, string>;
