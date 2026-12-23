import { Link } from "react-router-dom";
import { MessageSquare } from "lucide-react";
import type { AdminActivityUpdate } from "../../../api/dashboard";
import { adminLabel, shortDateTime } from "../dashboardUtils";
import { CARD_ROWS } from "../dashboardView";
import { EmptyState, Panel } from "./DashboardCards";
import { UserAvatar } from "./tableUi";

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
      <EmptyState
        icon={<MessageSquare size={18} />}
        title="No admin updates yet"
        text="Team activity will appear here"
      />
    ) : (
      <>
        <ul className="divide-y divide-slate-100">
          {updates.slice(0, CARD_ROWS).map((update) => {
            const who = adminLabel(update.addedByName);
            const isDecision = update.kind === "status";
            const isRecommendation = update.kind === "recommendation";

            return (
              <li key={update._id} className="flex items-start gap-3 px-5 py-3 hover:bg-slate-50/70">
                <UserAvatar name={who} />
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
