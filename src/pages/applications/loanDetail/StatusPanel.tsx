import type { LoanStatus, PersonalLoan } from "../../../api/personalLoans";
import { roleLabel } from "../../../utils/auditFormat";
import RejectionBanner from "./RejectionBanner";
import { DT } from "./ui";

type Props = {
  loan: PersonalLoan;
  decidedAt: string | null;
  canDecide: boolean;
  canUpdateStatus: boolean;
  nextStatuses: LoanStatus[];
  onPickStatus: (status: LoanStatus) => void;
};

/* Rejection reason, admin recommendation aur status change card. */
const StatusPanel = ({ loan, decidedAt, canDecide, canUpdateStatus, nextStatuses, onPickStatus }: Props) => (
  <>
    {loan.status === "Rejected" && (
      <RejectionBanner note={loan.adminNote} decidedAt={decidedAt} />
    )}

    {loan.statusRecommendation?.status &&
      (loan.status === "Submitted" || loan.status === "Pending") && (
        <section className="rounded-2xl border border-amber-200 bg-amber-50/70 p-5 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h3 className="text-sm font-semibold text-amber-900">Admin recommendation</h3>
              <p className="mt-1 text-xs text-amber-800">
                <span className="font-semibold">
                  {loan.statusRecommendation.recommendedByName || "An admin"}
                </span>{" "}
                <span className="rounded bg-white/70 px-1.5 py-0.5 text-[10px] font-bold text-amber-800 ring-1 ring-amber-200">
                  {roleLabel(loan.statusRecommendation.recommendedByRole) || "Normal admin"}
                </span>{" "}
                recommended marking this application{" "}
                <span className="font-semibold">{loan.statusRecommendation.status}</span>
                {loan.statusRecommendation.recommendedAt
                  ? ` on ${DT(loan.statusRecommendation.recommendedAt)}`
                  : ""}
                .
              </p>
              {loan.statusRecommendation.note && (
                <p className="mt-2 whitespace-pre-wrap break-words text-sm text-amber-900">
                  {loan.statusRecommendation.note}
                </p>
              )}
            </div>
            <div className="flex flex-col gap-2">
              <span className="rounded-full border border-amber-200 bg-white px-3 py-1 text-xs font-bold text-amber-800">
                Awaiting decision
              </span>
              <span className="text-[10px] text-amber-700 text-center">
                Can be decided by a super admin or sub admin
              </span>
            </div>
          </div>
        </section>
      )}

    {canUpdateStatus ? (
      <section className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-sm font-semibold text-slate-800">Application status</h3>
          <p className="mt-1 text-xs text-slate-500">
            {nextStatuses.length
              ? "Choose a permitted next status. Approved and rejected decisions cannot be changed."
              : "This application has a final status and can no longer be changed."}
          </p>
          {!canDecide && nextStatuses.length > 0 && (
            <p className="mt-1 text-[11px] text-slate-400">
              Saved on the application immediately — the sub admin and super admin are notified.
            </p>
          )}
        </div>
        {nextStatuses.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {nextStatuses.map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => onPickStatus(status)}
                className={`rounded-lg px-3 py-2 text-xs font-semibold transition ${
                  status === "Rejected"
                    ? "border border-red-200 text-red-700 hover:bg-red-50"
                    : status === "Approved"
                      ? "bg-emerald-600 text-white hover:bg-emerald-700"
                      : "border border-amber-200 text-amber-800 hover:bg-amber-50"
                }`}
              >
                {status === "Pending" ? "Mark Pending" : status}
              </button>
            ))}
          </div>
        )}
      </section>
    ) : (
      <section className="flex flex-col gap-2 rounded-2xl border border-slate-200 bg-slate-50/70 p-5 shadow-sm">
        <div>
          <h3 className="text-sm font-semibold text-slate-800">Application status</h3>
          <p className="mt-1 text-xs text-slate-500">
            Sub admins review admin work; recording a decision needs the final-decision
            permission. A super admin can also take this decision.
          </p>
        </div>
      </section>
    )}
  </>
);

export default StatusPanel;
