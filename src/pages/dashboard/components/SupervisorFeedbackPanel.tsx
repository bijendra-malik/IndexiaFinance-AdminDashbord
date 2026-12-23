import { Link } from "react-router-dom";
import { MessageSquare } from "lucide-react";
import {
  REVIEW_STATE_META,
  type ReviewRecord,
} from "../../../api/adminReviews";
import { adminLabel, applicationDetailPath, formatDateTime } from "../dashboardUtils";
import { Panel } from "./DashboardCards";

/* Review record se us record ka page — feedback card ka "Open" link. */
const feedbackTargetPath = (record: ReviewRecord): string | null => {
  if (record.entity === "franchise" && record.applicationId) {
    return `/franchises/${record.applicationId}`;
  }
  if (record.entity === "customer" && record.applicationId) {
    return `/customers?customer=${encodeURIComponent(record.applicationId)}`;
  }
  return applicationDetailPath(record.slug, record.applicationId);
};

/*
Super admin / sub admin ka feedback — loan dashboard aur module dashboard dono
par same card. Pehle ye sirf loan branch ke andar tha, isliye customers /
franchises wale admins ko review ka note dikhta hi nahi tha.
*/
const SupervisorFeedbackPanel = ({ records }: { records: ReviewRecord[] }) => {
  if (records.length === 0) return null;

  return (
    <Panel
      className="mb-4"
      title="Supervisor feedback"
      subtitle="What the super admin or sub admin decided on your updates"
    >
      <ul className="divide-y divide-slate-100">
        {records.slice(0, 5).map((record) => {
          const meta = REVIEW_STATE_META[record.state];
          const path = feedbackTargetPath(record);
          return (
            <li key={record.key} className="flex items-start gap-3 px-5 py-3">
              <span
                className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-500"
                aria-hidden
              >
                <MessageSquare size={14} />
              </span>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ring-1 ${meta.chip}`}
                  >
                    {meta.label}
                  </span>
                  <span className="text-xs font-semibold text-slate-700">
                    {adminLabel(record.reviewedByName)}
                  </span>
                  <span className="text-[10px] text-slate-400">
                    {formatDateTime(record.reviewedAt)}
                  </span>
                </div>

                <div className="mt-1 flex items-center gap-2">
                  {record.applicationId && (
                    <span className="font-mono text-[10px] text-slate-400">
                      {record.applicationId}
                    </span>
                  )}
                  {path && (
                    <Link
                      to={path}
                      className="ml-auto text-[11px] font-semibold text-sky-700 hover:underline"
                    >
                      Open record
                    </Link>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      {records.length > 5 && (
        <p className="border-t border-slate-100 px-5 py-2.5 text-[11px] text-slate-400">
          Showing 5 of {records.length} reviews.
        </p>
      )}
    </Panel>
  );
};

export default SupervisorFeedbackPanel;
