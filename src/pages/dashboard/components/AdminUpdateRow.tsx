import { Link } from "react-router-dom";
import { CheckCircle2, Clock, MessageSquare } from "lucide-react";
import type { AdminActivityUpdate } from "../../../api/dashboard";
import { updateTagLabel } from "../../../api/adminUpdates";
import { avatarGradient, initialsOf } from "../../../utils/auditFormat";
import {
  adminLabel,
  applicationDetailPath,
  roleLabel,
  shortDateTime,
} from "../dashboardUtils";

/* Customer/franchise rows apne record par jaate hain, loans apne application par. */
const updateTargetPath = (update: AdminActivityUpdate): string | null | undefined => {
  if (update.entity === "customer") {
    return `/customers?customer=${encodeURIComponent(update.entityId || update.applicationId)}`;
  }
  if (update.entity === "franchise") {
    return `/franchises/${update.entityId || update.applicationId}`;
  }
  return applicationDetailPath(update.slug, update.applicationId);
};

/**
 * One admin update, read like a sentence: who (role) → on which product /
 * applicant → what they wrote → when. The stored name can be an email and the
 * role arrives as "SuperAdmin", so both are humanised here.
 */
const AdminUpdateRow = ({ update }: { update: AdminActivityUpdate }) => {
  const detailPath = updateTargetPath(update);
  const who = adminLabel(update.addedByName);
  const role = roleLabel(update.addedByRole);
  const isDecision = update.kind === "status";
  const isRecommendation = update.kind === "recommendation";
  const recordLabel =
    update.entity === "customer" ? "Customer" : update.entity === "franchise" ? "Franchise" : update.label;

  // Left border = kind, so the feed can be scanned without reading the chips.
  const accent = isDecision
    ? "border-l-emerald-400"
    : isRecommendation
      ? "border-l-amber-400"
      : "border-l-slate-300";

  // One chip carries the whole meaning: note, recommendation or decision.
  const kindChip = isDecision
    ? {
        text: update.suggestedStatus ? `Decision: ${update.suggestedStatus}` : "Decision",
        className: "bg-emerald-50 text-emerald-700 ring-emerald-200",
      }
    : isRecommendation
      ? {
          text: update.suggestedStatus
            ? `Recommends ${update.suggestedStatus}`
            : "Recommendation",
          className: "bg-amber-50 text-amber-800 ring-amber-200",
        }
      : { text: "Note", className: "bg-slate-50 text-slate-600 ring-slate-200" };

  const statusTone =
    update.loanStatus === "Approved"
      ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
      : update.loanStatus === "Rejected"
        ? "bg-red-50 text-red-700 ring-red-200"
        : "bg-amber-50 text-amber-700 ring-amber-200";

  return (
    <li
      className={`flex items-start gap-3 border-l-[3px] px-5 py-3 transition hover:bg-slate-50/70 ${accent}`}
    >
      <span
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white"
        style={{ background: avatarGradient(who) }}
        title={update.addedByName}
        aria-hidden
      >
        {initialsOf(who)}
      </span>

      <div className="min-w-0 flex-1">
        {/* kaun + kab, ek line me */}
        <div className="flex min-w-0 items-center gap-1.5">
          <span className="min-w-0 truncate text-sm font-semibold text-slate-800" title={update.addedByName}>
            {who}
          </span>
          {role && (
            <span
              className={`shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                isDecision || /super/i.test(update.addedByRole)
                  ? "bg-amber-50 text-amber-700"
                  : "bg-slate-100 text-slate-600"
              }`}
            >
              {role}
            </span>
          )}
          <span className="ml-auto inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-[10px] text-slate-400">
            <Clock size={11} /> {shortDateTime(update.addedAt)}
          </span>
        </div>

        {/* kis record par + open */}
        <div className="mt-0.5 flex min-w-0 items-center gap-1.5">
          <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
            {recordLabel}
          </span>
          <span className="min-w-0 truncate text-xs font-medium text-slate-700" title={update.fullName}>
            {update.fullName || "Applicant"}
          </span>
          {update.applicationNo && (
            <span className="hidden shrink-0 font-mono text-[10px] text-slate-400 sm:inline">
              {update.applicationNo}
            </span>
          )}
          {detailPath && (
            <Link to={detailPath} className="ml-auto shrink-0 text-[10px] font-semibold whitespace-nowrap text-sky-700 hover:underline">
              Open
            </Link>
          )}
        </div>

        <p
          className="mt-1 whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-700"
          title={update.text}
        >
          {update.text || "—"}
        </p>

        <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[10px]">
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold ring-1 ${kindChip.className}`}
          >
            {isDecision ? (
              <CheckCircle2 size={11} />
            ) : isRecommendation ? (
              <Clock size={11} />
            ) : (
              <MessageSquare size={11} />
            )}
            {kindChip.text}
          </span>
          <span className={`rounded-full px-2 py-0.5 font-semibold ring-1 ${statusTone}`}>
            {update.loanStatus}
          </span>
          {update.tag && update.tag !== "general" && (
            <span className="rounded-full bg-slate-100 px-2 py-0.5 font-semibold text-slate-600">
              {updateTagLabel(update.tag)}
            </span>
          )}
        </div>
      </div>
    </li>
  );
};

export default AdminUpdateRow;
