import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  FileText,
  Loader2,
  RefreshCw,
  Shield,
  Trash2,
  User,
  XCircle,
} from "lucide-react";
import AdminLayout from "../../components/layout/AdminLayout";
import { useToast } from "../../context/ToastContext";
import { getApiErrorMessage } from "../../utils/apiError";
import { useAuth } from "../../context/AuthContext";
import {
  deleteCreditScoreOrder,
  getCreditScoreOrderDetails,
  getCreditScoreOrderStatus,
  retryPaidReport,
  type CreditScoreOrderDetails,
} from "../../api/creditScoreOrders";

const POLL_INTERVAL_MS = 2500;
const POLL_MAX_ATTEMPTS = 40;

const dateTime = (value?: string | null) => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
};

const money = (value: number) =>
  `₹${Number.isFinite(value) ? value.toLocaleString("en-IN") : 0}`;

const InfoRow = ({ label, value, icon: Icon }: { label: string; value: React.ReactNode; icon?: React.ComponentType<{ size?: number }> }) => (
  <div className="flex items-start gap-3">
    {Icon && (
      <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100">
        <Icon size={16} />
      </div>
    )}
    <div className="min-w-0 flex-1">
      <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</dt>
      <dd className="mt-1 break-words text-sm text-slate-900">{value || "—"}</dd>
    </div>
  </div>
);

const Section = ({ title, children, icon: Icon }: { title: string; children: React.ReactNode; icon?: React.ComponentType<{ size?: number }> }) => (
  <div className="rounded-xl border border-slate-200 bg-white p-5">
    <div className="mb-4 flex items-center gap-2 border-b border-slate-100 pb-3">
      {Icon && <Icon size={18} />}
      <h3 className="text-sm font-bold text-slate-800">{title}</h3>
    </div>
    <dl className="space-y-4">{children}</dl>
  </div>
);

const CreditScoreOrderDetail = () => {
  const { orderId = "" } = useParams<{ orderId: string }>();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { workspacePath } = useAuth();

  const [details, setDetails] = useState<CreditScoreOrderDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [retryOpen, setRetryOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [polling, setPolling] = useState(false);
  const [pollTimedOut, setPollTimedOut] = useState(false);

  useEffect(() => {
    if (!orderId) return;
    
    let cancelled = false;
    setLoading(true);

    getCreditScoreOrderDetails(orderId)
      .then((data) => {
        if (cancelled) return;
        setDetails(data);
        setError("");
      })
      .catch((err) => {
        if (cancelled) return;
        setError(getApiErrorMessage(err, "Could not load order details."));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [orderId]);

  const handleDelete = async () => {
    if (!orderId) return;
    setDeleting(true);
    setError("");

    try {
      await deleteCreditScoreOrder(orderId);
      setDeleteOpen(false);
      showToast(`Order ${orderId} deleted permanently.`, "success");
      navigate(`${workspacePath}/credit-score-orders`);
    } catch (deleteError) {
      setError(getApiErrorMessage(deleteError, "Could not delete the order."));
      showToast(getApiErrorMessage(deleteError, "Delete failed."), "error");
    } finally {
      setDeleting(false);
    }
  };

  const handleRetry = async () => {
    if (!orderId) return;
    setSubmitting(true);
    setError("");

    try {
      const result = await retryPaidReport(orderId);
      setRetryOpen(false);
      showToast(result.message || "Report retry started.", "success");
      
      // Start polling
      setPolling(true);
      setPollTimedOut(false);
      pollStatus();
    } catch (retryError) {
      setRetryOpen(false);
      const message = getApiErrorMessage(retryError, "Could not retry the report.");
      setError(message);
      showToast(message, "error");
    } finally {
      setSubmitting(false);
    }
  };

  const pollStatus = async () => {
    let attempts = 0;
    
    const tick = async () => {
      attempts += 1;
      
      try {
        const result = await getCreditScoreOrderStatus(orderId);
        
        if (result.status === "ready" || result.status === "failed") {
          setPolling(false);
          // Reload details
          const fresh = await getCreditScoreOrderDetails(orderId);
          setDetails(fresh);
          return;
        }
      } catch (pollError) {
        if (attempts >= POLL_MAX_ATTEMPTS) {
          setPolling(false);
          setPollTimedOut(true);
          setError("Status check timed out.");
          return;
        }
      }

      if (attempts >= POLL_MAX_ATTEMPTS) {
        setPolling(false);
        setPollTimedOut(true);
        return;
      }

      setTimeout(tick, POLL_INTERVAL_MS);
    };

    setTimeout(tick, POLL_INTERVAL_MS);
  };

  const paymentStatus = details
    ? details.payuHashVerified && details.payuStatus.toLowerCase() === "success"
      ? "paid"
      : details.payuStatus.toLowerCase() === "failed"
      ? "failed"
      : "pending"
    : "pending";

  const reportStatus = details
    ? details.status
    : "pending_payment";

  if (loading) {
    return (
      <AdminLayout>
        <div className="flex min-h-[60vh] items-center justify-center">
          <div className="text-center">
            <div className="relative mx-auto mb-6 h-20 w-20">
              <div className="absolute inset-0 rounded-full border-4 border-slate-200"></div>
              <div className="absolute inset-0 animate-spin rounded-full border-4 border-transparent border-t-blue-600"></div>
              <CreditCard size={32} className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-slate-400" />
            </div>
            <h3 className="text-lg font-semibold text-slate-800">Loading Order Details</h3>
            <p className="mt-2 text-sm text-slate-500">Please wait while we fetch the information...</p>
          </div>
        </div>
      </AdminLayout>
    );
  }

  if (error && !details) {
    return (
      <AdminLayout>
        <div className="flex min-h-[60vh] items-center justify-center p-6">
          <div className="w-full max-w-md rounded-2xl border-2 border-rose-200 bg-gradient-to-br from-rose-50 to-rose-100 p-8 text-center shadow-xl">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-rose-500">
              <XCircle size={32} className="text-white" />
            </div>
            <h3 className="text-xl font-bold text-rose-900">Unable to Load Order</h3>
            <p className="mt-3 text-sm font-medium text-rose-700">{error}</p>
            <Link
              to={`${workspacePath}/credit-score-orders`}
              className="mt-6 inline-flex items-center gap-2 rounded-lg bg-rose-600 px-6 py-3 text-sm font-semibold text-white shadow-md transition-all hover:bg-rose-700 hover:shadow-lg"
            >
              <ArrowLeft size={16} />
              Back to Orders List
            </Link>
          </div>
        </div>
      </AdminLayout>
    );
  }

  if (!details) return null;

  return (
    <AdminLayout>
      {/* Header */}
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-3">
            <Link
              to={`${workspacePath}/credit-score-orders`}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50"
            >
              <ArrowLeft size={16} />
            </Link>
            <div>
              <h1 className="text-xl font-bold text-slate-900">Credit Score Order</h1>
              <p className="mt-0.5 font-mono text-xs text-slate-500">{details.orderId}</p>
            </div>
          </div>
        </div>
        
        <div className="flex items-center gap-2">
          {details.canRetry && (
            <button
              onClick={() => setRetryOpen(true)}
              disabled={polling}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50"
            >
              <RefreshCw size={14} className={polling ? "animate-spin" : ""} />
              {polling ? "Processing..." : "Retry Report"}
            </button>
          )}
          <button
            onClick={() => setDeleteOpen(true)}
            className="inline-flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-4 py-2 text-sm font-semibold text-rose-700 transition hover:bg-rose-100"
          >
            <Trash2 size={14} />
            Delete
          </button>
        </div>
      </div>

      {error && (
        <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {pollTimedOut && (
        <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-700">
          Status check timed out. Refresh the page to see the latest status.
        </div>
      )}

      {/* Failure Alert - Prominent Display */}
      {details.status === "failed" && (details.failureReason || details.failureMessage) && (
        <div className="mb-6 rounded-xl border-2 border-rose-300 bg-gradient-to-r from-rose-50 to-rose-100 p-6 shadow-lg">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-rose-500">
              <AlertTriangle size={24} className="text-white" />
            </div>
            <div className="flex-1">
              <h3 className="text-lg font-bold text-rose-900">Order Failed</h3>
              <div className="mt-3 space-y-3">
                {details.failureReason && (
                  <div className="rounded-lg bg-white px-4 py-3 shadow-sm">
                    <p className="text-xs font-semibold uppercase tracking-wide text-rose-700">Failure Reason</p>
                    <p className="mt-1 text-sm font-semibold text-rose-900">{details.failureReason}</p>
                  </div>
                )}
                {details.failureMessage && (
                  <div className="rounded-lg bg-white px-4 py-3 shadow-sm">
                    <p className="text-xs font-semibold uppercase tracking-wide text-rose-700">Detailed Message</p>
                    <p className="mt-1 text-sm leading-relaxed text-slate-700">{details.failureMessage}</p>
                  </div>
                )}
                
                {/* Payment vs Report Failure Clarity */}
                <div className="rounded-lg border-l-4 border-rose-500 bg-white px-4 py-3">
                  {paymentStatus === "paid" ? (
                    <div className="flex items-start gap-2">
                      <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-emerald-600" />
                      <div>
                        <p className="text-sm font-semibold text-slate-900">Payment Successful</p>
                        <p className="mt-1 text-xs text-slate-600">
                          Payment was verified and completed. The failure occurred during report processing.
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-start gap-2">
                      <XCircle size={18} className="mt-0.5 shrink-0 text-rose-600" />
                      <div>
                        <p className="text-sm font-semibold text-slate-900">Payment Failed</p>
                        <p className="mt-1 text-xs text-slate-600">
                          Payment could not be completed. Customer needs to try payment again.
                        </p>
                      </div>
                    </div>
                  )}
                </div>

                {/* Retry Eligibility */}
                {details.canRetry && (
                  <div className="rounded-lg bg-emerald-50 px-4 py-3">
                    <div className="flex items-center gap-2">
                      <RefreshCw size={16} className="text-emerald-700" />
                      <p className="text-sm font-semibold text-emerald-900">Retry Available</p>
                    </div>
                    <p className="mt-1 text-xs text-emerald-700">
                      This order is eligible for a retry attempt. Click the "Retry Report" button above.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Status Overview */}
      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="group rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition-all hover:border-blue-300 hover:shadow-md">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 transition-transform group-hover:scale-110">
              <CreditCard size={20} className="text-blue-600" />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Bureau</p>
              <p className="mt-0.5 text-sm font-bold text-slate-900">{details.bureauLabel || details.bureau.toUpperCase()}</p>
            </div>
          </div>
        </div>

        <div className="group rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition-all hover:shadow-md" style={{
          borderColor: paymentStatus === "paid" ? "rgb(167, 243, 208)" : paymentStatus === "failed" ? "rgb(254, 205, 211)" : "rgb(253, 230, 138)"
        }}>
          <div className="flex items-center gap-3">
            <div className={`flex h-10 w-10 items-center justify-center rounded-lg transition-transform group-hover:scale-110 ${
              paymentStatus === "paid" ? "bg-emerald-50" : paymentStatus === "failed" ? "bg-rose-50" : "bg-amber-50"
            }`}>
              {paymentStatus === "paid" ? (
                <CheckCircle2 size={20} className="text-emerald-600" />
              ) : paymentStatus === "failed" ? (
                <XCircle size={20} className="text-rose-600" />
              ) : (
                <AlertTriangle size={20} className="text-amber-600" />
              )}
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Payment</p>
              <p className={`mt-0.5 text-sm font-bold ${
                paymentStatus === "paid" ? "text-emerald-700" : paymentStatus === "failed" ? "text-rose-700" : "text-amber-700"
              }`}>
                {paymentStatus === "paid" ? "Paid" : paymentStatus === "failed" ? "Failed" : "Pending"}
                {details.payuHashVerified && " ✓"}
              </p>
            </div>
          </div>
        </div>

        <div className="group rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition-all hover:shadow-md" style={{
          borderColor: reportStatus === "ready" ? "rgb(167, 243, 208)" : reportStatus === "failed" ? "rgb(254, 205, 211)" : reportStatus === "processing" ? "rgb(191, 219, 254)" : "rgb(226, 232, 240)"
        }}>
          <div className="flex items-center gap-3">
            <div className={`flex h-10 w-10 items-center justify-center rounded-lg transition-transform group-hover:scale-110 ${
              reportStatus === "ready" ? "bg-emerald-50" : reportStatus === "failed" ? "bg-rose-50" : reportStatus === "processing" ? "bg-blue-50" : "bg-slate-50"
            }`}>
              {reportStatus === "ready" ? (
                <CheckCircle2 size={20} className="text-emerald-600" />
              ) : reportStatus === "failed" ? (
                <XCircle size={20} className="text-rose-600" />
              ) : (
                <Loader2 size={20} className={`${reportStatus === "processing" ? "animate-spin text-blue-600" : "text-slate-400"}`} />
              )}
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Report</p>
              <p className={`mt-0.5 text-sm font-bold ${
                reportStatus === "ready" ? "text-emerald-700" : reportStatus === "failed" ? "text-rose-700" : reportStatus === "processing" ? "text-blue-700" : "text-slate-600"
              }`}>
                {reportStatus === "ready" ? "Ready" : reportStatus === "failed" ? "Failed" : reportStatus === "processing" ? "Processing" : "Awaiting Payment"}
              </p>
            </div>
          </div>
        </div>

        <div className="group rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition-all hover:border-purple-300 hover:shadow-md">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-purple-50 transition-transform group-hover:scale-110">
              <FileText size={20} className="text-purple-600" />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Score</p>
              <p className="mt-0.5 text-sm font-bold text-slate-900">
                {details.score !== null ? details.score : "—"}
                {details.band && <span className="ml-1 text-xs text-slate-500">({details.band.label})</span>}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content Grid */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left Column - Details */}
        <div className="space-y-6 lg:col-span-2">
          {/* Customer Info */}
          <Section title="Customer Information" icon={User}>
            <div className="grid gap-4 sm:grid-cols-2">
              <InfoRow label="Name" value={`${details.firstName} ${details.lastName}`.trim()} />
              <InfoRow label="Mobile" value={details.mobile} />
              <InfoRow label="Email" value={details.email} />
              <InfoRow label="Order Created" value={dateTime(details.createdAt)} />
            </div>
          </Section>

          {/* Payment Info */}
          <Section title="Payment Details" icon={CreditCard}>
            <div className="grid gap-4 sm:grid-cols-2">
              <InfoRow label="Amount" value={money(details.amount)} />
              <InfoRow label="PayU Status" value={details.payuStatus} />
              <InfoRow label="Transaction ID" value={details.payuPaymentId || "—"} />
              <InfoRow label="Payment Mode" value={details.payuMode || "—"} />
              <InfoRow 
                label="Hash Verified" 
                value={
                  <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
                    details.payuHashVerified ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"
                  }`}>
                    {details.payuHashVerified ? <CheckCircle2 size={12} /> : <XCircle size={12} />}
                    {details.payuHashVerified ? "Verified" : "Not Verified"}
                  </span>
                }
              />
              <InfoRow label="Paid At" value={dateTime(details.paidAt)} />
            </div>
          </Section>

          {/* Report Info */}
          <Section title="Report Details" icon={FileText}>
            <div className="grid gap-4 sm:grid-cols-2">
              <InfoRow label="Provider" value={details.provider || "—"} />
              <InfoRow label="Reference ID" value={details.referenceId || "—"} />
              <InfoRow label="Score" value={details.score !== null ? details.score : "—"} />
              <InfoRow label="Band" value={details.band?.label || "—"} />
              <InfoRow label="Checked At" value={dateTime(details.checkedAt)} />
              <InfoRow 
                label="Report PDF" 
                value={
                  details.reportUrl ? (
                    <a 
                      href={details.reportUrl} 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-blue-600 hover:underline"
                    >
                      Download PDF
                      <svg width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M10 1v4m0 0H6m4 0L4 11"/>
                      </svg>
                    </a>
                  ) : "—"
                }
              />
            </div>
          </Section>

          {/* Failure Info - Only show if not displayed prominently above */}
          {!details.status.includes("failed") && (details.failureReason || details.failureMessage) && (
            <Section title="Failure Information" icon={AlertTriangle}>
              {details.failureReason && (
                <InfoRow label="Reason" value={<span className="text-rose-600">{details.failureReason}</span>} />
              )}
              {details.failureMessage && (
                <InfoRow label="Message" value={<span className="text-rose-600">{details.failureMessage}</span>} />
              )}
            </Section>
          )}
        </div>

        {/* Right Column - Sidebar */}
        <div className="space-y-6">
          {/* Consent Info */}
          <Section title="Consent" icon={Shield}>
            <InfoRow 
              label="Consent Given" 
              value={
                <span className={`inline-flex items-center gap-1.5 ${details.consent ? "text-emerald-700" : "text-slate-400"}`}>
                  {details.consent ? <CheckCircle2 size={14} /> : <XCircle size={14} />}
                  {details.consent ? "Yes" : "No"}
                </span>
              }
            />
            <InfoRow label="Consent Time" value={dateTime(details.consentAt)} />
            <InfoRow label="IP Address" value={details.consentIp} />
          </Section>

          {/* Retry Info */}
          {(details.reportRetryAt || details.canRetry) && (
            <Section title="Retry Status" icon={RefreshCw}>
              <InfoRow 
                label="Can Retry" 
                value={
                  <span className={`inline-flex items-center gap-1.5 ${details.canRetry ? "text-emerald-700" : "text-slate-400"}`}>
                    {details.canRetry ? <CheckCircle2 size={14} /> : <XCircle size={14} />}
                    {details.canRetry ? "Yes" : "No"}
                  </span>
                }
              />
              {details.reportRetryAt && (
                <>
                  <InfoRow label="Retried At" value={dateTime(details.reportRetryAt)} />
                  <InfoRow label="Requested By" value={details.reportRetryRequestedBy} />
                </>
              )}
            </Section>
          )}
        </div>
      </div>

      {/* Confirm Dialogs */}
      {retryOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-2xl">
            <h3 className="text-lg font-bold text-slate-900">Retry Report?</h3>
            <p className="mt-2 text-sm text-slate-600">
              This will request the credit report again from the provider. The order must have verified payment. Continue?
            </p>
            <div className="mt-6 flex gap-3">
              <button
                onClick={() => setRetryOpen(false)}
                disabled={submitting}
                className="flex-1 rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={() => void handleRetry()}
                disabled={submitting}
                className="flex-1 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50"
              >
                {submitting ? "Retrying..." : "Retry Report"}
              </button>
            </div>
          </div>
        </div>
      )}

      {deleteOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-rose-50">
                <AlertTriangle size={20} className="text-rose-600" />
              </div>
              <h3 className="text-lg font-bold text-slate-900">Delete Order?</h3>
            </div>
            <p className="mt-3 text-sm text-slate-600">
              Order {orderId} will be permanently deleted. This cannot be undone.
            </p>
            <div className="mt-6 flex gap-3">
              <button
                onClick={() => setDeleteOpen(false)}
                disabled={deleting}
                className="flex-1 rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={() => void handleDelete()}
                disabled={deleting}
                className="flex-1 rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-rose-700 disabled:opacity-50"
              >
                {deleting ? "Deleting..." : "Delete Permanently"}
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
};

export default CreditScoreOrderDetail;
