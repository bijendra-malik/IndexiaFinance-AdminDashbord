import { reviewKey, type ReviewRecord } from "../../../api/adminReviews";
import type { AdminActivityUpdate } from "../../../api/adminActivity";
import type { LoanStatus, PersonalLoan } from "../../../api/personalLoans";
import ConfirmDialog from "../../../components/common/ConfirmDialog";
import ReviewDialog from "../../review/components/ReviewDialog";

type Props = {
  loan: PersonalLoan | null;
  label: string;
  pendingDelete: boolean;
  isDeleting: boolean;
  onConfirmDelete: () => void;
  onCancelDelete: () => void;
  reviewing: AdminActivityUpdate | null;
  reviews: Record<string, ReviewRecord>;
  onCloseReview: () => void;
  onReviewsSaved: (records: Record<string, ReviewRecord>) => void;
  pendingStatus: LoanStatus | null;
  isUpdatingStatus: boolean;
  statusNote: string;
  onStatusNoteChange: (note: string) => void;
  onConfirmStatus: () => void;
  onCancelStatus: () => void;
};

/* Delete, review aur status dialogs. */
const DecisionDialogs = ({
  loan, label, pendingDelete, isDeleting, onConfirmDelete, onCancelDelete,
  reviewing, reviews, onCloseReview, onReviewsSaved,
  pendingStatus, isUpdatingStatus, statusNote, onStatusNoteChange, onConfirmStatus, onCancelStatus,
}: Props) => (
  <>
    {pendingDelete && loan && (
      <ConfirmDialog
        title={`Delete ${label} application?`}
        message={`Applicant: ${loan.fullName ?? "—"} · ID: ${loan._id}. Their saved form details will be removed permanently.`}
        confirmText={loan._id.slice(-8).toUpperCase()}
        confirmLabel="Delete Application"
        isSubmitting={isDeleting}
        onConfirm={onConfirmDelete}
        onCancel={onCancelDelete}
      />
    )}
    {reviewing && (
      <ReviewDialog
        update={reviewing}
        existing={reviews[reviewKey(reviewing)]}
        onClose={onCloseReview}
        onSaved={onReviewsSaved}
      />
    )}
    {pendingStatus && pendingStatus !== "Rejected" && (
      <ConfirmDialog
        title={`Set application to ${pendingStatus.toLowerCase()}?`}
        message={`This records the application as ${pendingStatus.toLowerCase()}. This decision cannot be changed later.`}
        confirmLabel={`Set ${pendingStatus}`}
        danger={false}
        isSubmitting={isUpdatingStatus}
        onConfirm={onConfirmStatus}
        onCancel={onCancelStatus}
      />
    )}
    {pendingStatus === "Rejected" && (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            onConfirmStatus();
          }}
          className="w-full max-w-md rounded-xl bg-white p-6 shadow-2xl"
        >
          <h2 className="text-lg font-semibold text-slate-800">Reject application?</h2>
          <p className="mt-1 text-sm text-slate-500">
            This decision is final. Add an optional note for the rejection record.
          </p>
          <textarea
            autoFocus
            value={statusNote}
            onChange={(event) => onStatusNoteChange(event.target.value)}
            maxLength={500}
            rows={4}
            placeholder="Reason for rejection (optional)"
            className="mt-4 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-100"
          />
          <p className="mt-1 text-right text-xs text-slate-400">{statusNote.length}/500</p>
          <div className="mt-5 flex justify-end gap-2">
            <button
              type="button"
              disabled={isUpdatingStatus}
              onClick={onCancelStatus}
              className="rounded-lg px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isUpdatingStatus}
              className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50"
            >
              {isUpdatingStatus ? "Please wait..." : "Reject application"}
            </button>
          </div>
        </form>
      </div>
    )}
  </>
);

export default DecisionDialogs;
