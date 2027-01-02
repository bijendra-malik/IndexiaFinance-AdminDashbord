import axiosInstance from "./axiosInstance";
import type { PersonalLoan } from "./personalLoans";
import { parseAdminUpdates, type AdminUpdate } from "../types/admin.types";
import { toStatusRecommendation } from "./adminUpdates";

// ── Types ────────────────────────────────────────────────────────────────────

export interface Customer {
  _id: string;
  /** Human-facing customer number (for example CUST000046); `_id` remains the API lookup key. */
  customerId?: string;
  name: string;
  mobile: string;
  email: string;
  isVerified: boolean;
  isActive: boolean;
  role: string;
  lastLogin: string | null;
  createdAt: string;
  updatedAt: string;
  dob?: string;
  continent?: string;
  country?: string;
  state?: string;
  city?: string;
  pincode?: string;
  panNumber?: string;
  aadhaarNumber?: string;
  aadhaar?: string;
  package?: string;
  /** Admin work trail — verification, correction, flag, escalation, status. */
  adminUpdates?: AdminUpdate[];
  /** Latest pending decision suggested by a regular admin (super admin ke liye). */
  statusRecommendation?: import("../types/admin.types").StatusRecommendation | null;
}

export interface CustomerApplicationGroup {
  product: string;
  count: number;
  applications: PersonalLoan[];
}

// ── Helpers ──────────────────────────────────────────────────────────────────

export { getApiErrorMessage } from "../utils/apiError";

// ── API Calls ────────────────────────────────────────────────────────────────

const recordOf = (value: unknown): Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};

const optionalText = (value: unknown): string | undefined =>
  typeof value === "string" || typeof value === "number" ? String(value) : undefined;

const toCustomer = (value: unknown): Customer => {
  const item = recordOf(value);
  return {
    _id: optionalText(item._id ?? item.id) ?? "",
    customerId: optionalText(item.customerId ?? item.customer_id),
    name: optionalText(item.name ?? item.fullName) ?? "",
    mobile: optionalText(item.mobile ?? item.phone) ?? "",
    email: optionalText(item.email) ?? "",
    isVerified: item.isVerified === true,
    isActive: item.isActive === true,
    role: optionalText(item.role) ?? "Customer",
    lastLogin: optionalText(item.lastLogin) ?? null,
    createdAt: optionalText(item.createdAt) ?? "",
    updatedAt: optionalText(item.updatedAt) ?? "",
    dob: optionalText(item.dob),
    continent: optionalText(item.continent),
    country: optionalText(item.country),
    state: optionalText(item.state),
    city: optionalText(item.city),
    pincode: optionalText(item.pincode ?? item.pinCode),
    panNumber: optionalText(item.panNumber ?? item.pan),
    aadhaarNumber: optionalText(item.aadhaarNumber ?? item.aadharNumber),
    aadhaar: optionalText(item.aadhaar ?? item.aadhar),
    package: optionalText(item.package ?? item.packageName),
    adminUpdates: parseAdminUpdates(item.adminUpdates),
    statusRecommendation: toStatusRecommendation(item.statusRecommendation),
  };
};

export const getCustomers = async (params?: {
  search?: string;
  isActive?: boolean;
}): Promise<Customer[]> => {
  const res = await axiosInstance.get<unknown>("/customers", { params });
  const root = recordOf(res.data);
  const nested = recordOf(root.data);
  const list = Array.isArray(res.data)
    ? res.data
    : [root.customers, root.users, root.data, root.results, nested.customers, nested.users, nested.results]
      .find(Array.isArray);
  if (!Array.isArray(list)) {
    throw new Error("Unexpected response while loading customer accounts.");
  }
  return list.map(toCustomer).filter((customer) => customer._id);
};

export const updateCustomerStatus = async (
  id: string,
  isActive: boolean,
  note?: string
): Promise<void> => {
  await axiosInstance.patch(`/customers/${encodeURIComponent(id)}/status`, {
    isActive,
    ...(note && note.trim() ? { note: note.trim() } : {}),
  });
};

/**
 * POST /api/admin/customers/:id/updates
 * Sirf regular admin likh sakta hai (super admin ko 403 milta hai).
 */
export const addCustomerUpdate = async (
  id: string,
  payload: { text: string; tag?: string; suggestedStatus?: string }
): Promise<AdminUpdate[]> => {
  /* Response loan jaisa hi shape deta hai: `{ success, message, customer }`. */
  const res = await axiosInstance.post<{ customer?: { adminUpdates?: unknown } }>(
    `/customers/${encodeURIComponent(id)}/updates`,
    payload
  );
  return parseAdminUpdates(res.data?.customer?.adminUpdates) ?? [];
};

export const getCustomer = async (id: string): Promise<Customer> => {
  const res = await axiosInstance.get<unknown>(`/customers/${encodeURIComponent(id)}`);
  const root = recordOf(res.data);
  const nested = recordOf(root.data);
  const item = root.customer ?? root.user ?? nested.customer ?? nested.user ?? root.data ?? res.data;
  const customer = toCustomer(item);
  if (!customer._id) throw new Error("Unexpected response while loading customer details.");
  return customer;
};

/** Fetch every loan application submitted by a customer, grouped by product. */
export const getCustomerApplications = async (
  id: string
): Promise<CustomerApplicationGroup[]> => {
  const res = await axiosInstance.get<{
    success?: boolean;
    data?: CustomerApplicationGroup[];
  }>(`/customers/${encodeURIComponent(id)}/applications`);
  if (!Array.isArray(res.data?.data)) {
    throw new Error("Unexpected response while loading customer applications.");
  }
  return res.data.data;
};

export interface CustomerOverviewLoan {
  _id: string;
  applicationNo: string | null;
  loanAmount: number | null;
  status: string;
  stage: string;
  step: number;
  submittedAt: string | null;
  decisionAt: string | null;
  adminNote: string;
}

export interface CustomerOverviewGroup {
  product: string;
  label: string;
  count: number;
  applications: CustomerOverviewLoan[];
}

export interface CustomerOverview {
  customer: Customer;
  loans: {
    total: number;
    byStatus: Record<string, number>;
    data: CustomerOverviewGroup[];
  };
}

/**
 * GET /api/admin/customers/:id/overview
 * Customer + uske loans ka product-wise summary (read-only). Jo products admin
 * ko assigned hain unhi ke applications aate hain.
 */
export const getCustomerOverview = async (id: string): Promise<CustomerOverview> => {
  const res = await axiosInstance.get<{
    customer?: unknown;
    loans?: { total?: number; byStatus?: Record<string, number>; data?: CustomerOverviewGroup[] };
  }>(`/customers/${encodeURIComponent(id)}/overview`);

  const customer = toCustomer(res.data?.customer);
  if (!customer._id) throw new Error("Unexpected response while loading the customer overview.");

  const loans = res.data?.loans;
  return {
    customer,
    loans: {
      total: typeof loans?.total === "number" ? loans.total : 0,
      byStatus: loans?.byStatus ?? {},
      data: Array.isArray(loans?.data) ? loans.data : [],
    },
  };
};

/** DELETE /api/admin/customers/:id — permanently remove the account (backend also removes its closed applications; 409 while Submitted/Pending ones exist) */
export const deleteCustomer = async (id: string): Promise<void> => {
  await axiosInstance.delete(`/customers/${encodeURIComponent(id)}`);
};
