import { Link } from "react-router-dom";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import type { DashboardStats } from "../../../api/dashboard";
import { applicationDetailPath } from "../dashboardUtils";
import { CARD_ROWS } from "../dashboardView";
import { Panel } from "./DashboardCards";

const PendingDecisionsPanel = ({
  pendingDecisions,
}: {
  pendingDecisions?: DashboardStats["pendingDecisions"];
}) => {
  const items = pendingDecisions?.items ?? [];

  return (
    <Panel
      title={`Decision pending (${pendingDecisions?.total ?? 0})`}
      action={
        <Link
          to="/review"
          className="shrink-0 text-xs font-semibold text-sky-700 hover:underline"
        >
          View all
        </Link>
      }
    >
      {items.length === 0 ? (
        <div className="flex flex-col items-center gap-2 px-5 py-10 text-center">
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-emerald-50 text-emerald-500">
            <CheckCircle2 size={20} />
          </span>
          <p className="text-sm font-semibold text-slate-700">No decisions pending</p>
          <p className="max-w-sm text-xs leading-relaxed text-slate-400">
            Admin suggestions will appear here
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] table-fixed">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50">
                <th className="w-[28%] px-5 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wide text-slate-500">Applicant</th>
                <th className="w-[18%] px-3 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wide text-slate-500">Product</th>
                <th className="w-[15%] px-3 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wide text-slate-500">Current</th>
                <th className="w-[15%] px-3 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wide text-slate-500">Suggested</th>
                <th className="w-[24%] px-5 py-2.5 text-right text-[11px] font-semibold uppercase tracking-wide text-slate-500">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.slice(0, CARD_ROWS).map((item) => {
                const reviewPath =
                  item.entity === "loan"
                    ? applicationDetailPath(item.slug, item.id) ?? "/applications"
                    : item.entity === "customer"
                    ? `/customers?customer=${encodeURIComponent(item.id)}`
                    : `/franchises/${item.id}`;

                const suggestedColor = item.suggestedStatus?.toLowerCase() === "approved"
                  ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
                  : item.suggestedStatus?.toLowerCase() === "rejected"
                  ? "bg-red-50 text-red-700 ring-red-200"
                  : "bg-blue-50 text-blue-700 ring-blue-200";

                return (
                  <tr key={`${item.entity}-${item.id}`} className="hover:bg-slate-50/70">
                    <td className="max-w-[9rem] px-5 py-2.5">
                      <p className="truncate text-[13px] font-semibold text-slate-800">
                        {item.name || "Unnamed"}
                      </p>
                      {item.referenceNo && (
                        <p className="truncate font-mono text-[11px] text-slate-400">
                          {item.referenceNo}
                        </p>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-[12.5px] text-slate-600">
                      <p className="truncate">
                        {item.entity === "loan"
                          ? item.productLabel ?? "Loan"
                          : item.entity === "customer"
                          ? "Customer"
                          : "Franchise"}
                      </p>
                    </td>
                    <td className="px-3 py-2.5">
                      <span className="inline-flex whitespace-nowrap rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700 ring-1 ring-slate-200">
                        {item.status || "—"}
                      </span>
                    </td>
                    <td className="px-3 py-2.5">
                      <span className={`inline-flex whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ${suggestedColor}`}>
                        {item.suggestedStatus || "—"}
                      </span>
                    </td>
                    <td className="px-5 py-2.5 text-right">
                      <Link
                        to={reviewPath}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11.5px] font-semibold text-slate-700 transition hover:border-[rgb(6,106,156)] hover:bg-slate-50 hover:text-[rgb(6,106,156)]"
                      >
                        Review
                        <ArrowRight size={11} />
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  );
};

export default PendingDecisionsPanel;
