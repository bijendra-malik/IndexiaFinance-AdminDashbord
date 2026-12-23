import type { DashboardStats } from "../../../api/dashboard";
import {
  approvalRateOf,
  formatApprovalRate,
  formatCompactCurrency,
  formatCurrency,
} from "../dashboardUtils";
import { ContextStrip, SummaryCard } from "./DashboardCards";

const HeadlineCards = ({
  stats,
  isSuperAdmin,
  applicationTrend,
  franchiseOnlyAdmin,
  showFranchiseLoans,
  franchiseLoanTotal,
}: {
  stats: DashboardStats;
  isSuperAdmin: boolean;
  applicationTrend?: number[];
  franchiseOnlyAdmin: boolean;
  showFranchiseLoans: boolean;
  franchiseLoanTotal: number;
}) => (
  <>
    {/* ── Headline numbers ─────────────────────────────────────────── */}
    <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <SummaryCard
        label="Total Applications"
        value={stats.totalApplications.toLocaleString("en-IN")}
        sub={`${stats.submitted.toLocaleString("en-IN")} Submitted · ${stats.pending.toLocaleString("en-IN")} Pending`}
        sparkline={applicationTrend}
      />
      <SummaryCard
        label="Approval Rate"
        value={formatApprovalRate(approvalRateOf(stats.approved, stats.rejected))}
        sub={`${stats.approved.toLocaleString("en-IN")} Approved · ${stats.rejected.toLocaleString("en-IN")} Rejected`}
        badge={
          stats.approved + stats.rejected > 0
            ? `${(stats.approved + stats.rejected).toLocaleString("en-IN")} decided`
            : undefined
        }
      />
      <SummaryCard
        label="Sanctioned Value"
        value={formatCompactCurrency(stats.approvedAmount)}
        sub={`of ${formatCompactCurrency(stats.requestedAmount)} Requested · ${stats.products.length} Product${stats.products.length === 1 ? "" : "s"}`}
      />
      <SummaryCard
        label={isSuperAdmin ? "Network & Customers" : "Franchise Customers"}
        value={
          isSuperAdmin
            ? `${stats.totalCustomers.toLocaleString("en-IN")} Customers`
            : stats.franchiseCustomerTotal.toLocaleString("en-IN")
        }
        sub={
          isSuperAdmin
            ? `${stats.totalFranchises.toLocaleString("en-IN")} Franchises · ${stats.franchiseCustomerTotal.toLocaleString("en-IN")} Clients`
            : `${stats.totalFranchises.toLocaleString("en-IN")} Franchises · Through franchise network`
        }
      />
    </div>

    {/* ── Context numbers ──────────────────────────────────────────── */}
    <div className="mb-4">
      <ContextStrip
        items={[
          // Customers / franchises are super-admin context only.
          ...(isSuperAdmin
            ? [
                {
                  label: "Customers",
                  value: stats.totalCustomers.toLocaleString("en-IN"),
                  title: "Accounts with the Customer role",
                },
                {
                  label: "Franchises",
                  value: stats.totalFranchises.toLocaleString("en-IN"),
                  title: "Franchise login accounts",
                },
                {
                  label: "Franchise Customers",
                  value: stats.franchiseCustomerTotal.toLocaleString("en-IN"),
                  title: "Customers referred by franchises",
                },
              ]
            : []),
          /* Franchise admin ka poora dashboard hi franchise customers ke loans hai. */
          ...(franchiseOnlyAdmin
            ? [
                {
                  label: "Franchise customers",
                  value: stats.franchiseCustomerTotal.toLocaleString("en-IN"),
                  title: "Customers registered through franchises",
                },
              ]
            : []),
          /* Franchise-only admin ka Total Applications hi franchise loans hai. */
          ...(showFranchiseLoans && !franchiseOnlyAdmin
            ? [
                {
                  label: "Franchise customer loans",
                  value: franchiseLoanTotal.toLocaleString("en-IN"),
                  title: "Loans filed by franchise customers for your assigned products",
                },
              ]
            : []),
          {
            label: "Requested Value",
            value: formatCompactCurrency(stats.requestedAmount),
            title: formatCurrency(stats.requestedAmount),
          },
          {
            label: "Sanctioned Value",
            value: formatCompactCurrency(stats.approvedAmount),
            title: formatCurrency(stats.approvedAmount),
          },
        ]}
      />
    </div>
  </>
);

export default HeadlineCards;
