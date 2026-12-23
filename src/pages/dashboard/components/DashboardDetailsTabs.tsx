import type {
  AdminActivityUpdate,
  DashboardAccount,
  ProductStat,
  RecentApplication,
} from "../../../api/dashboard";
import type { RoleTheme, TabId } from "../dashboardView";
import { CARD_SURFACE } from "./DashboardCards";
import { AdminUpdatesTable } from "./AdminUpdatesTable";
import { RecentAccountsTable } from "./RecentAccountsTable";
import { RecentApplicationsTable } from "./RecentApplicationsTable";
import ProductExplorer from "./ProductExplorer";

const DashboardDetailsTabs = ({
  tabs,
  activeTab,
  onTabChange,
  tabCount,
  theme,
  products,
  recent,
  recentUpdates,
  recentAccounts,
}: {
  tabs: { id: TabId; label: string }[];
  activeTab: TabId;
  onTabChange: (id: TabId) => void;
  tabCount: (id: TabId) => number;
  theme: RoleTheme;
  products: ProductStat[];
  recent: RecentApplication[];
  recentUpdates: AdminActivityUpdate[];
  recentAccounts: DashboardAccount[];
}) => (
  <section className={`overflow-hidden ${CARD_SURFACE}`}>
    <div
      role="tablist"
      aria-label="Dashboard detail tables"
      className="scrollbar-hidden flex gap-1 overflow-x-auto border-b border-slate-100 bg-slate-50/60 px-3 pt-3"
    >
      {tabs.map(({ id, label }) => {
        const active = activeTab === id;
        return (
          <button
            key={id}
            type="button"
            role="tab"
            id={`dashboard-tab-${id}`}
            aria-selected={active}
            aria-controls={`dashboard-panel-${id}`}
            onClick={() => onTabChange(id)}
            className={`relative shrink-0 rounded-t-xl px-4 py-2.5 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-300 ${
              active ? "bg-white shadow-sm" : "text-slate-500 hover:bg-white/70 hover:text-slate-700"
            }`}
            style={active ? { color: theme.accent } : undefined}
          >
            {active && (
              <span
                className="absolute inset-x-0 top-0 h-[2px] rounded-t"
                style={{ background: theme.gradient }}
              />
            )}
            {label}
            <span
              className={`ml-2 rounded-full px-2 py-0.5 text-[11px] tabular-nums ${
                active ? "" : "bg-slate-200/70 text-slate-500"
              }`}
              style={active ? { background: theme.soft, color: theme.accent } : undefined}
            >
              {tabCount(id)}
            </span>
          </button>
        );
      })}
    </div>

    <div
      id={`dashboard-panel-${activeTab}`}
      role="tabpanel"
      aria-labelledby={`dashboard-tab-${activeTab}`}
    >
      {activeTab === "products" && <ProductExplorer products={products} />}
      {activeTab === "applications" && <RecentApplicationsTable applications={recent} />}
      {activeTab === "updates" && <AdminUpdatesTable updates={recentUpdates} />}
      {activeTab === "accounts" && <RecentAccountsTable accounts={recentAccounts} />}
    </div>
  </section>
);

export default DashboardDetailsTabs;
