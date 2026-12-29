import { useEffect, useRef, useState, type ReactNode } from "react";
import { AlertTriangle, CreditCard, Loader2, RefreshCw, Search, Trash2 } from "lucide-react";
import AdminLayout from "../../components/layout/AdminLayout";
import PageHeader from "../../components/common/PageHeader";
import ConfirmDialog from "../../components/common/ConfirmDialog";
import Pagination from "../../components/common/Pagination";
import { useToast } from "../../context/ToastContext";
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

Page khulte hi saare orders ki list aati hai (GET /api/admin/credit-score-orders).
Search (order ID / naam / mobile / email) aur status se filter hota hai.
Row par click -> order details load hote hain.

Retry eligible order par "Retry paid report" dabao -> confirm (provider charge
ho sakti hai) -> POST /api/admin/credit-score-orders/:orderId/retry-report.

  202 -> retry shuru, /api/credit-score/status/:orderId poll karo (2.5 s)
  409 -> order eligible nahi hai ya retry pehle ho chuka hai
  400 / 403 / 404 -> server ka message dikhata hai

Retry sirf verified-paid order ke liye hai jiska report
`REPORT_NOT_CONFIGURED` se fail hua tha, aur sirf ek baar.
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

/* Saved order details → same shape as the public status API, so the
   Retry result panel shows the saved record before and after a retry. */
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

const CreditScoreReportRecovery = () => {
  const { showToast } = useToast();

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  /* Orders list + filters. */
  const [orders, setOrders] = useState<CreditScoreOrderSummary[]>([]);
  const [totalOrders, setTotalOrders] = useState(0);
  const [pages, setPages] = useState(0);
  const [page, setPage] = useState(1);
  const [loadingOrders, setLoadingOrders] = useState(true);
  const [orderSearch, setOrderSearch] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  /* Selected order. */
  const [selectedId, setSelectedId] = useState("");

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

  const loadDetails = async (id: string): Promise<CreditScoreOrderDetails | null> => {
    const switched = selectedRef.current !== id;
    selectedRef.current = id;
    setSelectedId(id);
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
      selectedRef.current = "";
      setSelectedId("");
      setDetails(null);
      setOrder(null);
      setPoll(null);
      setPollTimedOut(false);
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
        title="Credit Score Orders"
        subtitle="See all paid orders and retry a report that failed because the report provider was not configured."
      />

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-5">
        <div className="xl:col-span-2">
          <div className="rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
            <div className="border-b border-slate-100 px-5 py-4">
              <h2 className="text-sm font-bold text-slate-800">Orders</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Super admin only. One retry per verified paid order.
              </p>
            </div>

            <div className="space-y-3 border-b border-slate-100 px-5 py-4">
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
                  className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-[rgba(0,102,153,0.4)]"
                />
              </div>
              <select
                value={statusFilter}
                onChange={(event) => {
                  setStatusFilter(event.target.value);
                  setPage(1);
                }}
                aria-label="Filter by status"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-[rgba(0,102,153,0.4)]"
              >
                <option value="">All statuses</option>
                <option value="failed">Failed</option>
                <option value="processing">Processing</option>
                <option value="ready">Ready</option>
                <option value="pending_payment">Pending payment</option>
              </select>
            </div>

            <div className="max-h-[560px] overflow-y-auto">
              {loadingOrders && orders.length === 0 ? (
                <div className="flex items-center justify-center gap-2 py-10 text-sm text-slate-400">
                  <Loader2 size={14} className="animate-spin" /> Loading orders…
                </div>
              ) : orders.length === 0 ? (
                <div className="px-5 py-10 text-center text-sm text-slate-400">
                  No orders match this filter.
                </div>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {orders.map((item) => (
                    <li key={item.orderId}>
                      <button
                        type="button"
                        onClick={() => void loadDetails(item.orderId)}
                        className={`w-full px-5 py-3 text-left transition hover:bg-slate-50 ${
                          selectedId === item.orderId ? "bg-[rgba(0,102,153,0.06)]" : ""
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="truncate font-mono text-xs font-semibold text-slate-800">
                            {item.orderId}
                          </span>
                          <StatusBadge
                            status={item.status}
                            spinning={polling && poll?.orderId === item.orderId}
                          />
                        </div>
                        <div className="mt-1 flex items-center justify-between gap-2 text-xs text-slate-500">
                          <span className="truncate">
                            {`${item.firstName} ${item.lastName}`.trim()} · {item.mobile}
                          </span>
                          <span className="shrink-0">{dateTime(item.createdAt)}</span>
                        </div>
                        <div className="mt-0.5 flex items-center justify-between gap-2 text-xs text-slate-400">
                          <span>
                            {item.bureauLabel || item.bureau.toUpperCase()} · {money(item.amount)}
                          </span>
                          {item.canRetry ? (
                            <span className="font-semibold text-emerald-700">Retry eligible</span>
                          ) : null}
                        </div>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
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
        </div>

        <div className="xl:col-span-3">
          <div className="rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
            <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
              <div>
                <h2 className="text-sm font-bold text-slate-800">Retry result</h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Pick an order from the list. Status updates automatically after a retry starts.
                </p>
              </div>
              {order && !polling && (
                <button
                  type="button"
                  onClick={checkStatusAgain}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                >
                  <RefreshCw size={12} /> Check status
                </button>
              )}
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
              ) : !order ? (
                <div className="py-10 text-center text-sm text-slate-400">
                  Select an order from the list to see the details here.
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                        Order ID
                      </p>
                      <p className="truncate font-mono text-sm font-semibold text-slate-800">
                        {order.orderId}
                      </p>
                    </div>
                    <StatusBadge
                      status={order.status}
                      spinning={polling && order.status === "processing"}
                    />
                  </div>

                  {order.status === "processing" || order.status === "pending_payment" ? (
                    <p className="text-sm text-slate-600">
                      {polling
                        ? "Report request is running. This page checks the status every few seconds."
                        : "No final status is recorded yet. Use Check status to look again."}
                    </p>
                  ) : null}

                  <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
                    <DetailItem label="Bureau" value={order.bureau ? order.bureau.toUpperCase() : ""} />
                    <DetailItem
                      label="Amount"
                      value={order.amount > 0 ? money(order.amount) : ""}
                    />
                    <DetailItem label="Score" value={order.score ?? "—"} />
                    <DetailItem label="Band" value={order.band?.label} />
                    <DetailItem label="Provider" value={order.provider} />
                    <DetailItem label="Checked at" value={dateTime(order.checkedAt)} />
                    <div className="sm:col-span-2">
                      <DetailItem label="Message" value={order.message} />
                    </div>
                  </dl>
                </div>
              )}

              {details ? (
                <div className="mt-5 space-y-4 border-t border-slate-100 pt-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-slate-800">Order details</h3>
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
                          className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-80"
                          style={{
                            background: "linear-gradient(135deg, rgb(6,106,156), rgb(38,174,144))",
                          }}
                        >
                          <RefreshCw size={12} /> Retry paid report
                        </button>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => setDeleteOpen(true)}
                        disabled={submitting || loadingDetails || polling || deleting}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <Trash2 size={12} /> Delete order
                      </button>
                    </div>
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
                      Customer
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
                      Payment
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
                      Report
                    </h4>
                    <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
                      <DetailItem
                        label="Bureau"
                        value={details.bureauLabel || details.bureau.toUpperCase()}
                      />
                      <DetailItem label="Provider" value={details.provider} />
                      <DetailItem label="Score" value={details.score ?? "—"} />
                      <DetailItem label="Band" value={details.band?.label} />
                      <DetailItem label="Checked at" value={dateTime(details.checkedAt)} />
                      <DetailItem label="Failure reason" value={details.failureReason} />
                      <DetailItem
                        label="Failure message"
                        value={details.failureMessage}
                      />
                      <DetailItem label="Reference ID" value={details.referenceId} />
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
                              Open report PDF
                            </a>
                          ) : (
                            "—"
                          )
                        }
                      />
                    </dl>
                    {details.reportData ? (
                      <details className="mt-3 rounded-lg border border-slate-200 bg-slate-50">
                        <summary className="cursor-pointer px-3 py-2 text-xs font-semibold text-slate-600">
                          View full bureau response
                        </summary>
                        <pre className="max-h-72 overflow-auto border-t border-slate-200 p-3 text-[11px] leading-relaxed text-slate-700">
                          {JSON.stringify(details.reportData, null, 2)}
                        </pre>
                      </details>
                    ) : null}
                  </section>

                  <section>
                    <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Retry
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
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </div>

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
