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

/** 87.5 → "87.5%", 100 → "100%" — one format for every figure on this card. */
const pctLabel = (value: number) => `${Math.round(value * 10) / 10}%`;

/** One ring segment — a full track when no dash is given, else an arc. */
const Arc = ({
  center,
  radius,
  stroke,
  color,
  dash,
  offset = 0,
}: {
  center: number;
  radius: number;
  stroke: number;
  color: string;
  dash?: string;
  offset?: number;
}) => (
  <circle
    cx={center}
    cy={center}
    r={radius}
    fill="none"
    stroke={color}
    strokeWidth={stroke}
    strokeLinecap="butt"
    strokeDasharray={dash}
    strokeDashoffset={offset}
  />
);

/**
 * Two-segment ring: failed part first (from 12 o'clock), then the eligible
 * part. `gap` is the white space between them, in degrees — 0 for the small
 * product rings, 2.5 for the donut.
 */
const Ring = ({
  size,
  stroke,
  share,
  track,
  progress,
  className,
  label,
  gap = 0,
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
  gap?: number;
  children?: ReactNode;
}) => {
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;

  const eligibleDeg = Math.min(1, Math.max(0, share)) * 360;
  const failedDeg = 360 - eligibleDeg;
  /* Keep the failed slice visible: a gap never eats more than half of it. */
  const space = Math.min(gap, failedDeg / 4);

  /* SVG wants user units; the helpers take degrees. */
  const dash = (degrees: number) => `${(degrees * circumference) / 360} ${circumference}`;
  const offset = (degrees: number) => -(degrees * circumference) / 360;

  const segment = (color: string, from: number, degrees: number) =>
    degrees > 0 ? (
      <Arc
        center={size / 2}
        radius={radius}
        stroke={stroke}
        color={color}
        dash={dash(degrees)}
        offset={offset(from)}
      />
    ) : null;

  return (
    <div className="relative shrink-0">
      <svg
        viewBox={`0 0 ${size} ${size}`}
        className={className}
        role={label ? "img" : undefined}
        aria-label={label}
        aria-hidden={label ? undefined : true}
      >
        {segment(track, space, failedDeg - space * 2)}
        {segment(progress, failedDeg + space, eligibleDeg - space * 2)}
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
        track="#fb7185" /* failed slice */
        progress="#10b981"
        gap={2.5}
        className="h-[132px] w-[132px] -rotate-90"
        label={`${stats.eligible} of ${total} checks eligible`}
      >
        <span className="text-[24px] font-bold leading-none tracking-tight text-slate-900 tabular-nums">
          {pctLabel(eligibleShare)}
        </span>
        <span className="mt-1 text-[10px] font-medium text-slate-500">Conversion Rate</span>
      </Ring>

      <div className="w-full min-w-0 flex-1">
        <ul className="space-y-2.5 text-[12px] text-slate-600">
          <li className="flex items-center gap-2">
            <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-500" />
            <span>
              Eligible:{" "}
              <span className="font-semibold text-slate-800 tabular-nums">
                {count(stats.eligible)}
              </span>
            </span>
            <span className="ml-auto font-semibold text-emerald-600 tabular-nums">
              {pctLabel(eligibleShare)}
            </span>
          </li>
          <li className="flex items-center gap-2">
            <span className="h-2 w-2 shrink-0 rounded-full bg-rose-500" />
            <span>
              Not Eligible:{" "}
              <span className="font-semibold text-slate-800 tabular-nums">
                {count(stats.notEligible)}
              </span>
            </span>
            <span className="ml-auto font-semibold text-rose-500 tabular-nums">
              {pctLabel(failedShare)}
            </span>
          </li>
          <li className="flex items-center gap-2">
            <span className="h-2 w-2 shrink-0 rounded-full bg-slate-300" />
            <span>Total Checks:</span>
            <span className="ml-auto font-semibold text-slate-800 tabular-nums">
              {count(total)}
            </span>
          </li>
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
        const rejected = row.total - row.eligible;
        const active = selected === row.product;
        const share = row.total > 0 ? (row.eligible / row.total) * 100 : 0;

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
              share={share / 100}
              track="#fb7185" /* rejected part */
              progress="#10b981"
              className="h-[34px] w-[34px] -rotate-90"
            >
              <span
                className={`text-[8.5px] font-bold tabular-nums ${
                  share >= 100 ? "text-emerald-600" : "text-rose-500"
                }`}
              >
                {pctLabel(share)}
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
