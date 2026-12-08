import { Loader2, Trash2 } from "lucide-react";
import type { EligibilityCheck } from "../../../api/eligibilityChecks";

/*
==========================================
Delete confirmations

Deleting a check is permanent, so both the single-row and the bulk action ask
once before calling the API.
==========================================
*/

export const DeleteCheckDialog = ({
  check,
  deleting,
  onCancel,
  onConfirm,
}: {
  check: EligibilityCheck | null;
  deleting: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) => {
  if (!check) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/50 p-4"
      onClick={onCancel}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-label="Delete eligibility check"
        className="w-full max-w-sm rounded-2xl bg-white p-5 text-center shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-rose-50 text-rose-600">
          <Trash2 size={20} />
        </span>
        <h2 className="mt-3 text-base font-bold text-slate-900">Delete this check?</h2>
        <p className="mt-1 text-xs leading-relaxed text-slate-500">
          {check.checkNo ? `${check.checkNo} · ` : ""}
          The record for {check.name || "Unnamed"} will be deleted permanently — it cannot be
          recovered.
        </p>
        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={deleting}
            className="flex-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={deleting}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-rose-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-rose-700 disabled:opacity-60"
          >
            {deleting ? <Loader2 size={13} className="animate-spin" /> : <Trash2 size={13} />}
            {deleting ? "Deleting…" : "Delete"}
          </button>
        </div>
      </div>
    </div>
  );
};

export const BulkDeleteDialog = ({
  open,
  count,
  deleting,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  count: number;
  deleting: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/50 p-4"
      onClick={() => !deleting && onCancel()}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-label="Delete selected checks"
        className="w-full max-w-md rounded-2xl bg-white p-6 text-center shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-rose-50 text-rose-600">
          <Trash2 size={24} />
        </span>
        <h2 className="mt-4 text-lg font-bold text-slate-900">
          Delete {count} check{count > 1 ? "s" : ""}?
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          You are about to permanently delete <span className="font-semibold">{count}</span>{" "}
          eligibility check{count > 1 ? "s" : ""}. This action cannot be undone.
        </p>
        <div className="mt-6 flex gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={deleting}
            className="flex-1 rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={deleting}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-rose-700 disabled:opacity-60"
          >
            {deleting ? (
              <>
                <Loader2 size={16} className="animate-spin" />
                Deleting...
              </>
            ) : (
              <>
                <Trash2 size={16} />
                Delete All
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
