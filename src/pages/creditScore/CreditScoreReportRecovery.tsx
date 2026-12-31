import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  CreditCard,
  Loader2,
  RefreshCw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import AdminLayout from "../../components/layout/AdminLayout";
import PageHeader from "../../components/common/PageHeader";
import ConfirmDialog from "../../components/common/ConfirmDialog";
import Pagination from "../../components/common/Pagination";
import { useToast } from "../../context/ToastContext";
import { useAuth } from "../../context/AuthContext";
import { getApiErrorMessage } from "../../utils/apiError";
import {
  deleteCreditScoreOrder,
  getCreditScoreOrderDetails,
  getCreditScoreOrderStatus,
  listCreditScoreOrders,
  retryPaidReport,
  type CreditScoreOrderDetails,
  type CreditScoreOrderStatus,
  type CreditScoreOrderStatusValue,
  type CreditScoreOrderSummary,
} from "../../api/creditScoreOrders";

/*
==========================================
Credit Score Orders — all orders + "Retry paid report" (super admin only)

Page khulte hi orders ki table aati hai (GET /api/admin/credit-score-orders).
Search (order ID / naam / mobile / email), status filter aur pagination hai.
Row par click -> order details ka popup khulta hai (customer, payment, report,
retry state, aur bureau ka poora report section-wise).

Retry eligible order par "Retry paid report" -> confirm (provider charge ho
sakti hai) -> POST /api/admin/credit-score-orders/:orderId/retry-report.
  202 -> retry shuru, /api/credit-score/status/:orderId poll karo (2.5 s)
  409 -> order eligible nahi hai ya retry pehle ho chuka hai
Delete -> order DB se permanently delete.
==========================================
*/

const POLL_INTERVAL_MS = 2500;
const POLL_MAX_ATTEMPTS = 40;
const ORDERS_PER_PAGE = 20;

const STATUS_META: Record<
  CreditScoreOrderStatusValue,
  { label: string; badge: string; dot: string }
> = {
  pending_payment: {
    label: "Pending payment",
    badge: "bg-slate-100 text-slate-600 ring-slate-200",
    dot: "bg-slate-400",
  },
  processing: {
    label: "Processing",
    badge: "bg-amber-50 text-amber-700 ring-amber-200",
    dot: "bg-amber-500",
  },
  ready: {
    label: "Ready",
    badge: "bg-emerald-50 text-emerald-700 ring-emerald-200",
    dot: "bg-emerald-500",
  },
  failed: {
    label: "Failed",
    badge: "bg-rose-50 text-rose-700 ring-rose-200",
    dot: "bg-rose-500",
  },
};

const errorStatus = (err: unknown): number | undefined =>
  (err as { response?: { status?: number } })?.response?.status;

const dateTime = (value?: string | null) => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
};

const money = (value: number) =>
  `\u20B9${Number.isFinite(value) ? value.toLocaleString("en-IN") : 0}`;

const titleCase = (key: string) =>
  key
    .replace(/[-_]+/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (char) => char.toUpperCase());

/* Payment status helper: PayU status ke basis pe badge */
const getPaymentStatus = (item: CreditScoreOrderSummary) => {
  if (item.payuHashVerified && item.payuStatus.toLowerCase() === "success") {
    return { label: "Paid", badge: "bg-emerald-50 text-emerald-700 ring-emerald-200", dot: "bg-emerald-500" };
  }
  if (item.payuStatus.toLowerCase() === "failed") {
    return { label: "Failed", badge: "bg-rose-50 text-rose-700 ring-rose-200", dot: "bg-rose-500" };
  }
  return { label: "Pending", badge: "bg-amber-50 text-amber-700 ring-amber-200", dot: "bg-amber-500" };
};

/* Report status helper: payment success ke baad report processing/ready/failed */
const getReportStatus = (item: CreditScoreOrderSummary) => {
  const isPaid = item.payuHashVerified && item.payuStatus.toLowerCase() === "success";
  
  if (!isPaid) {
    return { label: "Awaiting Payment", badge: "bg-slate-100 text-slate-600 ring-slate-200", dot: "bg-slate-400" };
  }
  
  if (item.status === "processing") {
    return { label: "Processing", badge: "bg-blue-50 text-blue-700 ring-blue-200", dot: "bg-blue-500" };
  }
  if (item.status === "ready") {
    return { label: "Ready", badge: "bg-emerald-50 text-emerald-700 ring-emerald-200", dot: "bg-emerald-500" };
  }
  if (item.status === "failed") {
    return { label: "Failed", badge: "bg-rose-50 text-rose-700 ring-rose-200", dot: "bg-rose-500" };
  }
  
  return { label: "Processing", badge: "bg-blue-50 text-blue-700 ring-blue-200", dot: "bg-blue-500" };
};

/* Bureau keys ke readable section naam aur unka order. */
const BUREAU_SECTIONS: { key: string; label: string }[] = [
  { key: "SCORES", label: "Score" },
  { key: "HEADER", label: "Report Header" },
  { key: "REQUEST", label: "Personal Details (Bureau)" },
  { key: "ACCOUNTS-SUMMARY", label: "Accounts Summary" },
  { key: "RESPONSES", label: "Loan Accounts" },
  { key: "INQUIRY-HISTORY", label: "Enquiries" },
  { key: "EMPLOYMENT-DETAILS", label: "Employment Details" },
  { key: "TRENDS", label: "Score History" },
  { key: "PERSONAL-INFO-VARIATION", label: "Personal Info Variations" },
];

const bureauSectionLabel = (key: string) =>
  BUREAU_SECTIONS.find((item) => item.key === key)?.label ?? titleCase(key);

const displayValue = (value: unknown): string => {
  if (value == null || value === "") return "—";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
};

const isPrimitive = (value: unknown) =>
  value == null || typeof value !== "object";

/* Saved order details → same shape as the public status API, so the popup
   shows the saved record before and after a retry. */
const detailsToStatus = (details: CreditScoreOrderDetails): CreditScoreOrderStatus => ({
  orderId: details.orderId,
  status: details.status,
  bureau: details.bureau,
  amount: details.amount,
  score: details.score,
  band: details.band,
  provider: details.provider,
  checkedAt: details.checkedAt,
  message: details.status === "failed" ? details.failureMessage : "",
});

const DetailItem = ({ label, value }: { label: string; value: ReactNode }) => (
  <div className="min-w-0">
    <dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">{label}</dt>
    <dd className="mt-0.5 break-words text-sm text-slate-800">{value || "—"}</dd>
  </div>
);

const StatusBadge = ({
  status,
  spinning = false,
}: {
  status: CreditScoreOrderStatusValue;
  spinning?: boolean;
}) => {
  const meta = STATUS_META[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ${meta.badge}`}
    >
      <span aria-hidden className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
      {meta.label}
      {spinning ? <Loader2 size={12} className="animate-spin" /> : null}
    </span>
  );
};

/*
Bureau raw response (CIBIL / CRIF) ko readable sections me dikhata hai —
raw JSON nahi. Object = key-value grid, object ki array = alag cards.
*/
const ReportBlock = ({ label, value }: { label: string; value: unknown }) => {
  if (Array.isArray(value)) {
    if (value.length === 0) return null;
    if (value.every(isPrimitive)) {
      return (
        <div className="flex flex-wrap gap-1.5">
          {value.map((item, index) => (
            <span
              key={index}
              className="rounded-md bg-slate-100 px-2 py-0.5 text-xs text-slate-700"
            >
              {displayValue(item)}
            </span>
          ))}
        </div>
      );
    }
    return (
      <div className="space-y-3">
        {value.map((item, index) => (
          <div key={index} className="rounded-lg border border-slate-200 bg-white p-3">
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
              {titleCase(label)} {index + 1}
            </p>
            <ReportBlock label={label} value={item} />
          </div>
        ))}
      </div>
    );
  }

  if (value && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>);
    const simple = entries.filter(([, item]) => isPrimitive(item) && item !== "");
    const nested = entries.filter(([, item]) => !isPrimitive(item) && item !== "");

    return (
      <div className="space-y-3">
        {simple.length > 0 ? (
          <dl className="grid grid-cols-1 gap-x-6 gap-y-2 sm:grid-cols-2">
            {simple.map(([key, item]) => (
              <DetailItem key={key} label={titleCase(key)} value={displayValue(item)} />
            ))}
          </dl>
        ) : null}
        {nested.map(([key, item]) => (
          <div key={key}>
            <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              {titleCase(key)}
            </p>
            <ReportBlock label={key} value={item} />
          </div>
        ))}
      </div>
    );
  }

  return <p className="text-sm break-words text-slate-800">{displayValue(value)}</p>;
};

const BureauReport = ({ data }: { data: Record<string, unknown> }) => {
  const dataNode = data.data as Record<string, unknown> | undefined;
  const root =
    (dataNode?.credit_report as Record<string, unknown> | undefined) ??
    dataNode ??
    data;
  const sections = Object.entries(root)
    .filter(
      ([, value]) => value !== null && value !== "" && !(Array.isArray(value) && value.length === 0)
    )
    .sort(([a], [b]) => {
      const order = (key: string) => {
        const index = BUREAU_SECTIONS.findIndex((item) => item.key === key);
        return index === -1 ? BUREAU_SECTIONS.length : index;
      };
      return order(a) - order(b);
    });

  if (sections.length === 0) return null;

  return (
    <div className="mt-5 border-t border-slate-100 pt-5">
      <h4 className="mb-3 text-sm font-bold text-slate-800">Bureau Report Details</h4>
      <div className="space-y-2">
        {sections.map(([key, value]) => (
          <details
            key={key}
            open
            className="rounded-lg border border-slate-200 bg-slate-50/60"
          >
            <summary className="cursor-pointer px-3 py-2 text-xs font-semibold text-slate-700">
              {bureauSectionLabel(key)}
            </summary>
            <div className="border-t border-slate-200 px-3 py-3">
              <ReportBlock label={bureauSectionLabel(key)} value={value} />
            </div>
          </details>
        ))}
      </div>
    </div>
  );
};

const CreditScoreReportRecovery = () => {
  const { showToast } = useToast();
  const { workspacePath } = useAuth();

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  /* Orders table + filters. */
  const [orders, setOrders] = useState<CreditScoreOrderSummary[]>([]);
  const [totalOrders, setTotalOrders] = useState(0);
  const [pages, setPages] = useState(0);
  const [page, setPage] = useState(1);
  const [loadingOrders, setLoadingOrders] = useState(true);
  const [orderSearch, setOrderSearch] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  /* Selected order + details popup. */
  const [selectedId, setSelectedId] = useState("");
  const [popupOpen, setPopupOpen] = useState(false);

  /* Poll state — `token` har naye run par badhta hai (same order dobaara poll ho sake). */
  const [poll, setPoll] = useState<{ orderId: string; token: number } | null>(null);
  const [order, setOrder] = useState<CreditScoreOrderStatus | null>(null);
  const [pollTimedOut, setPollTimedOut] = useState(false);

  /* Full admin record — customer, payment proof, failure and retry state. */
  const [details, setDetails] = useState<CreditScoreOrderDetails | null>(null);
  const [loadingDetails, setLoadingDetails] = useState(false);

  /* Latest row the admin clicked — older details responses must not win. */
  const selectedRef = useRef("");

  const polling = poll !== null;

  /* Search input ko thoda debounce karo. Naya search page 1 se shuru hota hai. */
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(orderSearch.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [orderSearch]);

  useEffect(() => {
    let cancelled = false;

    listCreditScoreOrders({ search, status: statusFilter, page, limit: ORDERS_PER_PAGE })
      .then((result) => {
        if (cancelled) return;
        setOrders(result.orders);
        setTotalOrders(result.total);
        setPages(result.pages);
      })
      .catch((loadError) => {
        if (!cancelled) {
          setOrders([]);
          setTotalOrders(0);
          setPages(0);
          setError(getApiErrorMessage(loadError, "Could not load the orders."));
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingOrders(false);
      });

    return () => {
      cancelled = true;
    };
  }, [search, statusFilter, page, reloadKey]);

  useEffect(() => {
    if (!poll) return;

    let cancelled = false;
    let attempts = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const tick = async () => {
      attempts += 1;
      try {
        const result = await getCreditScoreOrderStatus(poll.orderId);
        if (cancelled || selectedRef.current !== poll.orderId) return;
        setOrder(result);

        if (result.status === "ready" || result.status === "failed") {
          setPoll(null);
          getCreditScoreOrderDetails(poll.orderId)
            .then((fresh) => {
              if (!cancelled && selectedRef.current === poll.orderId) {
                setDetails(fresh);
                setOrder(detailsToStatus(fresh));
              }
              if (!cancelled) setReloadKey((key) => key + 1);
            })
            .catch(() => undefined);
          return;
        }
      } catch (pollError) {
        if (cancelled) return;
        if (attempts >= POLL_MAX_ATTEMPTS) {
          setPoll(null);
          setPollTimedOut(true);
          setError(getApiErrorMessage(pollError, "Could not read the order status."));
          return;
        }
      }

      if (attempts >= POLL_MAX_ATTEMPTS) {
        setPoll(null);
        setPollTimedOut(true);
        return;
      }

      timer = setTimeout(tick, POLL_INTERVAL_MS);
    };

    timer = setTimeout(tick, POLL_INTERVAL_MS);

    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [poll]);

  const stopPoll = () => {
    setPoll(null);
    setPollTimedOut(false);
  };

  const clearSelection = () => {
    selectedRef.current = "";
    setSelectedId("");
    setPopupOpen(false);
    setDetails(null);
    setOrder(null);
    stopPoll();
  };

  const loadDetails = async (id: string): Promise<CreditScoreOrderDetails | null> => {
    const switched = selectedRef.current !== id;
    selectedRef.current = id;
    setSelectedId(id);
    setPopupOpen(true);
    setError("");
    setPollTimedOut(false);

    /* Selecting another order stops the old order's poll, so its result
       cannot overwrite the newly selected order. The details jump too: old
       order details under a new row would look like the wrong record. */
    if (switched) {
      setPoll(null);
      setDetails(null);
      setOrder(null);
    }
    setLoadingDetails(true);

    try {
      const data = await getCreditScoreOrderDetails(id);
      if (selectedRef.current !== id) return null;
      setDetails(data);
      setOrder(detailsToStatus(data));
      return data;
    } catch (detailsError) {
      if (selectedRef.current !== id) return null;
      setDetails(null);
      setOrder(null);
      setError(
        errorStatus(detailsError) === 404
          ? `No order found for ${id}.`
          : getApiErrorMessage(detailsError, "Could not load the order details.")
      );
      return null;
    } finally {
      if (selectedRef.current === id) setLoadingDetails(false);
    }
  };

  const startPolling = (id: string) => {
    setPollTimedOut(false);
    setPoll((current) => ({ orderId: id, token: (current?.token ?? 0) + 1 }));
  };

  const openRetryConfirm = () => {
    if (!details || !details.canRetry) return;
    setError("");
    setConfirmOpen(true);
  };

  const handleConfirm = async () => {
    const targetId = details?.orderId || "";
    if (!targetId) return;
    setSubmitting(true);
    setError("");

    try {
      const result = await retryPaidReport(targetId);
      setConfirmOpen(false);
      setDetails((current) =>
        current && current.orderId === result.orderId
          ? {
              ...current,
              status: "processing",
              reportRetryAt: new Date().toISOString(),
              failureReason: "",
              failureMessage: "",
              canRetry: false,
            }
          : current
      );
      setOrder({
        orderId: result.orderId,
        status: "processing",
        bureau: "",
        amount: 0,
        score: null,
        band: null,
        provider: "",
        checkedAt: null,
        message: "",
      });
      showToast(result.message || "Report retry started.", "success");
      startPolling(result.orderId);
    } catch (requestError) {
      setConfirmOpen(false);
      const status = errorStatus(requestError);
      const message = getApiErrorMessage(requestError, "Could not retry the report.");
      setError(
        status === 409
          ? `${message} This order is not eligible for a retry, or the one retry is already used.`
          : message
      );
      showToast(message, "error");
    } finally {
      setSubmitting(false);
    }
  };

  const checkStatusAgain = () => {
    if (!order) return;
    setError("");
    startPolling(order.orderId);
  };

  const handleDelete = async () => {
    const targetId = details?.orderId || "";
    if (!targetId) return;
    setDeleting(true);
    setError("");

    try {
      await deleteCreditScoreOrder(targetId);
      setDeleteOpen(false);
      clearSelection();
      showToast(`Order ${targetId} deleted permanently.`, "success");
      /* Agar is page ka last order tha to pichhle page par jao. */
      if (orders.length === 1 && page > 1) setPage((current) => current - 1);
      else setReloadKey((key) => key + 1);
    } catch (deleteError) {
      setDeleteOpen(false);
      const message = getApiErrorMessage(deleteError, "Could not delete the order.");
      setError(message);
      showToast(message, "error");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <AdminLayout>
      <PageHeader
        icon={CreditCard}
        title="Credit Reports & Payments"
        subtitle="Track customer credit report orders with payment verification and report delivery status. Paid orders with provider failures can be retried once."
      />

      {error && !popupOpen ? (
        <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-sm text-rose-700">
          {error}
        </div>
      ) : null}

      <div className="rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-sm font-bold text-slate-800">Orders</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Super admin only. Click an order to see full details.
            </p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative">
              <Search
                size={14}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                id="credit-score-order-search"
                value={orderSearch}
                onChange={(event) => setOrderSearch(event.target.value)}
                placeholder="Search order ID, name, mobile or email"
                autoComplete="off"
                spellCheck={false}
                aria-label="Filter orders"
                className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-[rgba(0,102,153,0.4)] sm:w-72"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(event) => {
                setStatusFilter(event.target.value);
                setPage(1);
              }}
              aria-label="Filter by status"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-[rgba(0,102,153,0.4)]"
            >
              <option value="">All statuses</option>
              <option value="failed">Failed</option>
              <option value="processing">Processing</option>
              <option value="ready">Ready</option>
              <option value="pending_payment">Pending payment</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[1000px] text-left text-sm">
            <thead className="border-b border-slate-200 bg-gradient-to-r from-slate-50 to-slate-100">
              <tr>
                <th className="px-5 py-3 text-left text-[10px] font-bold uppercase tracking-wider text-slate-600">Order ID</th>
                <th className="px-3 py-3 text-left text-[10px] font-bold uppercase tracking-wider text-slate-600">Customer</th>
                <th className="px-3 py-3 text-left text-[10px] font-bold uppercase tracking-wider text-slate-600">Bureau</th>
                <th className="px-3 py-3 text-left text-[10px] font-bold uppercase tracking-wider text-slate-600">Amount</th>
                <th className="px-3 py-3 text-left text-[10px] font-bold uppercase tracking-wider text-slate-600">Payment</th>
                <th className="px-3 py-3 text-left text-[10px] font-bold uppercase tracking-wider text-slate-600">Report</th>
                <th className="px-3 py-3 text-left text-[10px] font-bold uppercase tracking-wider text-slate-600">Score</th>
                <th className="px-3 py-3 text-left text-[10px] font-bold uppercase tracking-wider text-slate-600">Failure</th>
                <th className="px-5 py-3 text-left text-[10px] font-bold uppercase tracking-wider text-slate-600">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loadingOrders && orders.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-5 py-16 text-center">
                    <div className="flex flex-col items-center gap-3">
                      <div className="relative">
                        <div className="h-12 w-12 rounded-full border-4 border-slate-200"></div>
                        <div className="absolute inset-0 h-12 w-12 animate-spin rounded-full border-4 border-transparent border-t-blue-600"></div>
                      </div>
                      <p className="text-sm font-medium text-slate-600">Loading orders...</p>
                    </div>
                  </td>
                </tr>
              ) : orders.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-5 py-16 text-center">
                    <div className="flex flex-col items-center gap-3">
                      <div className="flex h-16 w-16 items-center justify-center rounded-full bg-slate-100">
                        <CreditCard size={32} className="text-slate-400" />
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-slate-700">No orders found</p>
                        <p className="mt-1 text-xs text-slate-500">
                          {search || statusFilter 
                            ? "Try adjusting your filters" 
                            : "Credit score orders will appear here"}
                        </p>
                      </div>
                    </div>
                  </td>
                </tr>
              ) : (
                orders.map((item) => {
                  const paymentStatus = getPaymentStatus(item);
                  const reportStatus = getReportStatus(item);
                  return (
                  <tr
                    key={item.orderId}
                    className="border-b border-slate-50 transition-all duration-150 hover:bg-gradient-to-r hover:from-slate-50 hover:to-transparent"
                  >
                    <td className="px-5 py-3">
                      <p className="font-mono text-xs font-semibold text-slate-800">{item.orderId}</p>
                      <p className="text-xs text-slate-400">{dateTime(item.createdAt)}</p>
                    </td>
                    <td className="px-3 py-3">
                      <p className="text-slate-800">
                        {`${item.firstName} ${item.lastName}`.trim()}
                      </p>
                      <p className="text-xs text-slate-400">{item.mobile}</p>
                      {item.email && <p className="text-xs text-slate-400">{item.email}</p>}
                    </td>
                    <td className="px-3 py-3 text-slate-600">
                      {item.bureauLabel || item.bureau.toUpperCase()}
                    </td>
                    <td className="px-3 py-3 text-slate-600">{money(item.amount)}</td>
                    
                    {/* Payment Status - PayU verification */}
                    <td className="px-3 py-3">
                      <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ${paymentStatus.badge}`}>
                        <span className={`h-1.5 w-1.5 rounded-full ${paymentStatus.dot}`} />
                        {paymentStatus.label}
                      </span>
                      {item.payuHashVerified && (
                        <p className="mt-1 text-[10px] text-emerald-600">✓ Verified</p>
                      )}
                    </td>
                    
                    {/* Report Status - After payment */}
                    <td className="px-3 py-3">
                      <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ${reportStatus.badge}`}>
                        <span className={`h-1.5 w-1.5 rounded-full ${reportStatus.dot}`} />
                        {reportStatus.label}
                        {polling && poll?.orderId === item.orderId && (
                          <Loader2 size={12} className="animate-spin" />
                        )}
                      </span>
                    </td>
                    
                    {/* Score */}
                    <td className="px-3 py-3">
                      {item.score !== null ? (
                        <span className="font-semibold text-slate-800">{item.score}</span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    
                    {/* Failure Reason */}
                    <td className="px-3 py-3">
                      {item.failureReason ? (
                        <div className="group relative flex items-start gap-1.5">
                          <AlertTriangle size={14} className="mt-0.5 shrink-0 text-rose-500" />
                          <span className="text-xs font-medium text-rose-700">
                            {item.failureReason.length > 35 
                              ? `${item.failureReason.slice(0, 35)}...` 
                              : item.failureReason}
                          </span>
                          {item.failureReason.length > 35 && (
                            <div className="invisible absolute left-0 top-full z-10 mt-1 w-64 rounded-lg border border-slate-200 bg-white p-3 text-xs text-slate-700 shadow-lg group-hover:visible">
                              {item.failureReason}
                            </div>
                          )}
                        </div>
                      ) : item.status === "failed" ? (
                        <span className="text-xs italic text-slate-400">No reason provided</span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    
                    {/* Actions */}
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-2">
                        <Link
                          to={`${workspacePath}/credit-score-orders/${item.orderId}`}
                          onClick={(e) => e.stopPropagation()}
                          className="group inline-flex items-center gap-1.5 rounded-lg border border-blue-300 bg-gradient-to-br from-blue-50 to-blue-100 px-3 py-1.5 text-xs font-semibold text-blue-700 shadow-sm transition-all hover:border-blue-400 hover:shadow-md"
                          title="View details"
                        >
                          <svg width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="transition-transform group-hover:scale-110">
                            <path d="M1 6s3-5 5-5 5 5 5 5-3 5-5 5-5-5-5-5z"/>
                            <circle cx="6" cy="6" r="2"/>
                          </svg>
                          View
                        </Link>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            e.preventDefault();
                            setSelectedId(item.orderId);
                            void loadDetails(item.orderId).then(() => setDeleteOpen(true));
                          }}
                          className="group inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-gradient-to-br from-rose-50 to-rose-100 px-3 py-1.5 text-xs font-semibold text-rose-700 shadow-sm transition-all hover:border-rose-400 hover:shadow-md"
                          title="Delete order"
                        >
                          <Trash2 size={12} className="transition-transform group-hover:scale-110" />
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
              )}
            </tbody>
          </table>
        </div>

        <Pagination
          page={page}
          totalPages={pages}
          total={totalOrders}
          pageSize={ORDERS_PER_PAGE}
          onPage={setPage}
          disabled={loadingOrders}
          itemLabel="orders"
        />
      </div>

      {popupOpen ? (
        <div
          className="fixed inset-0 z-40 flex items-start justify-center overflow-y-auto bg-slate-900/40 p-4 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label="Order details"
          onClick={(event) => {
            if (event.target === event.currentTarget && !submitting && !deleting) {
              clearSelection();
            }
          }}
        >
          <div className="w-full max-w-4xl rounded-xl bg-white shadow-xl">
            <div className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-3 rounded-t-xl border-b border-slate-200 bg-white px-5 py-4">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                  Order
                </p>
                <p className="truncate font-mono text-sm font-semibold text-slate-800">
                  {selectedId}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {order ? (
                  <StatusBadge
                    status={order.status}
                    spinning={polling && order.status === "processing"}
                  />
                ) : null}
                {order && !polling ? (
                  <button
                    type="button"
                    onClick={checkStatusAgain}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                  >
                    <RefreshCw size={12} /> Check status
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={clearSelection}
                  aria-label="Close order details"
                  disabled={submitting || deleting}
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 disabled:opacity-50"
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            <div className="px-5 py-5">
              {error ? (
                <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-sm text-rose-700">
                  {error}
                </div>
              ) : null}

              {pollTimedOut && !error ? (
                <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-amber-800">
                  The report result is not ready yet. Use Check status to look again.
                </div>
              ) : null}

              {loadingDetails && !details ? (
                <div className="flex items-center justify-center gap-2 py-10 text-sm text-slate-400">
                  <Loader2 size={14} className="animate-spin" /> Loading order details…
                </div>
              ) : !details ? (
                <div className="py-10 text-center text-sm text-slate-400">
                  No order details available.
                </div>
              ) : (
                <div className="space-y-5">
                  {details.status === "processing" || details.status === "pending_payment" ? (
                    <p className="text-sm text-slate-600">
                      {polling
                        ? "Report request is running. This popup checks the status every few seconds."
                        : "No final status is recorded yet. Use Check status to look again."}
                    </p>
                  ) : null}

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ${
                          details.canRetry
                            ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
                            : "bg-slate-100 text-slate-600 ring-slate-200"
                        }`}
                      >
                        {details.canRetry ? "Eligible for retry" : "Not eligible for retry"}
                      </span>
                      {details.canRetry ? (
                        <button
                          type="button"
                          onClick={openRetryConfirm}
                          disabled={submitting || loadingDetails || polling || deleting}
                          className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
                          style={{
                            background: "linear-gradient(135deg, rgb(6,106,156), rgb(38,174,144))",
                          }}
                        >
                          <RefreshCw size={12} /> Retry paid report
                        </button>
                      ) : null}
                    </div>
                    <button
                      type="button"
                      onClick={() => setDeleteOpen(true)}
                      disabled={submitting || loadingDetails || polling || deleting}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <Trash2 size={12} /> Delete order
                    </button>
                  </div>

                  {details.canRetry ? (
                    <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs text-amber-800">
                      <AlertTriangle size={14} className="mt-0.5 shrink-0" />
                      <span>
                        A retry sends a new request to the report provider. The provider may charge
                        for it. It works only once, and only when the payment is verified and the
                        report failed because provider credentials were missing.
                      </span>
                    </div>
                  ) : null}

                  <section>
                    <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Personal Details
                    </h4>
                    <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
                      <DetailItem
                        label="Name"
                        value={`${details.firstName} ${details.lastName}`.trim()}
                      />
                      <DetailItem label="Mobile" value={details.mobile} />
                      <DetailItem label="Email" value={details.email} />
                      <DetailItem
                        label="Consent"
                        value={
                          details.consent
                            ? `Given at ${dateTime(details.consentAt)}${details.consentIp ? ` · IP ${details.consentIp}` : ""}`
                            : "Not recorded"
                        }
                      />
                    </dl>
                  </section>

                  <section>
                    <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Payment Details
                    </h4>
                    <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
                      <DetailItem label="Amount" value={money(details.amount)} />
                      <DetailItem
                        label="PayU status"
                        value={details.payuStatus || "Not received"}
                      />
                      <DetailItem label="Payment ID" value={details.payuPaymentId} />
                      <DetailItem label="Mode" value={details.payuMode} />
                      <DetailItem
                        label="Hash verified"
                        value={details.payuHashVerified ? "Yes" : "No"}
                      />
                      <DetailItem label="Paid at" value={dateTime(details.paidAt)} />
                    </dl>
                  </section>

                  <section>
                    <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Report Summary
                    </h4>
                    <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
                      <DetailItem
                        label="Bureau"
                        value={details.bureauLabel || details.bureau.toUpperCase()}
                      />
                      <DetailItem label="Provider" value={details.provider} />
                      <DetailItem
                        label="Score"
                        value={
                          details.score != null
                            ? `${details.score}${details.band?.label ? ` (${details.band.label})` : ""}`
                            : "—"
                        }
                      />
                      <DetailItem label="Checked at" value={dateTime(details.checkedAt)} />
                      <DetailItem label="Failure reason" value={details.failureReason} />
                      <DetailItem label="Failure message" value={details.failureMessage} />
                      <DetailItem
                        label="Report PDF"
                        value={
                          details.reportUrl ? (
                            <a
                              href={details.reportUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="font-semibold text-[rgb(6,106,156)] underline break-all"
                            >
                              Download PDF report
                            </a>
                          ) : (
                            "—"
                          )
                        }
                      />
                    </dl>
                  </section>

                  <section>
                    <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Retry Details
                    </h4>
                    <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
                      <DetailItem
                        label="Retry started"
                        value={details.reportRetryAt ? dateTime(details.reportRetryAt) : "Not yet"}
                      />
                      <DetailItem
                        label="Retry by admin"
                        value={details.reportRetryRequestedBy}
                      />
                      <DetailItem label="Created at" value={dateTime(details.createdAt)} />
                      <DetailItem label="Updated at" value={dateTime(details.updatedAt)} />
                    </dl>
                  </section>

                  {details.reportData ? <BureauReport data={details.reportData} /> : null}
                </div>
              )}
            </div>
          </div>
        </div>
      ) : null}

      {confirmOpen && details && (
        <ConfirmDialog
          title="Retry paid report?"
          message={`This sends a new report request to the credit bureau for order ${details.orderId}. The report provider may charge for this request. The retry can be used only once.`}
          confirmLabel="Yes, retry report"
          danger
          isSubmitting={submitting}
          onConfirm={() => void handleConfirm()}
          onCancel={() => {
            if (!submitting) setConfirmOpen(false);
          }}
        />
      )}

      {deleteOpen && details && (
        <ConfirmDialog
          title="Delete order permanently?"
          message={`Order ${details.orderId} and all its customer, consent and payment details will be removed from the database. This cannot be undone.`}
          confirmLabel="Yes, delete permanently"
          danger
          isSubmitting={deleting}
          onConfirm={() => void handleDelete()}
          onCancel={() => {
            if (!deleting) setDeleteOpen(false);
          }}
        />
      )}
    </AdminLayout>
  );
};

export default CreditScoreReportRecovery;
