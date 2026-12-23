import { Link } from "react-router-dom";
import { MessageSquare } from "lucide-react";
import type { AdminActivityUpdate } from "../../../api/dashboard";
import { adminLabel, shortDateTime } from "../dashboardUtils";
import { avatarGradient, initialsOf } from "../../../utils/auditFormat";
import { CARD_ROWS } from "../dashboardView";
import { Panel } from "./DashboardCards";

const SuperAdminUpdatesPanel = ({ updates }: { updates: AdminActivityUpdate[] }) => (
  <Panel
    title="Admin updates"
    action={
      <Link
        to="/activity"
        className="shrink-0 text-xs font-semibold text-sky-700 hover:underline"
      >
        View all
      </Link>
    }
  >
    {updates.length === 0 ? (
      <div className="flex flex-col items-center gap-2 px-5 py-10 text-center">
        <span className="flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-400">
          <MessageSquare size={18} />
        </span>
        <p className="text-sm font-semibold text-slate-700">No admin updates yet</p>
        <p className="max-w-sm text-xs leading-relaxed text-slate-400">
          Team activity will appear here
        </p>
      </div>
    ) : (
      <>
        <ul className="divide-y divide-slate-100">
          {updates.slice(0, CARD_ROWS).map((update) => {
            const who = adminLabel(update.addedByName);
            const isDecision = update.kind === "status";
            const isRecommendation = update.kind === "recommendation";

            return (
              <li key={update._id} className="flex items-start gap-3 px-5 py-3 hover:bg-slate-50/70">
                <span
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white"
                  style={{ background: avatarGradient(who) }}
                >
                  {initialsOf(who)}
                </span>
                <div className="min-w-0 flex-1">
                  {/* Ek line ki sentence: kaun, kis record par, kya hua. */}
                  <p className="text-[13px] leading-5 text-slate-700">
                    <span className="font-semibold text-slate-800">{who}</span>{" "}
                    {isDecision
                      ? "updated"
                      : isRecommendation
                        ? "suggested a decision on"
                        : "added a note on"}{" "}
                    <span className="font-semibold text-slate-800">
                      {update.fullName || "Applicant"}
                    </span>
                    {update.applicationNo && (
                      <span className="ml-1 font-mono text-[11px] text-slate-400">
                        {update.applicationNo}
                      </span>
                    )}
                    {isDecision && (
                      <span className="text-slate-500">
                        {": "}
                        {update.text || "Status changed"}
                      </span>
                    )}
                  </p>

                  {!isDecision && update.text && (
                    <p className="mt-1 line-clamp-2 text-[12px] leading-5 text-slate-600">
                      {update.text}
                    </p>
                  )}

                  <p className="mt-0.5 text-[11px] text-slate-400">
                    {shortDateTime(update.addedAt)}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
        {updates.length > CARD_ROWS && (
          <div className="border-t border-slate-100 px-5 py-2.5">
            <p className="text-[11px] text-slate-400">
              Showing {CARD_ROWS} of {updates.length} updates
            </p>
          </div>
        )}
      </>
    )}
  </Panel>
);

export default SuperAdminUpdatesPanel;
