import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { AlertTriangle, CheckCircle2, CreditCard, Loader2, RefreshCw } from "lucide-react";
import AdminLayout from "../../components/layout/AdminLayout";
import PageHeader from "../../components/common/PageHeader";
import ConfirmDialog from "../../components/common/ConfirmDialog";
import { useToast } from "../../context/ToastContext";
import { getApiErrorMessage } from "../../utils/apiError";
import {
  getCreditScoreOrderDetails,
  getCreditScoreOrderStatus,
  retryPaidReport,
  type CreditScoreOrderDetails,
  type CreditScoreOrderStatus,
  type CreditScoreOrderStatusValue,
} from "../../api/creditScoreOrders";

/*
==========================================
Credit Score Orders — "Retry paid report" (super admin only)

Order ID dalo → confirm karo (report provider ki ek request/charge ho sakti
hai) → POST /api/admin/credit-score-orders/:orderId/retry-report.

  202 -> retry shuru, /api/credit-score/status/:orderId poll karo (2.5 s)
  409 -> order eligible nahi hai ya retry pehle ho chuka hai
  400 / 403 / 404 -> server ka message dikhata hai

Retry sirf verified-paid order ke liye hai jiska report
`REPORT_NOT_CONFIGURED` se fail hua tha, aur sirf ek baar.
==========================================
*/

const ORDER_ID_PATTERN = /^CS[0-9A-F]{16}$/;
const POLL_INTERVAL_MS = 2500;
const POLL_MAX_ATTEMPTS = 40;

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

const DetailItem = ({ label, value }: { label: string; value: ReactNode }) => (
  <div className="min-w-0">
    <dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">{label}</dt>
    <dd className="mt-0.5 break-words text-sm text-slate-800">{value || "—"}</dd>
  </div>
);

const CreditScoreReportRecovery = () => {
  const { showToast } = useToast();

  const [orderInput, setOrderInput] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  /* Poll state — `token` har naye run par badhta hai (same order dobaara poll ho sake). */
  const [poll, setPoll] = useState<{ orderId: string; token: number } | null>(null);
  const [order, setOrder] = useState<CreditScoreOrderStatus | null>(null);
  const [pollTimedOut, setPollTimedOut] = useState(false);

  /* Full admin record — customer, payment proof, failure and retry state. */
  const [details, setDetails] = useState<CreditScoreOrderDetails | null>(null);
  const [loadingDetails, setLoadingDetails] = useState(false);

  const orderId = orderInput.trim().toUpperCase();
  const orderIdValid = ORDER_ID_PATTERN.test(orderId);
  const polling = poll !== null;

  useEffect(() => {
    if (!poll) return;

    let cancelled = false;
    let attempts = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const tick = async () => {
      attempts += 1;
      try {
        const result = await getCreditScoreOrderStatus(poll.orderId);
        if (cancelled) return;
        setOrder(result);

        if (result.status === "ready" || result.status === "failed") {
          setPoll(null);
          getCreditScoreOrderDetails(poll.orderId)
            .then((fresh) => {
              if (!cancelled) setDetails(fresh);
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
    setLoadingDetails(true);
    try {
      const data = await getCreditScoreOrderDetails(id);
      setDetails(data);
      return data;
    } catch (detailsError) {
      setDetails(null);
      setOrder(null);
      setError(
        errorStatus(detailsError) === 404
          ? `No order found for ${id}.`
          : getApiErrorMessage(detailsError, "Could not load the order details.")
      );
      return null;
    } finally {
      setLoadingDetails(false);
    }
  };

  const openConfirm = async (event: FormEvent) => {
    event.preventDefault();
    if (!orderIdValid) return;
    setError("");
    setPollTimedOut(false);

    const data = await loadDetails(orderId);
    if (!data) return;

    if (!data.canRetry) {
      setError(
        "This order is not eligible for a retry. A retry works once, and only for a verified paid order that failed because report credentials were missing."
      );
      return;
    }

    setConfirmOpen(true);
  };

  const startPolling = (id: string) => {
    setPollTimedOut(false);
    setPoll((current) => ({ orderId: id, token: (current?.token ?? 0) + 1 }));
  };

  const handleConfirm = async () => {
    if (!orderIdValid) return;
    setSubmitting(true);
    setError("");

    try {
      const result = await retryPaidReport(orderId);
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

  const meta = order ? STATUS_META[order.status] : null;

  return (
    <AdminLayout>
      <PageHeader
        icon={CreditCard}
        title="Credit Score Orders"
        subtitle="Retry a paid report that failed because the report provider was not configured."
      />

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-5">
        <div className="xl:col-span-2">
          <form
            onSubmit={(event) => void openConfirm(event)}
            className="rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
          >
            <div className="border-b border-slate-100 px-5 py-4">
              <h2 className="text-sm font-bold text-slate-800">Retry paid report</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Super admin only. One retry per verified paid order.
              </p>
            </div>

            <div className="space-y-4 px-5 py-4">
              <div>
                <label
                  htmlFor="credit-score-order-id"
                  className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500"
                >
                  Order ID
                </label>
                <input
                  id="credit-score-order-id"
                  value={orderInput}
                  onChange={(event) => setOrderInput(event.target.value.toUpperCase())}
                  placeholder="CS88A28B9458B9663F"
                  autoComplete="off"
                  spellCheck={false}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm tracking-wide text-slate-800 focus:outline-none focus:ring-2 focus:ring-[rgba(0,102,153,0.4)]"
                />
                <p className="mt-1.5 text-xs text-slate-500">
                  {orderInput.trim() && !orderIdValid
                    ? "Order ID is CS + 16 hex characters (for example CS88A28B9458B9663F)."
                    : "Enter the order ID of the paid order that needs the report again."}
                </p>
              </div>

              <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs text-amber-800">
                <AlertTriangle size={14} className="mt-0.5 shrink-0" />
                <span>
                  A retry sends a new request to the report provider. The provider may charge for it.
                  It works only once, and only when the payment is verified and the report failed
                  because provider credentials were missing.
                </span>
              </div>

              <button
                type="submit"
                disabled={!orderIdValid || submitting || loadingDetails || polling}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
                style={{ background: "linear-gradient(135deg, rgb(6,106,156), rgb(38,174,144))" }}
              >
                {submitting || loadingDetails ? (
                  <Loader2 size={15} className="animate-spin" />
                ) : (
                  <RefreshCw size={15} />
                )}
                {loadingDetails ? "Loading order…" : "Retry paid report"}
              </button>
            </div>
          </form>
        </div>

        <div className="xl:col-span-3">
          <div className="rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
            <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
              <div>
                <h2 className="text-sm font-bold text-slate-800">Retry result</h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Status updates automatically after a retry starts.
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

              {!order ? (
                <div className="py-10 text-center text-sm text-slate-400">
                  Enter an order ID and start a retry to see the result here.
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
                    {meta ? (
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ${meta.badge}`}
                      >
                        <span aria-hidden className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
                        {meta.label}
                        {polling && order.status === "processing" ? (
                          <Loader2 size={12} className="animate-spin" />
                        ) : null}
                      </span>
                    ) : null}
                  </div>

                  {order.status === "processing" || order.status === "pending_payment" ? (
                    <p className="text-sm text-slate-600">
                      {polling
                        ? "Report request is running. This page checks the status every few seconds."
                        : "No final status is recorded yet. Use Check status to look again."}
                    </p>
                  ) : null}

                  {order.status === "ready" ? (
                    <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-4">
                      <div className="flex items-center gap-2 text-sm font-semibold text-emerald-800">
                        <CheckCircle2 size={16} /> Report ready
                      </div>
                      <dl className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
                        <div>
                          <dt className="text-[11px] font-semibold uppercase tracking-wide text-emerald-700/70">
                            Score
                          </dt>
                          <dd className="mt-0.5 text-2xl font-bold tabular-nums text-emerald-900">
                            {order.score ?? "—"}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[11px] font-semibold uppercase tracking-wide text-emerald-700/70">
                            Band
                          </dt>
                          <dd className="mt-0.5 text-sm font-semibold text-emerald-900">
                            {order.band?.label || "—"}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[11px] font-semibold uppercase tracking-wide text-emerald-700/70">
                            Bureau
                          </dt>
                          <dd className="mt-0.5 text-sm font-semibold text-emerald-900">
                            {order.provider || order.bureau.toUpperCase() || "—"}
                          </dd>
                        </div>
                      </dl>
                      <p className="mt-3 text-xs text-emerald-700/80">
                        Checked at {dateTime(order.checkedAt)}
                      </p>
                    </div>
                  ) : null}

                  {order.status === "failed" ? (
                    <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                      {order.message || "The report could not be fetched."}
                    </div>
                  ) : null}
                </div>
              )}

              {details ? (
                <div className="mt-5 space-y-4 border-t border-slate-100 pt-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-slate-800">Order details</h3>
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ${
                        details.canRetry
                          ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
                          : "bg-slate-100 text-slate-600 ring-slate-200"
                      }`}
                    >
                      {details.canRetry ? "Eligible for retry" : "Not eligible for retry"}
                    </span>
                  </div>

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
                    </dl>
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

      {confirmOpen && (
        <ConfirmDialog
          title="Retry paid report?"
          message={`This sends a new report request to the credit bureau for order ${orderId}. The report provider may charge for this request. The retry can be used only once.`}
          confirmLabel="Yes, retry report"
          danger
          isSubmitting={submitting}
          onConfirm={() => void handleConfirm()}
          onCancel={() => {
            if (!submitting) setConfirmOpen(false);
          }}
        />
      )}
    </AdminLayout>
  );
};

export default CreditScoreReportRecovery;
