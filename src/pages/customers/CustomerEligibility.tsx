import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { BadgeCheck, ChevronRight, ClipboardList, LoaderCircle, XCircle } from "lucide-react";
import {
  formatRupees,
  getEligibilityChecks,
  type EligibilityCheck,
} from "../../api/eligibilityChecks";
import { useAuth } from "../../context/AuthContext";
import { getApiErrorMessage } from "../../utils/apiError";
import { checkPath, dateTime } from "../eligibility/eligibilityUtils";

/*
==========================================
Customer eligibility checks — /customers/:id

Website calculator ke jo checks is customer ke mobile ya email se hue hain, wo
sab yahan ek jagah. Pehle row expand hoti thi; ab har row apne check page par
le jaati hai (`/eligibility-checks/:id`) jahan poora calculation hai — aur upar
"All checks" link us client ke saare checks dikhata hai.

Data wahi endpoint hai jo eligibility page use karta hai:
GET /api/admin/eligibility-checks?search=<mobile>&limit=100
==========================================
*/

const BRAND_GRADIENT = "linear-gradient(135deg,rgb(6,106,156),rgb(38,174,144))";

const CustomerEligibility = ({ mobile, email }: { mobile: string; email: string }) => {
  const { workspacePath } = useAuth();
  const [checks, setChecks] = useState<EligibilityCheck[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const mobileKey = mobile.trim();
  const emailKey = email.trim().toLowerCase();
  const search = mobileKey || emailKey;

  useEffect(() => {
    if (!search) {
      setChecks([]);
      setLoading(false);
      return undefined;
    }

    let cancelled = false;
    setLoading(true);

    getEligibilityChecks({ search, limit: 100 })
      .then((list) => {
        if (cancelled) return;
        /* Search partial match karta hai — exact mobile ya email par hi rakho. */
        setChecks(
          list.checks.filter(
            (check) =>
              (mobileKey && check.mobile.trim() === mobileKey) ||
              (emailKey && check.email.trim().toLowerCase() === emailKey)
          )
        );
        setError("");
      })
      .catch((loadError: unknown) => {
        if (cancelled) return;
        setChecks([]);
        setError(getApiErrorMessage(loadError, "Unable to load eligibility checks."));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [search, mobileKey, emailKey]);

  const eligible = checks.filter((check) => check.eligible).length;
  const clientKey = mobileKey || emailKey;

  return (
    <section className="mt-5 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
        <div>
          <h2 className="flex items-center gap-2 font-semibold text-slate-800">
            <ClipboardList size={17} className="text-sky-700" /> Eligibility checks
            {!loading && <span className="text-sm font-normal text-slate-400">({checks.length})</span>}
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Website calculator ke saare checks is customer ke mobile / email par — kaun se product
            eligible the aur us waqt ka calculation.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
          {checks.length > 0 && (
            <>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-emerald-700 ring-1 ring-emerald-200">
                <BadgeCheck size={12} /> {eligible} eligible
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-1 text-rose-700 ring-1 ring-rose-200">
                <XCircle size={12} /> {checks.length - eligible} not eligible
              </span>
              <Link
                to={`${workspacePath}/eligibility-checks/client/${encodeURIComponent(clientKey)}`}
                className="inline-flex items-center gap-0.5 rounded-lg border border-slate-200 px-2.5 py-1 text-[rgb(6,106,156)] transition hover:border-[rgb(6,106,156)]"
              >
                Client profile <ChevronRight size={12} />
              </Link>
            </>
          )}
        </div>
      </div>

      {!search ? (
        <p className="px-5 py-8 text-center text-sm text-slate-400">
          Is customer ka mobile / email nahi hai, is liye eligibility checks match nahi ho sakte.
        </p>
      ) : loading ? (
        <div className="flex items-center justify-center gap-2 py-10 text-sm text-slate-400">
          <LoaderCircle size={16} className="animate-spin" /> Loading eligibility checks…
        </div>
      ) : error ? (
        <p className="px-5 py-8 text-center text-sm text-rose-600" role="alert">
          {error}
        </p>
      ) : checks.length === 0 ? (
        <div className="flex flex-col items-center gap-1.5 px-5 py-10 text-center">
          <span
            className="flex h-10 w-10 items-center justify-center rounded-2xl text-white"
            style={{ background: BRAND_GRADIENT }}
          >
            <ClipboardList size={18} />
          </span>
          <p className="text-sm font-semibold text-slate-700">No eligibility checks</p>
          <p className="max-w-sm text-xs leading-relaxed text-slate-400">
            Is customer ne abhi website ka eligibility calculator isi mobile / email se use nahi kiya.
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-slate-100">
          {checks.map((check) => (
            <li key={check.id}>
              <Link
                to={checkPath(workspacePath, check.id)}
                className="flex w-full flex-wrap items-center gap-3 px-4 py-3 text-left transition hover:bg-slate-50/80"
              >
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                    check.eligible ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-600"
                  }`}
                  aria-hidden
                >
                  {check.eligible ? <BadgeCheck size={16} /> : <XCircle size={16} />}
                </span>

                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-1.5">
                    <span className="text-sm font-semibold text-slate-800">{check.productLabel}</span>
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-500">
                      {check.checkNo || check.id.slice(-6)}
                    </span>
                    {!check.eligible && check.reason && (
                      <span className="rounded bg-rose-50 px-1.5 py-0.5 text-[10px] font-semibold text-rose-600">
                        {check.reason}
                      </span>
                    )}
                  </span>
                  <span className="mt-0.5 block truncate text-[11px] text-slate-500">
                    {formatRupees(check.monthlyIncome)}/mo
                    {check.annualIncome > 0 ? ` · ${formatRupees(check.annualIncome)}/yr` : ""}
                    {` · EMI ${formatRupees(check.existingEmi)}`}
                    {` · net ${formatRupees(check.netIncome)}`}
                    {` · ${dateTime(check.checkedAt)}`}
                  </span>
                </span>

                <span className="shrink-0 text-right">
                  <span className="block text-sm font-bold tabular-nums text-slate-800">
                    {check.eligible ? formatRupees(check.maxLoanAmount) : "—"}
                  </span>
                  <span className="block text-[10px] text-slate-400">
                    {check.emi === null ? "No EMI" : `EMI ${formatRupees(check.emi)}/mo`}
                  </span>
                </span>

                <span className="hidden w-24 shrink-0 text-right sm:block">
                  <span className="block text-[11px] font-semibold text-slate-600">
                    {check.roi === null ? "Rate on request" : `${check.roi}%`}
                  </span>
                  <span className="block text-[10px] text-slate-400">
                    {check.tenureMonths === null ? "—" : `${check.tenureMonths} mo`}
                  </span>
                </span>

                <ChevronRight size={15} className="shrink-0 text-slate-400" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};

export default CustomerEligibility;
