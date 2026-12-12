import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Loader2, XCircle } from "lucide-react";
import AdminLayout from "../../components/layout/AdminLayout";
import { useAuth } from "../../context/AuthContext";
import { getApiErrorMessage } from "../../utils/apiError";
import {
  getEligibilityCheck,
  getEligibilityChecks,
  type EligibilityCheck,
} from "../../api/eligibilityChecks";
import { clientKeyOf, clientPath } from "./eligibilityUtils";
import { DetailTopBar } from "./eligibilityDetailParts";
import { AssignmentPanel } from "./components/EligibilityAssignment";
import {
  ActivityPanel,
  ApplicantHeader,
  BindingPanel,
  CapsPanel,
  CommercialPanel,
  DecisionCard,
  FinancialSummary,
  FunnelPanel,
  HomePanel,
  LeasePanel,
  OfferPanel,
  PropertyPanel,
  RecordPanel,
  SnapshotPanel,
} from "./CheckDetailPanels";

/*
==========================================
Eligibility check detail — /eligibility-checks/:checkId

The whole truth for one record: who it was, what result came back, how the
amount was calculated, and the same client's other checks.

Layout is the underwriter view: applicant strip on top, the indicative offer
next to the binding constraint, then the financial strip, the calculation
funnel and the cap comparison. Snapshot, record meta, history and actions sit
in the right rail. This file only loads data and places the panels — each
section lives in `CheckDetailPanels.tsx`.
==========================================
*/

const EligibilityCheckDetail = () => {
  const { checkId = "" } = useParams<{ checkId: string }>();
  const { workspacePath, isSuperAdmin } = useAuth();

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
        current={check ? check.checkNo || check.id : undefined}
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
          <Link to={listPath} className="mt-2 inline-block text-xs font-semibold text-rose-700 underline">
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
            listPath={listPath}
          />

          <div className="grid gap-4 lg:grid-cols-3">
            <div className="space-y-4 lg:col-span-2">
              <div
                className={`grid gap-4 ${
                  check.binding ? "xl:grid-cols-[1.7fr_1fr]" : ""
                }`}
              >
                <OfferPanel check={check} />
                <BindingPanel check={check} />
              </div>

              <FinancialSummary check={check} />

              {check.commercial ? (
                /* The whole commercial calculation in one panel: income first, LTV/DSCR caps separate. */
                <CommercialPanel check={check} />
              ) : (
                <>
                  <FunnelPanel check={check} />
                  <CapsPanel check={check} />
                </>
              )}

              <HomePanel check={check} />
              <PropertyPanel check={check} />
              <LeasePanel check={check} />
            </div>

            <div className="space-y-4">
              {/* Assignment belongs to the super admin — the assignee just sees the check. */}
              {isSuperAdmin && (
                /* key: dusra check khule to picker apne owner se shuru ho. */
                <AssignmentPanel key={check.id} check={check} onChanged={setCheck} />
              )}
              <SnapshotPanel check={check} />
              <RecordPanel check={check} />
              <ActivityPanel
                history={history}
                currentId={check.id}
                loading={historyLoading}
                workspacePath={workspacePath}
                clientHref={clientHref}
              />
              <DecisionCard workspacePath={workspacePath} clientHref={clientHref} />
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
};

export default EligibilityCheckDetail;
