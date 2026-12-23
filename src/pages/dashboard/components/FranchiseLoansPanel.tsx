import { Panel } from "./DashboardCards";

const FranchiseLoansPanel = ({
  rows,
  total,
}: {
  rows: { slug?: string; label: string; count: number }[];
  total: number;
}) => (
  <Panel
    className="mb-5"
    title="Franchise customer loans"
    subtitle="Applications filed by franchise customers for the products assigned to you"
    action={
      <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold tabular-nums text-slate-700">
        {total.toLocaleString("en-IN")}
      </span>
    }
  >
    {rows.length === 0 ? (
      <p className="px-5 py-8 text-center text-sm text-slate-400">
        No franchise-customer loans in your assigned products yet.
      </p>
    ) : (
      <ul className="divide-y divide-slate-100">
        {rows.map((product) => (
          <li
            key={product.slug ?? product.label}
            className="flex items-center justify-between gap-3 px-5 py-2.5 text-sm"
          >
            <span className="truncate text-slate-600">{product.label}</span>
            <span className="shrink-0 font-semibold tabular-nums text-slate-800">
              {product.count.toLocaleString("en-IN")}
            </span>
          </li>
        ))}
      </ul>
    )}
  </Panel>
);

export default FranchiseLoansPanel;
