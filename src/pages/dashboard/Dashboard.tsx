import { useEffect, useMemo, useState } from "react";
import AdminLayout from "../../components/layout/AdminLayout";
import { useAuth } from "../../context/AuthContext";
import { getApiErrorMessage } from "../../utils/apiError";
import { isFranchiseOnlyScope } from "../../utils/adminAccess";
import {
  getDashboardStats,
  type DashboardStats,
  type ProductStat,
  type RecentApplication,
} from "../../api/dashboard";
import { getLoansBySlug, isFranchiseCustomerLoan, type PersonalLoan } from "../../api/personalLoans";
import { getLoanTypeLabel } from "../../constants/loanTypes";
import { approvalRateOf, type Bucket } from "./dashboardUtils";
import { fetchReceivedReviews, type ReviewRecord } from "../../api/adminReviews";
import { DataWarning } from "./components/DashboardCards";
import DashboardHero from "./components/DashboardHero";
import HeadlineCards from "./components/HeadlineCards";
import DashboardCharts from "./components/DashboardCharts";
import FranchiseLoansPanel from "./components/FranchiseLoansPanel";
import PendingDecisionsPanel from "./components/PendingDecisionsPanel";
import SuperAdminUpdatesPanel from "./components/SuperAdminUpdatesPanel";
import RegularAdminUpdatesPanel from "./components/RegularAdminUpdatesPanel";
import DashboardDetailsTabs from "./components/DashboardDetailsTabs";
import {
  DashboardAccessBlocked,
  DashboardErrorState,
  DashboardLoadingState,
  DashboardNoProductsState,
} from "./components/DashboardStates";
import SupervisorFeedbackPanel from "./components/SupervisorFeedbackPanel";
import ModuleDashboardOverview from "./ModuleDashboardOverview";
import SupervisorDashboard from "./SupervisorDashboard";
import { ROLE_THEME, TABS, productSlug, type TabId } from "./dashboardView";

const AdminDashboard = () => {
  const {
    admin, loanAccess, canAccessLoan, accessibleLoanTypes, isSuperAdmin, canAccessModule, moduleAccess,
  } =
    useAuth();

  const canSeeCustomers = isSuperAdmin || canAccessModule("customers");
  const canSeeFranchises = isSuperAdmin || canAccessModule("franchises");
  /*
  Franchise-only admin (Franchises tick, Customers nahi): dashboard bhi sirf
  franchise customers ke loans ka hona chahiye — normal customer ke nahi.
  */
  const franchiseOnlyAdmin = isFranchiseOnlyScope(moduleAccess);

  const [rawStats, setRawStats] = useState<DashboardStats | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [reloadToken, setReloadToken] = useState(0);
  const [tab, setTab] = useState<TabId>("products");
  /* Super admin / sub admin ne mere updates par kya review kiya. */
  const [feedback, setFeedback] = useState<ReviewRecord[]>([]);
  /* Franchise-only dashboard: loan rows seedhe product endpoints se, taaki scope exact ho. */
  const [franchiseLoans, setFranchiseLoans] = useState<{
    key: string;
    products: { slug: string; rows: PersonalLoan[] }[] | null;
    error: string;
  } | null>(null);
  const loanSlugKey = accessibleLoanTypes.map((loan) => loan.slug).join(",");
  const franchiseLoansKey = `${loanSlugKey}:${reloadToken}`;
  const currentFranchiseLoans =
    franchiseLoans?.key === franchiseLoansKey ? franchiseLoans : null;
  /* Load hone tak normal (org-wide) dashboard flash na ho. */
  const franchiseScopeLoading =
    franchiseOnlyAdmin && Boolean(loanSlugKey) && !currentFranchiseLoans;
  const franchiseLoansError = currentFranchiseLoans?.error ?? "";

  // No synchronous setState in the effect body — state only settles when the
  // request resolves.
  useEffect(() => {
    let cancelled = false;
    /* Franchise stats backend dashboard response ke saath hi aate hain. */
    getDashboardStats()
      .then((data) => {
        if (!cancelled) setRawStats(data);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(getApiErrorMessage(err, "Unable to load dashboard data."));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [reloadToken]);

  useEffect(() => {
    if (!franchiseOnlyAdmin || !loanSlugKey) return;
    let cancelled = false;
    const slugs = loanSlugKey.split(",");
    const key = `${loanSlugKey}:${reloadToken}`;
    Promise.allSettled(slugs.map((slug) => getLoansBySlug(slug))).then((results) => {
      if (cancelled) return;
      const failed = results.find(
        (result): result is PromiseRejectedResult => result.status === "rejected"
      );
      if (failed) {
        /* Ek product fail ho to scope adhoora hai — zeros dikhana galat hoga. */
        setFranchiseLoans({
          key,
          products: null,
          error: getApiErrorMessage(failed.reason, "Unable to load franchise loan statistics."),
        });
        return;
      }
      setFranchiseLoans({
        key,
        products: slugs.map((slug, index) => {
          const result = results[index];
          return { slug, rows: result.status === "fulfilled" ? result.value : [] };
        }),
        error: "",
      });
    });
    return () => {
      cancelled = true;
    };
  }, [franchiseOnlyAdmin, loanSlugKey, reloadToken]);

  useEffect(() => {
    if (isSuperAdmin) return;
    let cancelled = false;
    fetchReceivedReviews().then((records) => {
      if (!cancelled) setFeedback(records);
    });
    return () => {
      cancelled = true;
    };
  }, [reloadToken, isSuperAdmin]);

  const refresh = () => {
    setError("");
    setLoading(true);
    setReloadToken((token) => token + 1);
  };

  /*
  A restricted admin only sees the products a super admin assigned. Totals are
  recomputed from those rows so the headline numbers, the donut and the product
  list all describe the same slice instead of leaking org-wide counts.
  */
  const backendMode = rawStats?.dashboardMode;
  const modeAllowed =
    backendMode === "customers"
      ? canSeeCustomers
      : backendMode === "franchises"
        ? canSeeFranchises
        : backendMode === "accounts"
          ? canSeeCustomers && canSeeFranchises
          : false;
  const dashboardMode = modeAllowed ? backendMode : undefined;
  /*
  Backend ne module overview bheja hai lekin wo admin ke access me nahi — ye
  loan dashboard nahi dikhana, warna module-only admin ko loan KPIs dikh jaate
  hain. Aise case me saaf "access nahi" state render hoti hai.
  */
  const modeBlocked = Boolean(backendMode) && !modeAllowed;

  /*
  Franchise-only admin ke dashboard numbers franchise loans se bante hain —
  normal customer ki applications kisi bhi KPI, chart ya table me nahi aati.
  Directory ke bina scope verify nahi hota, is liye us case me null (error state).
  */
  const franchiseScope = useMemo(() => {
    const groups = currentFranchiseLoans?.products;
    if (!franchiseOnlyAdmin || !groups) return null;

    /*
    Backend franchise-scope admin ko sirf franchise customers ki applications
    deta hai (franchiseCustomer set). Marker filter safety hai — direct customer
    ka loan kisi bhi KPI, chart ya table me na gin jaye.
    */
    const scopedGroups = groups.map(({ slug, rows }) => ({
      slug,
      rows: rows.filter(isFranchiseCustomerLoan),
    }));

    const products: ProductStat[] = scopedGroups.map(({ slug, rows: scoped }) => {
      const statusCount = (status: string) =>
        scoped.filter((loan) => (loan.status ?? "").toLowerCase() === status).length;
      const approvedRows = scoped.filter((loan) => (loan.status ?? "").toLowerCase() === "approved");
      return {
        slug,
        label: getLoanTypeLabel(slug),
        total: scoped.length,
        submitted: statusCount("submitted"),
        pending: statusCount("pending"),
        approved: approvedRows.length,
        rejected: statusCount("rejected"),
        requestedAmount: scoped.reduce((total, loan) => total + (loan.loanAmount ?? 0), 0),
        approvedAmount: approvedRows.reduce((total, loan) => total + (loan.loanAmount ?? 0), 0),
      };
    });

    const visible = scopedGroups.flatMap(({ slug, rows }) => rows.map((loan) => ({ slug, loan })));
    const approved = products.reduce((total, product) => total + product.approved, 0);
    const rejected = products.reduce((total, product) => total + product.rejected, 0);
    const recent: RecentApplication[] = [...visible]
      .sort((a, b) => new Date(b.loan.createdAt).getTime() - new Date(a.loan.createdAt).getTime())
      .slice(0, 10)
      .map(({ slug, loan }) => ({
        _id: loan._id,
        slug,
        label: getLoanTypeLabel(slug),
        fullName: loan.fullName ?? "",
        mobile: loan.mobile ?? "",
        loanType: loan.loanType ?? "",
        status: loan.status ?? "Submitted",
        loanAmount: loan.loanAmount,
        createdAt: loan.createdAt,
      }));

    return {
      products,
      recent,
      loanIds: new Set(visible.map(({ loan }) => loan._id)),
      totalApplications: products.reduce((total, product) => total + product.total, 0),
      submitted: products.reduce((total, product) => total + product.submitted, 0),
      pending: products.reduce((total, product) => total + product.pending, 0),
      approved,
      rejected,
      requestedAmount: products.reduce((total, product) => total + product.requestedAmount, 0),
      approvedAmount: products.reduce((total, product) => total + product.approvedAmount, 0),
      approvalRate: approvalRateOf(approved, rejected) ?? 0,
    };
  }, [franchiseOnlyAdmin, currentFranchiseLoans]);

  const baseStats: DashboardStats | null = rawStats
    ? loanAccess === "all"
      ? rawStats
      : (() => {
          const products = rawStats.products.filter((product) => canAccessLoan(productSlug(product)));
          const recent = rawStats.recent.filter((application) => canAccessLoan(productSlug(application)));
          const sum = (pick: (row: DashboardStats["products"][number]) => number) =>
            products.reduce((total, product) => total + pick(product), 0);
          const totalApplications = sum((product) => product.total);
          const approved = sum((product) => product.approved);
          const rejected = sum((product) => product.rejected);
          /*
          Approval rate ka matlab decided applications me se approved — backend
          bhi yahi formula use karta hai (approved / (approved + rejected)).
          */
          return {
            ...rawStats,
            products,
            recent,
            totalApplications,
            submitted: sum((product) => product.submitted),
            pending: sum((product) => product.pending),
            approved,
            rejected,
            requestedAmount: sum((product) => product.requestedAmount),
            approvedAmount: sum((product) => product.approvedAmount),
            approvalRate: approvalRateOf(approved, rejected) ?? 0,
          };
        })()
    : null;

  /*
  Franchise-only admin: base (org-wide) numbers ki jagah franchise loans ka
  scope. Load/error me stats null rehta hai — org-wide numbers kabhi flash nahi
  hote. Admin updates bhi sirf inhi applications ke rakhe jaate hain.
  */
  const stats: DashboardStats | null = !franchiseOnlyAdmin
    ? baseStats
    : franchiseScope && baseStats
      ? {
          ...baseStats,
          products: franchiseScope.products,
          recent: franchiseScope.recent,
          totalApplications: franchiseScope.totalApplications,
          submitted: franchiseScope.submitted,
          pending: franchiseScope.pending,
          approved: franchiseScope.approved,
          rejected: franchiseScope.rejected,
          requestedAmount: franchiseScope.requestedAmount,
          approvedAmount: franchiseScope.approvedAmount,
          approvalRate: franchiseScope.approvalRate,
          recentUpdates: baseStats.recentUpdates.filter((update) =>
            franchiseScope.loanIds.has(update.applicationId)
          ),
        }
      : null;

  /* Franchise scope verify na ho to org-wide numbers dikhane se behtar error hai. */
  const blockingError = error || (franchiseOnlyAdmin ? franchiseLoansError : "");

  /*
  Card ka trend line recent applications ke dinon ka cumulative count hai.
  Teen se kam din ho to line nahi dikhti — do points se "growth" dikhana
  galat hoga.
  */
  const applicationTrend = (() => {
    if (!stats) return undefined;
    const perDay = new Map<string, number>();
    for (const { createdAt } of stats.recent) {
      const date = new Date(createdAt);
      if (Number.isNaN(date.getTime())) continue;
      const key = date.toISOString().slice(0, 10);
      perDay.set(key, (perDay.get(key) ?? 0) + 1);
    }
    if (perDay.size < 3) return undefined;
    let running = 0;
    return [...perDay.keys()].sort().map((key) => (running += perDay.get(key)!));
  })();

  /*
  "Recent Accounts" lists customer and franchise logins — super-admin context.
  A restricted admin's dashboard is loan products and applications only.
  */
  const tabs = isSuperAdmin ? TABS : TABS.filter((entry) => entry.id !== "accounts");

  const tabCount = (id: TabId) => {
    if (!stats) return 0;
    if (id === "products") return stats.products.length;
    if (id === "applications") return stats.recent.length;
    if (id === "updates") return stats.recentUpdates.length;
    return stats.recentAccounts.length;
  };

  const buckets: { key: Bucket; count: number }[] = stats
    ? [
        { key: "Approved", count: stats.approved },
        { key: "Pending", count: stats.pending },
        { key: "Submitted", count: stats.submitted },
        { key: "Rejected", count: stats.rejected },
      ]
    : [];

  /*
  Franchise customer loans panel — assigned admin ke liye, uske assigned
  products tak. Franchise admin ka poora dashboard hi ye loans hai, is liye
  uska alag panel nahi.
  */
  const showFranchiseLoans =
    !isSuperAdmin &&
    !franchiseOnlyAdmin &&
    canSeeFranchises &&
    accessibleLoanTypes.length > 0 &&
    !!stats &&
    !modeBlocked;

  const franchiseLoanRows = (stats?.franchiseCustomerLoans.products ?? []).filter((product) =>
    canAccessLoan(product.slug)
  );
  const franchiseLoanTotal = franchiseLoanRows.length
    ? franchiseLoanRows.reduce((total, product) => total + product.count, 0)
    : loanAccess === "all"
      ? stats?.franchiseCustomerLoans.total ?? 0
      : 0;

  // The dashboard aggregates four endpoints separately, so a partial failure is
  // reported without hiding the numbers that did load.
  const warnings = stats
    ? [
        franchiseLoansError || undefined,
        stats.franchiseCustomersError && canSeeFranchises ? stats.franchiseCustomersError : undefined,
      ].filter((message): message is string => Boolean(message))
    : [];

  const theme = isSuperAdmin ? ROLE_THEME.super : ROLE_THEME.admin;

  /* Hero ki ek line — nested ternary JSX me padhna mushkil tha. */
  const welcomeLine = franchiseOnlyAdmin
    ? `Loan applications filed by franchise customers, across the ${stats?.products.length ?? 0} product(s) assigned to you.`
    : dashboardMode === "customers"
      ? "Here is your customer account overview."
      : dashboardMode === "franchises"
        ? "Here is your franchise registration overview."
        : dashboardMode === "accounts"
          ? "Here is your customer and franchise account overview."
          : modeBlocked
            ? "This overview is not included in your module access."
            : loanAccess === "all"
              ? "Live overview across every loan product."
              : `Showing the ${stats?.products.length ?? 0} loan product(s) assigned to you.`;

  return (
    <AdminLayout>
      <DashboardHero
        theme={theme}
        adminName={admin?.name}
        welcomeLine={welcomeLine}
        generatedAt={stats?.generatedAt}
        loading={loading}
        onRefresh={refresh}
      />

      {blockingError && !stats ? (
        <DashboardErrorState message={blockingError} onRetry={refresh} />
      ) : (loading || franchiseScopeLoading) && !stats ? (
        <DashboardLoadingState />
      ) : franchiseOnlyAdmin && !loanSlugKey ? (
        <DashboardNoProductsState />
      ) : stats ? (
        <>
          <DataWarning messages={error ? [error, ...warnings] : warnings} />
          {!isSuperAdmin && <SupervisorFeedbackPanel records={feedback} />}
          {dashboardMode && !franchiseOnlyAdmin ? (
            <>
              <ModuleDashboardOverview stats={{ ...stats, dashboardMode }} />
              {showFranchiseLoans && (
                <FranchiseLoansPanel rows={franchiseLoanRows} total={franchiseLoanTotal} />
              )}
            </>
          ) : modeBlocked ? (
            <DashboardAccessBlocked backendMode={backendMode} />
          ) : (
            <>
              <HeadlineCards
                stats={stats}
                isSuperAdmin={isSuperAdmin}
                applicationTrend={applicationTrend}
                franchiseOnlyAdmin={franchiseOnlyAdmin}
                showFranchiseLoans={showFranchiseLoans}
                franchiseLoanTotal={franchiseLoanTotal}
              />
              <DashboardCharts
                products={stats.products}
                buckets={buckets}
                totalApplications={stats.totalApplications}
                isSuperAdmin={isSuperAdmin}
              />
              {showFranchiseLoans && (
                <FranchiseLoansPanel rows={franchiseLoanRows} total={franchiseLoanTotal} />
              )}
              {isSuperAdmin && (
                <div className="mb-4 grid gap-4 lg:grid-cols-2">
                  <PendingDecisionsPanel pendingDecisions={stats.pendingDecisions} />
                  <SuperAdminUpdatesPanel updates={stats.recentUpdates} />
                </div>
              )}
              {!isSuperAdmin && <RegularAdminUpdatesPanel updates={stats.recentUpdates} />}
              <DashboardDetailsTabs
                tabs={tabs}
                activeTab={tab}
                onTabChange={setTab}
                tabCount={tabCount}
                theme={theme}
                products={stats.products}
                recent={stats.recent}
                recentUpdates={stats.recentUpdates}
                recentAccounts={stats.recentAccounts}
              />
            </>
          )}
        </>
      ) : null}
    </AdminLayout>
  );
};

/**
 * Role ke hisaab se do dashboard:
 *   sub admin -> supervision console (review queue, escalations, admins)
 *   baaki sab -> loan/application dashboard
 */
const Dashboard = () => {
  const { isSubAdmin } = useAuth();
  return isSubAdmin ? <SupervisorDashboard /> : <AdminDashboard />;
};

export default Dashboard;
