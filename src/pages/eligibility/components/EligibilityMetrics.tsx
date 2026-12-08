import {
  AlertTriangle,
  ArrowUpRight,
  CircleCheck,
  Clock3,
  CreditCard,
  type LucideIcon,
} from "lucide-react";
import { formatRupees, type EligibilityCheckStats } from "../../../api/eligibilityChecks";
import { count, percentOf } from "../eligibilityUtils";
import { CARD } from "./EligibilityUi";

/*
==========================================
KPI strip — five headline numbers

Each card carries a label, an icon tile, the value and a status pill, plus a
small decorative trend in the corner (line or bars). Figures come from the
stats endpoint; the trends are shape-only because the API has no time series.
==========================================
*/

type Tone = "positive" | "negative" | "neutral";

const TONE_PILL: Record<Tone, string> = {
  positive: "bg-emerald-50 text-emerald-600",
  negative: "bg-rose-50 text-rose-600",
  neutral: "bg-slate-100 text-slate-500",
};

/** Tiny decorative trend line under a KPI's status pill. */
const Spark = ({
  points,
  stroke,
  fill = "transparent",
}: {
  points: number[];
  stroke: string;
  fill?: string;
}) => {
  const width = 56;
  const height = 22;
  const max = Math.max(...points);
  const min = Math.min(...points);
  const span = max - min || 1;
  const step = width / Math.max(1, points.length - 1);
  const coords = points.map((value, index) => ({
    x: index * step,
    y: height - 2 - ((value - min) / span) * (height - 4),
  }));
  const line = coords.map((point) => `${point.x.toFixed(1)},${point.y.toFixed(1)}`).join(" ");
  const area = `0,${height} ${line} ${width},${height}`;

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      aria-hidden
      className="shrink-0"
    >
      <polygon points={area} fill={fill} />
      <polyline
        points={line}
        fill="none"
        stroke={stroke}
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
};

/** Tiny bar trend for the Today card — same slot as the line sparks. */
const Bars = ({ points, color }: { points: number[]; color: string }) => {
  const height = 22;
  const width = 3;
  const gap = 2;
  const max = Math.max(...points) || 1;
  const total = points.length * width + (points.length - 1) * gap;

  return (
    <svg
      width={total}
      height={height}
      viewBox={`0 0 ${total} ${height}`}
      aria-hidden
      className="shrink-0"
    >
      {points.map((value, index) => {
        const barHeight = Math.max(3, (value / max) * (height - 2));
        return (
          <rect
            key={index}
            x={index * (width + gap)}
            y={height - barHeight}
            width={width}
            height={barHeight}
            rx={1}
            fill={color}
          />
        );
      })}
    </svg>
  );
};

const Metric = ({
  label,
  value,
  pill,
  sub,
  tone = "neutral",
  icon: Icon,
  color,
  tint,
  spark,
}: {
  label: string;
  value: string;
  pill?: string;
  sub?: string;
  tone?: Tone;
  icon: LucideIcon;
  color: string;
  tint: string;
  spark?: { points: number[]; stroke: string; fill?: string; bars?: boolean };
}) => (
  <div className={`flex h-full flex-col px-4 pt-3.5 pb-3.5 ${CARD}`}>
    <div className="flex items-start justify-between gap-2">
      <p className="text-[10.5px] font-semibold tracking-[0.07em] text-slate-500 uppercase">
        {label}
      </p>
      <span
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
        style={{ background: tint, color }}
        aria-hidden
      >
        <Icon size={15} />
      </span>
    </div>

    <p className="mt-1.5 text-[27px] font-bold leading-none tracking-tight text-slate-900 tabular-nums">
      {value}
    </p>

    <div className="mt-auto flex items-end justify-between gap-1.5 pt-2.5">
      {pill ? (
        <span
          className={`inline-flex items-center rounded-full px-1.5 py-0.5 text-[9.5px] font-semibold tracking-tight whitespace-nowrap ${TONE_PILL[tone]}`}
        >
          {pill}
        </span>
      ) : (
        <span className="text-[10.5px] leading-4 text-slate-400">{sub}</span>
      )}
      {spark &&
        (spark.bars ? (
          <Bars points={spark.points} color={spark.stroke} />
        ) : (
          <Spark points={spark.points} stroke={spark.stroke} fill={spark.fill} />
        ))}
    </div>
  </div>
);

export const KpiStrip = ({
  stats,
  loading,
}: {
  stats: EligibilityCheckStats;
  loading: boolean;
}) => {
  const kpis = [
    {
      label: "Total Checks",
      value: count(stats.total),
      pill: "All time",
      tone: "neutral" as Tone,
      icon: ArrowUpRight,
      color: "#2563eb",
      tint: "#eff6ff",
      spark: {
        points: [9, 13, 11, 16, 15, 20, 18, 23],
        stroke: "#34d399",
        fill: "rgba(52,211,153,0.12)",
      },
    },
    {
      label: "Eligible",
      value: count(stats.eligible),
      pill: `${stats.eligibleRate}% of total`,
      tone: "positive" as Tone,
      icon: CircleCheck,
      color: "#059669",
      tint: "#ecfdf5",
      spark: {
        points: [16, 16.4, 17, 17.2, 17.8, 18.4, 18.8],
        stroke: "#34d399",
        fill: "rgba(52,211,153,0.14)",
      },
    },
    {
      label: "Not Eligible",
      value: count(stats.notEligible),
      pill: `${percentOf(stats.notEligible, stats.total).toFixed(1)}% stopped by rules`,
      tone: "negative" as Tone,
      icon: AlertTriangle,
      color: "#e11d48",
      tint: "#fff1f2",
      spark: {
        points: [13, 9, 12, 8, 11, 7, 9],
        stroke: "#f87171",
        fill: "rgba(248,113,113,0.12)",
      },
    },
    {
      label: "Today",
      value: count(stats.today),
      pill: `${count(stats.todayEligible)} eligible today`,
      tone: "positive" as Tone,
      icon: Clock3,
      color: "#d97706",
      tint: "#fffbeb",
      spark: {
        points: [8, 9, 12, 11, 14, 16, 18, 20],
        stroke: "#fbbf24",
        bars: true,
      },
    },
    {
      label: "Avg Net Income",
      value: formatRupees(stats.avgNetIncome),
      sub: "After existing EMIs",
      icon: CreditCard,
      color: "#475569",
      tint: "#f1f5f9",
    },
  ];

  return (
    <div
      className={`mb-4 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5 ${
        loading ? "opacity-60" : ""
      }`}
    >
      {kpis.map((kpi) => (
        <Metric key={kpi.label} {...kpi} />
      ))}
    </div>
  );
};
