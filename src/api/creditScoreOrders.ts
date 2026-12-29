import axios from "axios";
import axiosInstance from "./axiosInstance";

/*
==========================================
Credit score orders API (super admin only)

  GET  /api/admin/credit-score-orders                          (paginated list + search/status filter)
  GET    /api/admin/credit-score-orders/:orderId              (order details)
  DELETE /api/admin/credit-score-orders/:orderId              (permanent delete)
  POST   /api/admin/credit-score-orders/:orderId/retry-report { confirm: true }
  GET  /api/credit-score/status/:orderId                      (public poll)

Retry ek verified paid order ke liye hai jiska report
`REPORT_NOT_CONFIGURED` se fail hua tha. Har order par sirf ek retry.
Status endpoint public hai (website result page bhi isi ko poll karta hai),
isliye uske liye alag axios call hai — admin base URL se `/api/admin` hata kar.
==========================================
*/

const ADMIN_BASE = String(axiosInstance.defaults.baseURL || "").replace(/\/+$/, "");
const PUBLIC_BASE = ADMIN_BASE.replace(/\/api\/admin$/, "");

export type CreditScoreOrderStatusValue =
  | "pending_payment"
  | "processing"
  | "ready"
  | "failed";

export interface CreditScoreOrderStatus {
  orderId: string;
  status: CreditScoreOrderStatusValue;
  bureau: string;
  amount: number;
  score: number | null;
  band: { key: string; label: string } | null;
  provider: string;
  checkedAt: string | null;
  message: string;
}

export interface CreditScoreOrderSummary {
  orderId: string;
  status: CreditScoreOrderStatusValue;
  bureau: string;
  bureauLabel: string;
  firstName: string;
  lastName: string;
  mobile: string;
  email: string;
  amount: number;
  payuStatus: string;
  payuHashVerified: boolean;
  paidAt: string | null;
  score: number | null;
  checkedAt: string | null;
  failureReason: string;
  reportRetryAt: string | null;
  canRetry: boolean;
  createdAt: string | null;
}

export interface CreditScoreOrderList {
  orders: CreditScoreOrderSummary[];
  total: number;
  page: number;
  limit: number;
  pages: number;
}

export interface CreditScoreOrderDetails {
  orderId: string;
  status: CreditScoreOrderStatusValue;
  bureau: string;
  bureauLabel: string;
  firstName: string;
  lastName: string;
  mobile: string;
  email: string;
  amount: number;
  consent: boolean;
  consentAt: string | null;
  consentIp: string;
  payuStatus: string;
  payuPaymentId: string;
  payuMode: string;
  payuHashVerified: boolean;
  paidAt: string | null;
  reportRetryAt: string | null;
  reportRetryRequestedBy: string;
  checkedAt: string | null;
  provider: string;
  score: number | null;
  band: { key: string; label: string } | null;
  referenceId: string;
  reportUrl: string;
  reportData: Record<string, unknown> | null;
  failureReason: string;
  failureMessage: string;
  canRetry: boolean;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface RetryPaidReportResult {
  orderId: string;
  status: string;
  message: string;
}

const recordOf = (value: unknown): Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};

const asText = (value: unknown): string =>
  typeof value === "string" ? value : typeof value === "number" ? String(value) : "";

const asNumber = (value: unknown): number | null =>
  typeof value === "number" && Number.isFinite(value) ? value : null;

const asStatus = (value: unknown): CreditScoreOrderStatusValue => {
  const text = asText(value);
  return text === "processing" || text === "ready" || text === "failed" || text === "pending_payment"
    ? text
    : "processing";
};

/** Paginated credit score orders with an optional search text and status filter. */
export const listCreditScoreOrders = async (params: {
  search?: string;
  status?: string;
  page?: number;
  limit?: number;
} = {}): Promise<CreditScoreOrderList> => {
  const { data } = await axiosInstance.get<Record<string, unknown>>(
    "/credit-score-orders",
    {
      params: {
        ...(params.search?.trim() ? { search: params.search.trim() } : {}),
        ...(params.status ? { status: params.status } : {}),
        ...(params.page ? { page: params.page } : {}),
        ...(params.limit ? { limit: params.limit } : {}),
      },
    }
  );
  const rows = Array.isArray(data.orders) ? data.orders : [];
  const orders = rows.map((raw) => {
    const row = recordOf(raw);
    return {
      orderId: asText(row.orderId),
      status: asStatus(row.status),
      bureau: asText(row.bureau),
      bureauLabel: asText(row.bureauLabel),
      firstName: asText(row.firstName),
      lastName: asText(row.lastName),
      mobile: asText(row.mobile),
      email: asText(row.email),
      amount: asNumber(row.amount) ?? 0,
      payuStatus: asText(row.payuStatus),
      payuHashVerified: row.payuHashVerified === true,
      paidAt: asText(row.paidAt) || null,
      score: asNumber(row.score),
      checkedAt: asText(row.checkedAt) || null,
      failureReason: asText(row.failureReason),
      reportRetryAt: asText(row.reportRetryAt) || null,
      canRetry: row.canRetry === true,
      createdAt: asText(row.createdAt) || null,
    };
  });
  const page = asNumber(data.page) ?? params.page ?? 1;
  const limit = asNumber(data.limit) ?? params.limit ?? 20;
  const total = asNumber(data.total) ?? orders.length;
  return {
    orders,
    total,
    page,
    limit,
    pages: asNumber(data.pages) ?? Math.ceil(total / limit),
  };
};

/**
 * Full order record for the super-admin dashboard (customer, payment proof,
 * report result, failure and retry state). 404 when the order does not exist.
 */
export const getCreditScoreOrderDetails = async (
  orderId: string
): Promise<CreditScoreOrderDetails> => {
  const { data } = await axiosInstance.get<Record<string, unknown>>(
    `/credit-score-orders/${encodeURIComponent(orderId)}`
  );
  const band = recordOf(data.band);
  return {
    orderId: asText(data.orderId) || orderId,
    status: asStatus(data.status),
    bureau: asText(data.bureau),
    bureauLabel: asText(data.bureauLabel),
    firstName: asText(data.firstName),
    lastName: asText(data.lastName),
    mobile: asText(data.mobile),
    email: asText(data.email),
    amount: asNumber(data.amount) ?? 0,
    consent: data.consent === true,
    consentAt: asText(data.consentAt) || null,
    consentIp: asText(data.consentIp),
    payuStatus: asText(data.payuStatus),
    payuPaymentId: asText(data.payuPaymentId),
    payuMode: asText(data.payuMode),
    payuHashVerified: data.payuHashVerified === true,
    paidAt: asText(data.paidAt) || null,
    reportRetryAt: asText(data.reportRetryAt) || null,
    reportRetryRequestedBy: asText(data.reportRetryRequestedBy),
    checkedAt: asText(data.checkedAt) || null,
    provider: asText(data.provider),
    score: asNumber(data.score),
    band: band.label ? { key: asText(band.key), label: asText(band.label) } : null,
    referenceId: asText(data.referenceId),
    reportUrl: asText(data.reportUrl),
    reportData:
      data.reportData !== null && typeof data.reportData === "object"
        ? (data.reportData as Record<string, unknown>)
        : null,
    failureReason: asText(data.failureReason),
    failureMessage: asText(data.failureMessage),
    canRetry: data.canRetry === true,
    createdAt: asText(data.createdAt) || null,
    updatedAt: asText(data.updatedAt) || null,
  };
};

/** Permanently delete an order from the database. 409 while it is processing. */
export const deleteCreditScoreOrder = async (orderId: string): Promise<void> => {
  await axiosInstance.delete(`/credit-score-orders/${encodeURIComponent(orderId)}`);
};

/**
 * Start the one-time report retry for a paid order.
 * 400 -> confirm missing, 403 -> not a super admin, 404 -> order not found,
 * 409 -> not eligible or the retry is already used.
 */
export const retryPaidReport = async (orderId: string): Promise<RetryPaidReportResult> => {
  const { data } = await axiosInstance.post<Record<string, unknown>>(
    `/credit-score-orders/${encodeURIComponent(orderId)}/retry-report`,
    { confirm: true }
  );
  return {
    orderId: asText(data.orderId) || orderId,
    status: asText(data.status) || "processing",
    message: asText(data.message),
  };
};

/** Public order status — used to poll after a retry is accepted (202). */
export const getCreditScoreOrderStatus = async (
  orderId: string
): Promise<CreditScoreOrderStatus> => {
  const { data } = await axios.get<Record<string, unknown>>(
    `${PUBLIC_BASE}/api/credit-score/status/${encodeURIComponent(orderId)}`
  );
  const band = recordOf(data.band);
  return {
    orderId: asText(data.orderId) || orderId,
    status: asStatus(data.status),
    bureau: asText(data.bureau),
    amount: asNumber(data.amount) ?? 0,
    score: asNumber(data.score),
    band: band.label ? { key: asText(band.key), label: asText(band.label) } : null,
    provider: asText(data.provider),
    checkedAt: asText(data.checkedAt) || null,
    message: asText(data.message),
  };
};
