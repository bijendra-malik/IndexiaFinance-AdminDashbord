import type { ReactNode } from "react";
import { Inbox } from "lucide-react";
import type {
  EligibilityCheckStats,
  EligibilityProductRow,
} from "../../../api/eligibilityChecks";
import { count, percentOf } from "../eligibilityUtils";
import { Card } from "./EligibilityUi";

/*
==========================================
Eligibility Rate donut + Product Mix tiles

The ring geometry is shared by the big donut and the tiny per-product rings;
only size and colours differ.
==========================================
*/

const Ring = ({
  size,
  stroke,
  share,
  track,
  progress,
  className,
  label,
  children,
}: {
  size: number;
  stroke: number;
  /** 0..1 */
  share: number;
  track: string;
  progress: string;
  className: string;
  label?: string;
  children?: ReactNode;
}) => {
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;

  return (
    <div className="relative shrink-0">
      <svg
        viewBox={`0 0 ${size} ${size}`}
        className={className}
        role={label ? "img" : undefined}
        aria-label={label}
        aria-hidden={label ? undefined : true}
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={track}
          strokeWidth={stroke}
        />
        {share > 0 && (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={progress}
            strokeWidth={stroke}
            strokeLinecap="butt"
            strokeDasharray={`${circumference * Math.min(1, share)} ${circumference}`}
          />
        )}
      </svg>
      {children && (
        <div className="absolute inset-0 flex flex-col items-center justify-center">{children}</div>
      )}
    </div>
  );
};

const RateRing = ({ stats }: { stats: EligibilityCheckStats }) => {
  const total = stats.total;
  const eligibleShare = percentOf(stats.eligible, total);
  const failedShare = percentOf(stats.notEligible, total);

  return (
    <div className="flex flex-col items-center gap-5 px-4 py-4 sm:flex-row sm:gap-6">
      <Ring
        size={150}
        stroke={22}
        share={eligibleShare / 100}
        track="#fb7185"
        progress="#10b981"
        className="h-[132px] w-[132px] -rotate-90"
        label={`${stats.eligible} of ${total} checks eligible`}
      >
        <span className="text-[24px] font-bold leading-none tracking-tight text-slate-900 tabular-nums">
          {stats.eligibleRate}%
        </span>
        <span className="mt-1 text-[10px] font-medium text-slate-500">Conversion Rate</span>
      </Ring>

      <div className="w-full min-w-0 flex-1">
        <ul className="space-y-2.5 text-[12px] text-slate-600">
          {[
            {
              label: "Eligible",
              value: stats.eligible,
              pct: eligibleShare,
              dot: "bg-emerald-500",
              tone: "text-emerald-600",
            },
            {
              label: "Not Eligible",
              value: stats.notEligible,
              pct: failedShare,
              dot: "bg-rose-500",
              tone: "text-rose-500",
            },
            { label: "Total Checks", value: total, pct: null, dot: "bg-slate-300", tone: "" },
          ].map((row) => (
            <li key={row.label} className="flex items-center gap-2">
              <span className={`h-2 w-2 shrink-0 rounded-full ${row.dot}`} />
              <span>
                {row.label}:{" "}
                <span className="font-semibold text-slate-800 tabular-nums">
                  {count(row.value)}
                </span>
              </span>
              {row.pct !== null && (
                <span className={`ml-auto font-semibold tabular-nums ${row.tone}`}>
                  {row.pct.toFixed(1)}%
                </span>
              )}
            </li>
          ))}
        </ul>

        <div className="mt-3 border-t border-slate-100 pt-2.5">
          <p className="text-[11px] font-semibold text-slate-700">Interactive breakdown</p>
          <div className="mt-1.5 space-y-1 text-[11.5px] text-slate-500">
            {[
              { label: "Passed", value: stats.eligible, dot: "bg-emerald-500" },
              { label: "Failed rules", value: stats.notEligible, dot: "bg-rose-500" },
            ].map((row) => (
              <p key={row.label} className="flex items-center gap-1.5">
                <span className={`h-1.5 w-1.5 rounded-full ${row.dot}`} />
                {row.label}:{" "}
                <span className="font-semibold text-slate-800 tabular-nums">
                  {count(row.value)}
                </span>
              </p>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

/**
 * Product-wise tiles — each product gets its own small ring (eligible share)
 * and a one-line eligible / rejected split. Click = filter.
 */
const ProductMix = ({
  rows,
  selected,
  onPick,
}: {
  rows: EligibilityProductRow[];
  selected: string;
  onPick: (product: string) => void;
}) => {
  if (rows.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-1.5 px-5 py-10 text-center">
        <Inbox size={20} className="text-slate-300" />
        <p className="text-sm font-semibold text-slate-600">No product activity yet</p>
        <p className="max-w-xs text-xs leading-relaxed text-slate-400">
          As soon as the first check arrives from the website, each product's eligible vs
          not-eligible split will show here.
        </p>
      </div>
    );
  }

  return (
    <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
      {rows.map((row) => {
        const rejected = Math.max(0, row.total - row.eligible);
        const active = selected === row.product;
        const share = row.total > 0 ? (row.eligible / row.total) * 100 : 0;
        const complete = share >= 100;

        return (
          <button
            key={row.product}
            type="button"
            onClick={() => onPick(active ? "all" : row.product)}
            title={`${row.label}: ${row.total} checks, ${row.eligible} eligible, ${rejected} rejected`}
            className={`flex items-center justify-between gap-2.5 rounded-lg border px-3 py-2.5 text-left transition ${
              active
                ? "border-emerald-300 bg-emerald-50/60 ring-1 ring-emerald-200"
                : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/70"
            }`}
          >
            <div className="min-w-0">
              <p className="truncate text-[11px] leading-tight font-semibold text-slate-800">
                {row.label}
              </p>
              <p className="mt-1 truncate text-[10px] text-slate-400">
                {count(row.total)} checks · {count(row.eligible)} eligible · {count(rejected)}{" "}
                rejected
              </p>
            </div>

            <Ring
              size={34}
              stroke={4}
              share={row.total > 0 ? row.eligible / row.total : 0}
              track="#fecdd3"
              progress="#10b981"
              className="h-[34px] w-[34px] -rotate-90"
            >
              <span
                className={`text-[8.5px] font-bold tabular-nums ${
                  complete ? "text-emerald-600" : "text-rose-500"
                }`}
              >
                {share.toFixed(share % 1 === 0 ? 0 : 1)}%
              </span>
            </Ring>
          </button>
        );
      })}
    </div>
  );
};

export const EligibilityInsights = ({
  stats,
  product,
  onPickProduct,
}: {
  stats: EligibilityCheckStats;
  product: string;
  onPickProduct: (product: string) => void;
}) => (
  <div className="mb-4 grid gap-3 lg:grid-cols-3">
    <Card title="Eligibility Rate" bodyClassName="flex min-h-0 flex-1 items-center">
      <RateRing stats={stats} />
    </Card>

    <Card
      className="lg:col-span-2"
      title="Product Mix Insights"
      bodyClassName="min-h-0 flex-1 p-3"
    >
      <ProductMix rows={stats.byProduct} selected={product} onPick={onPickProduct} />
    </Card>
  </div>
);
