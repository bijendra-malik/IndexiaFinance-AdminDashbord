import { useState } from "react";
import { MessageSquarePlus, ShieldCheck } from "lucide-react";
import type { AdminActivityUpdate } from "../../../api/adminActivity";
import { reviewKey, type ReviewRecord } from "../../../api/adminReviews";
import type { LoanStatus, PersonalLoan } from "../../../api/personalLoans";
import { getLoanTypeLabel } from "../../../constants/loanTypes";
import type { AdminPermission } from "../../../constants/adminPermissions";
import type { AdminUpdate } from "../../../types/admin.types";

type Props = {
  loan: PersonalLoan;
  loanType: string;
  updates: AdminUpdate[];
  reviews: Record<string, ReviewRecord>;
  isSuperAdmin: boolean;
  viewerName?: string;
  can: (permission: AdminPermission) => boolean;
  updateText: string;
  onUpdateTextChange: (value: string) => void;
  suggestedStatus: LoanStatus | "";
  onSuggestedStatusChange: (value: LoanStatus | "") => void;
  isAdding: boolean;
  onAdd: () => void;
  onReview: (update: AdminActivityUpdate) => void;
};

/*
Admin updates card: super admin ko poora history, assigned admin ko
follow-up likhne ka box + review actions.
*/
const AdminUpdatesCard = ({
  loan, loanType, updates, reviews, isSuperAdmin, viewerName, can,
  updateText, onUpdateTextChange, suggestedStatus, onSuggestedStatusChange,
  isAdding, onAdd, onReview,
}: Props) => {
  /*
  Card bahut lamba ho jaata tha (6-10 rows), isliye page par sirf latest do
  dikhte hain aur "View all" par poora timeline khulta hai.
  */
  const [showAll, setShowAll] = useState(false);

  /* Review key backend activity row jaisi hi honi chahiye. */
  const reviewIdOf = (update: AdminUpdate) =>
    `${loan._id}-${update._id || update.addedAt || ""}`;

  /* Apna hi note review nahi hota — backend bhi yahi rok lagata hai. */
  const isOwnUpdate = (update: AdminUpdate) =>
    !isSuperAdmin &&
    (update.addedByName ?? "").trim().toLowerCase() === (viewerName ?? "").trim().toLowerCase();

  const asActivityUpdate = (update: AdminUpdate): AdminActivityUpdate => ({
    id: reviewIdOf(update),
    applicationId: loan._id,
    productKey: loanType,
    slug: loanType,
    label: getLoanTypeLabel(loanType),
    customerName: loan.fullName ?? "",
    mobile: loan.mobile ?? "",
    applicationNo: loan.applicationNo ?? null,
    loanStatus: loan.status ?? "Submitted",
    loanAmount: loan.loanAmount ?? null,
    text: update.text ?? "",
    kind: update.kind === "recommendation" || update.kind === "status" ? update.kind : "note",
    suggestedStatus: update.suggestedStatus ?? null,
    adminId: update.addedBy ?? null,
    adminName: update.addedByName || "Admin",
    adminRole: update.addedByRole || "",
    addedAt: update.addedAt || "",
  });

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-800">
            {isSuperAdmin ? "Admin updates" : "Application Updates"}
            {updates.length > 0 && (
              <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                {updates.length}
              </span>
            )}
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            {isSuperAdmin
              ? "Full history of notes, status recommendations and final decisions on this application."
              : "Add follow-ups (call done, documents verified, etc.) and recommend a status — your sub admin sees it instantly and reviews it."}
          </p>
        </div>
      </div>

      {!isSuperAdmin && (
        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <input
            type="text"
            value={updateText}
            onChange={(e) => onUpdateTextChange(e.target.value)}
            placeholder="Add an update (e.g. Called customer, Verified documents...)"
            maxLength={500}
            className="flex-1 rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-[rgb(6,106,156)] focus:outline-none focus:ring-2 focus:ring-[rgba(6,106,156,0.2)]"
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                onAdd();
              }
            }}
          />
          <select
            value={suggestedStatus}
            onChange={(e) => onSuggestedStatusChange(e.target.value as LoanStatus | "")}
            aria-label="Recommend a status with this update"
            className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm text-slate-700 focus:border-[rgb(6,106,156)] focus:outline-none focus:ring-2 focus:ring-[rgba(6,106,156,0.2)]"
          >
            <option value="">No status recommendation</option>
            <option value="Pending">Recommend: Under review</option>
            <option value="Approved">Recommend: Approve</option>
            <option value="Rejected">Recommend: Reject</option>
          </select>
          <button
            type="button"
            onClick={onAdd}
            disabled={isAdding || (!updateText.trim() && !suggestedStatus)}
            className="inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:brightness-110 disabled:opacity-60"
            style={{ background: "linear-gradient(135deg,rgb(6,106,156),rgb(38,174,144))" }}
          >
            <MessageSquarePlus size={16} />
            {isAdding ? "Adding..." : "Add Update"}
          </button>
        </div>
      )}

      <div className="mt-4 space-y-3">
        {updates.length === 0 ? (
          <p className="text-xs text-slate-400">No updates added yet.</p>
        ) : (
          (showAll ? updates : updates.slice(0, 2)).map((update, idx) => {
            const updateReviewKey = reviewKey({ id: reviewIdOf(update), applicationId: loan._id, entity: "loan" });
            const review = reviews[updateReviewKey];
            return (
              <div
                key={update._id || `${update.addedAt}-${idx}`}
                className="rounded-xl border border-slate-100 bg-slate-50/70 p-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-slate-700">
                      {update.addedByName || "Admin"}
                    </span>
                    {update.addedByRole && (
                      <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-500 border border-slate-200">
                        {String(update.addedByRole).replace("_", " ")}
                      </span>
                    )}
                    {update.suggestedStatus && (
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                          update.kind === "status"
                            ? "bg-slate-800 text-white"
                            : update.suggestedStatus === "Approved"
                              ? "bg-emerald-100 text-emerald-700"
                              : update.suggestedStatus === "Rejected"
                                ? "bg-red-100 text-red-700"
                                : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {update.kind === "status" ? "Status" : "Recommends"}{" "}
                        {update.suggestedStatus}
                      </span>
                    )}
                    {review && (
                      <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                        review.state === "verified" ? "bg-emerald-50 text-emerald-700 border border-emerald-200" :
                        review.state === "returned" ? "bg-orange-50 text-orange-700 border border-orange-200" :
                        review.state === "escalated" ? "bg-purple-50 text-purple-700 border border-purple-200" :
                        review.state === "decided" ? "bg-blue-50 text-blue-700 border border-blue-200" :
                        "bg-slate-100 text-slate-600"
                      }`}>
                        <ShieldCheck size={10} />
                        {review.state === "verified" ? "Verified" :
                         review.state === "returned" ? "Returned" :
                         review.state === "escalated" ? "Escalated" :
                         review.state === "decided" ? "Decided" : review.state}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    {/*
                    Reviewer ke actions yahin: Verify / Return / Escalate /
                    Decide. Permissions dialog khud gate karta hai.
                    */}
                    {can("updates.review") &&
                      review?.state !== "decided" &&
                      !isOwnUpdate(update) && (
                      <button
                        type="button"
                        onClick={() => onReview(asActivityUpdate(update))}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[10px] font-semibold text-slate-600 transition hover:border-slate-300 hover:bg-slate-50"
                      >
                        <ShieldCheck size={11} />
                        {review ? "Update review" : "Review"}
                      </button>
                    )}
                    <span className="text-[11px] text-slate-400">
                      {update.addedAt ? new Date(update.addedAt).toLocaleString("en-IN") : ""}
                    </span>
                  </div>
                </div>
                <p className="mt-2 text-sm text-slate-700 whitespace-pre-wrap break-words">{update.text}</p>
                {/*
                Normal admin ko sirf action tag dikhta hai — reviewer ka note
                (khaas kar escalate ka andar ka reason) usse nahi dikhna chahiye.
                */}
                {review && review.note && can("updates.review") && (
                  <div className="mt-2 rounded-lg bg-white border border-slate-200 p-2">
                    <p className="text-[10px] font-semibold text-slate-600 mb-1">
                      {review.state === "verified" ? "✓ Supervisor Review:" :
                       review.state === "returned" ? "↩ Returned by Supervisor:" :
                       review.state === "escalated" ? "⬆ Escalated by Supervisor:" : "Review:"}
                    </p>
                    <p className="text-xs text-slate-700">{review.note}</p>
                    {review.reviewedByName && (
                      <p className="mt-1 text-[10px] text-slate-500">
                        — {review.reviewedByName} {review.reviewedAt ? `on ${new Date(review.reviewedAt).toLocaleDateString("en-IN")}` : ""}
                      </p>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
        {updates.length > 2 && (
          <button
            type="button"
            onClick={() => setShowAll((value) => !value)}
            className="inline-flex w-full items-center justify-center rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-[#066a9c] transition hover:bg-slate-50"
          >
            {showAll ? "Show latest only" : `View all ${updates.length} updates`}
          </button>
        )}
      </div>
    </section>
  );
};

export default AdminUpdatesCard;
