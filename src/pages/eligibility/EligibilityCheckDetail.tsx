import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { DollarSign, Loader2, Percent, TrendingUp, Wallet, XCircle } from "lucide-react";
import AdminLayout from "../../components/layout/AdminLayout";
import { useAuth } from "../../context/AuthContext";
import { getApiErrorMessage } from "../../utils/apiError";
import {
  formatRupees,
  getEligibilityCheck,
  getEligibilityChecks,
  type EligibilityCheck,
} from "../../api/eligibilityChecks";
import { clientKeyOf, clientPath } from "./eligibilityUtils";
import { DetailTopBar } from "./eligibilityDetailParts";
import { totalInterest } from "./checkBreakdown";
import {
  ActivityPanel,
  ApplicantHeader,
  BreakdownPanel,
  CapsPanel,
  CommercialPanel,
  DecisionCard,
  HomePanel,
  LeasePanel,
  PropertyPanel,
  RecordPanel,
  ResultCard,
  SnapshotPanel,
} from "./CheckDetailPanels";

/*
==========================================
Eligibility check detail — /eligibility-checks/:checkId

The whole truth for one record: who it was, what result came back, how the
amount was calculated, and the same client's other checks. This file only loads
data and wires the panels together — the calculation breakdown lives in
`checkBreakdown.ts` and each section in its own panel.
==========================================
*/

/* Financial Summary Card - shows profit calculations */
const FinancialSummaryCard = ({ check }: { check: EligibilityCheck }) => {
  if (!check.eligible || !check.monthlyEmi || !check.tenureMonths || !check.maxLoanAmount) {
    return null;
  }

  const principal = check.maxLoanAmount;
  const monthlyEmi = check.monthlyEmi;
  const tenure = check.tenureMonths;
  const roi = check.roi ?? 0;

  const totalPayment = monthlyEmi * tenure;
  const interest = totalInterest(check) ?? 0;
  const monthlyInterestIncome = interest / tenure;
  const profitMargin = (interest / principal) * 100;

  const metrics = [
    {
      label: "Total Payment",
      value: formatRupees(totalPayment),
      icon: Wallet,
      color: "from-blue-500 to-blue-600",
      bgColor: "bg-blue-50",
      textColor: "text-blue-700",
    },
    {
      label: "Total Interest",
      value: formatRupees(interest),
      icon: DollarSign,
      color: "from-emerald-500 to-emerald-600",
      bgColor: "bg-emerald-50",
      textColor: "text-emerald-700",
    },
    {
      label: "Monthly Interest Income",
      value: formatRupees(monthlyInterestIncome),
      icon: TrendingUp,
      color: "from-purple-500 to-purple-600",
      bgColor: "bg-purple-50",
      textColor: "text-purple-700",
    },
    {
      label: "Profit Margin",
      value: `${profitMargin.toFixed(2)}%`,
      icon: Percent,
      color: "from-amber-500 to-amber-600",
      bgColor: "bg-amber-50",
      textColor: "text-amber-700",
    },
  ];

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-sm font-bold uppercase tracking-wide text-slate-500">
          Financial Summary
        </h3>
        <span className="rounded-full bg-gradient-to-r from-emerald-500 to-blue-500 px-3 py-1 text-xs font-bold text-white">
          Profit Analysis
        </span>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {metrics.map((metric) => {
          const Icon = metric.icon;
          return (
            <div
              key={metric.label}
              className="group relative overflow-hidden rounded-xl border border-slate-200 bg-gradient-to-br from-white to-slate-50 p-4 transition-all hover:shadow-lg"
            >
              <div
                className={`absolute right-0 top-0 h-20 w-20 -translate-y-8 translate-x-8 rounded-full bg-gradient-to-br ${metric.color} opacity-10 transition-transform group-hover:scale-150`}
              />
              <div className="relative">
                <div className={`mb-2 inline-flex rounded-lg ${metric.bgColor} p-2`}>
                  <Icon size={18} className={metric.textColor} />
                </div>
                <p className="text-xs font-semibold text-slate-500">{metric.label}</p>
                <p className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">
                  {metric.value}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-4 rounded-lg bg-gradient-to-r from-slate-50 to-blue-50 p-3">
        <p className="text-xs leading-relaxed text-slate-600">
          <span className="font-semibold">Loan Details:</span> Principal of{" "}
          {formatRupees(principal)} at {roi}% p.a. for {tenure} months generates{" "}
          {formatRupees(interest)} interest income with a {profitMargin.toFixed(2)}% profit
          margin.
        </p>
      </div>
    </div>
  );
};

const EligibilityCheckDetail = () => {
  const { checkId = "" } = useParams<{ checkId: string }>();
  const { workspacePath } = useAuth();

  const [check, setCheck] = useState<EligibilityCheck | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [history, setHistory] = useState<EligibilityCheck[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  useEffect(() => {
    if (!checkId) return undefined;
    let cancelled = false;
    setLoading(true);

    getEligibilityCheck(checkId)
      .then((fresh) => {
        if (cancelled) return;
        if (!fresh.id) {
          setCheck(null);
          setError("This eligibility check was not found. It may have been deleted.");
          return;
        }
        setCheck(fresh);
        setError("");
      })
      .catch((loadError: unknown) => {
        if (cancelled) return;
        setCheck(null);
        setError(getApiErrorMessage(loadError, "Could not load this eligibility check."));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [checkId, reloadKey]);

  /* Other checks with the same mobile / email — the client's full calculator history. */
  useEffect(() => {
    const mobile = check?.mobile.trim() ?? "";
    const email = check?.email.trim().toLowerCase() ?? "";
    if (!mobile && !email) {
      setHistory([]);
      return undefined;
    }

    let cancelled = false;
    setHistoryLoading(true);

    getEligibilityChecks({ search: mobile || email, limit: 100 })
      .then((list) => {
        if (cancelled) return;
        setHistory(
          list.checks.filter(
            (row) =>
              (mobile && row.mobile.trim() === mobile) ||
              (email && row.email.trim().toLowerCase() === email)
          )
        );
      })
      .catch(() => {
        if (!cancelled) setHistory([]);
      })
      .finally(() => {
        if (!cancelled) setHistoryLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [check?.mobile, check?.email]);

  const listPath = `${workspacePath}/eligibility-checks`;
  const clientHref = check ? clientPath(workspacePath, clientKeyOf(check)) : listPath;

  return (
    <AdminLayout>
      <DetailTopBar
        listPath={listPath}
        loading={loading}
        onRefresh={() => setReloadKey((key) => key + 1)}
      />

      {loading && !check && (
        <div className="flex items-center justify-center gap-2 py-20 text-sm text-slate-400">
          <Loader2 size={17} className="animate-spin" /> Loading check…
        </div>
      )}

      {error && !check && (
        <div
          className="rounded-2xl border border-rose-200 bg-rose-50 px-5 py-10 text-center"
          role="alert"
        >
          <XCircle size={22} className="mx-auto text-rose-400" />
          <p className="mt-2 text-sm font-semibold text-rose-700">{error}</p>
          <Link
            to={listPath}
            className="mt-2 inline-block text-xs font-semibold text-rose-700 underline"
          >
            Back to all checks
          </Link>
        </div>
      )}

      {check && (
        <div className="space-y-4">
          <ApplicantHeader
            check={check}
            historyCount={history.length}
            clientHref={clientHref}
          />

          <div className="grid gap-4 lg:grid-cols-3">
            <ResultCard check={check} />
            <SnapshotPanel check={check} />
          </div>

          {/* Financial Summary Card - Only show for eligible loans */}
          {check.eligible && <FinancialSummaryCard check={check} />}

          <div className="grid gap-4 lg:grid-cols-3">
            <div className="space-y-4 lg:col-span-2">
              {check.commercial ? (
                /* The whole commercial calculation in one panel: income first, LTV/DSCR caps separate. */
                <CommercialPanel check={check} />
              ) : (
                <>
                  <BreakdownPanel check={check} />
                  <CapsPanel check={check} />
                </>
              )}
              <HomePanel check={check} />
              <PropertyPanel check={check} />
              <LeasePanel check={check} />
            </div>

            <div className="space-y-4">
              <RecordPanel check={check} />
              <ActivityPanel
                history={history}
                currentId={check.id}
                loading={historyLoading}
                workspacePath={workspacePath}
                clientHref={clientHref}
              />
              <DecisionCard workspacePath={workspacePath} />
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
};

export default EligibilityCheckDetail;
