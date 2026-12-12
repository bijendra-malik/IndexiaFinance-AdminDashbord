import { useEffect, useState } from "react";
import { Loader2, UserCheck } from "lucide-react";
import {
  assignEligibilityCheck,
  getEligibilityAssignees,
  type EligibilityAssignee,
  type EligibilityCheck,
} from "../../../api/eligibilityChecks";
import { getApiErrorMessage } from "../../../utils/apiError";
import { getLoanTypeLabel, resolveLoanSlug } from "../../../constants/loanTypes";
import { Section } from "../eligibilityDetailParts";
import { dateTime } from "../eligibilityUtils";

/*
==========================================
Assignment card (super admin only)

One check belongs to at most one active Admin/SubAdmin. The team list is
already limited by the product scope the super admin ticked on "Create admin
login": a check for Project Loan lists only the admins who have Project Loan
(or every product). The assigned admin then sees only their own checks.
==========================================
*/

/** "All products" or the labels of the products the admin may work. */
const scopeText = (row: EligibilityAssignee): string =>
  row.loanAccess === "all"
    ? "All products"
    : row.loanAccess.map((slug) => getLoanTypeLabel(slug)).join(", ");

export const AssignmentPanel = ({
  check,
  onChanged,
}: {
  check: EligibilityCheck;
  onChanged: (next: EligibilityCheck) => void;
}) => {
  const currentId = check.assignedTo?.id ?? "";
  const productSlug = resolveLoanSlug(check.productKey || check.product);
  const productLabel = getLoanTypeLabel(productSlug);

  const [assignees, setAssignees] = useState<EligibilityAssignee[]>([]);
  const [optionsLoading, setOptionsLoading] = useState(true);
  const [chosen, setChosen] = useState(currentId);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    setOptionsLoading(true);

    getEligibilityAssignees()
      .then((rows) => {
        if (!cancelled) setAssignees(rows);
      })
      .catch((loadError: unknown) => {
        if (!cancelled) {
          setError(getApiErrorMessage(loadError, "Could not load the team list."));
        }
      })
      .finally(() => {
        if (!cancelled) setOptionsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const save = async () => {
    if (saving) return;
    setSaving(true);
    setError("");

    try {
      const next = await assignEligibilityCheck(check.id, chosen || null);
      onChanged(next);
    } catch (saveError: unknown) {
      setError(getApiErrorMessage(saveError, "Could not update the assignment."));
    } finally {
      setSaving(false);
    }
  };

  const candidates = assignees.filter(
    (row) =>
      row.loanAccess === "all" || row.loanAccess.some((slug) => slug === productSlug)
  );

  /* The current owner may have no product scope (or be inactive) — keep the name. */
  const ownerOutsideList =
    check.assignedTo !== null && !candidates.some((row) => row.id === currentId);

  return (
    <Section title="Assignment" subtitle="Only the assigned team member sees this check.">
      <div className="space-y-2.5">
        {check.assignedTo ? (
          <div className="rounded-lg bg-emerald-50 px-2.5 py-2 ring-1 ring-emerald-100 ring-inset">
            <p className="flex items-center gap-1.5 text-[11.5px] font-semibold text-emerald-700">
              <UserCheck size={12} /> {check.assignedTo.name || check.assignedTo.email}
            </p>
            <p className="mt-0.5 text-[10px] text-emerald-700/80">
              {check.assignedTo.role || "Admin"}
              {check.assignedBy ? ` · assigned by ${check.assignedBy.name || "super admin"}` : ""}
              {check.assignedAt ? ` · ${dateTime(check.assignedAt)}` : ""}
            </p>
          </div>
        ) : (
          <p className="rounded-lg bg-slate-50 px-2.5 py-2 text-[11px] text-slate-500">
            Not assigned to anyone yet.
          </p>
        )}

        <label className="block text-[10px] font-bold tracking-wide text-slate-400 uppercase">
          Assign to · {productLabel}
          <select
            value={chosen}
            onChange={(event) => setChosen(event.target.value)}
            disabled={optionsLoading || saving}
            className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[11.5px] font-medium text-slate-700 normal-case outline-none focus:border-emerald-400 disabled:opacity-60"
          >
            <option value="">Unassigned</option>
            {ownerOutsideList && check.assignedTo && (
              <option value={check.assignedTo.id}>
                {check.assignedTo.name || check.assignedTo.email} — current owner
              </option>
            )}
            {candidates.map((row) => (
              <option key={row.id} value={row.id}>
                {row.name || row.loginId || row.email} — {row.role} · {scopeText(row)}
              </option>
            ))}
          </select>
        </label>

        {!optionsLoading && candidates.length === 0 && (
          <p className="rounded-lg bg-amber-50 px-2.5 py-2 text-[10.5px] text-amber-800">
            No team member has {productLabel} in their scope. Add it in Team access →
            edit that admin's loan products.
          </p>
        )}

        <button
          type="button"
          onClick={() => void save()}
          disabled={saving || optionsLoading || chosen === currentId}
          className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-1.5 text-[11.5px] font-semibold text-white transition hover:bg-emerald-600 disabled:opacity-50"
        >
          {saving && <Loader2 size={12} className="animate-spin" />}
          {optionsLoading ? "Loading team…" : "Save assignment"}
        </button>

        {error && <p className="text-[10.5px] font-medium text-rose-600">{error}</p>}
      </div>
    </Section>
  );
};
