import { useId, type ComponentType, type ReactNode } from "react";
import { AlertTriangle } from "lucide-react";

type IconComponent = ComponentType<{ size?: number; className?: string }>;

/**
 * Card shell used by every dashboard panel.
 *
 * Header aur body alag rehte hain: patla divider panel ko "title" aur "content"
 * me todta hai, isliye tables/lists header se chipakti nahi dikhtin. Title
 * chhota aur dark, subtitle halka — pehle dono ek hi weight par the.
 */
export const Panel = ({
  title,
  subtitle,
  action,
  children,
  className = "",
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) => (
  <section
    className={`flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm ${className}`}
  >
    <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-3.5">
      <div className="min-w-0">
        <h3 className="text-[13.5px] font-semibold leading-5 tracking-tight text-slate-900">
          {title}
        </h3>
        {subtitle && (
          <p className="mt-0.5 text-[11.5px] leading-4 text-slate-500">{subtitle}</p>
        )}
      </div>
      {action}
    </div>
    <div className="min-h-0 flex-1">{children}</div>
  </section>
);

/**
 * One of the four headline numbers.
 *
 * `progress` optional hai (0–100): number ke neeche patli patti batati hai ki
 * ye count poore total ka kitna hissa hai — isse chaar cards ek doosre se
 * compare ho jaate hain bina kisi extra chart ke. Purane callers bina iske bhi
 * chalte hain.
 */
export const KpiCard = ({
  label,
  value,
  sub,
  icon: Icon,
  color,
  tint,
  progress,
}: {
  label: string;
  value: string;
  sub?: string;
  icon: IconComponent;
  /** Icon stroke colour. */
  color: string;
  /** Icon tile background. */
  tint: string;
  /** Share of the headline total, 0–100. */
  progress?: number;
}) => (
  <div className="group relative flex flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md sm:p-5">
    {/* Halki roshni icon ke rang me — card ka pehchan bina shor ke. */}
    <span
      aria-hidden
      className="pointer-events-none absolute -right-10 -top-12 h-28 w-28 rounded-full opacity-70 blur-2xl"
      style={{ background: tint }}
    />

    <div className="relative flex items-start justify-between gap-3">
      <p className="pt-1 text-[10.5px] font-bold uppercase leading-4 tracking-[0.14em] text-slate-500">
        {label}
      </p>
      <span
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ring-1 ring-inset ring-black/[0.03] transition-transform duration-200 group-hover:scale-105"
        style={{ background: tint, color }}
      >
        <Icon size={17} />
      </span>
    </div>

    <p className="relative mt-1 text-[28px] font-bold leading-none tracking-tight tabular-nums text-slate-900 sm:text-[32px]">
      {value}
    </p>

    {sub && (
      <p className="relative mt-1.5 flex items-start gap-1.5 text-[11.5px] leading-4 text-slate-500" title={sub}>
        <span
          aria-hidden
          className="mt-[6px] h-1.5 w-1.5 shrink-0 rounded-full"
          style={{ background: color }}
        />
        <span className="line-clamp-2">{sub}</span>
      </p>
    )}

    {progress !== undefined && (
      <div className="relative mt-auto pt-3" aria-hidden>
        <div className="h-1 w-full overflow-hidden rounded-full bg-slate-100">
          <span
            className="block h-full rounded-full"
            style={{
              width: `${Math.min(100, Math.max(0, progress))}%`,
              background: color,
            }}
          />
        </div>
      </div>
    )}
  </div>
);

/**
 * Small trend line for the summary cards. Points are cumulative counts, so the
 * line only goes up — a rising line means applications came in.
 */
const Sparkline = ({ points }: { points: number[] }) => {
  // Per-instance id: a fixed id would clash if two cards show a sparkline.
  const gradientId = useId();
  const width = 74;
  const height = 30;
  const max = Math.max(...points, 1);
  const step = points.length > 1 ? width / (points.length - 1) : width;
  const coords = points.map((point, index) => ({
    x: index * step,
    y: height - 3 - (point / max) * (height - 8),
  }));
  const line = coords.map(({ x, y }) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const area = `0,${height} ${line} ${width},${height}`;
  const last = coords[coords.length - 1];

  return (
    <svg
      aria-hidden
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className="shrink-0 overflow-visible"
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#059669" stopOpacity="0.14" />
          <stop offset="100%" stopColor="#059669" stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon points={area} fill={`url(#${gradientId})`} />
      <polyline
        points={line}
        fill="none"
        stroke="#059669"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d={`M${last.x - 5} ${last.y + 3} L${last.x} ${last.y - 2.5} L${last.x - 3.5} ${last.y - 2.5}`}
        fill="none"
        stroke="#059669"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
};

/**
 * Headline summary card — matches the compact dashboard design: quiet label,
 * one big number, then a small dot-separated detail line.
 * `sparkline` and `badge` are optional, so a card stays clean without data.
 */
export const SummaryCard = ({
  label,
  value,
  sub,
  badge,
  sparkline,
}: {
  label: string;
  value: string;
  sub?: string;
  badge?: string;
  sparkline?: number[];
}) => (
  <article className="rounded-xl border border-slate-200 bg-white px-4 py-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-colors hover:border-slate-300">
    <div className="flex items-start justify-between gap-2">
      <p className="text-[13px] font-semibold leading-5 tracking-tight text-slate-800">{label}</p>
      {badge && (
        <span className="shrink-0 rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold leading-4 text-emerald-600 ring-1 ring-inset ring-emerald-100">
          {badge}
        </span>
      )}
    </div>

    <div className="mt-1.5 flex items-end justify-between gap-3">
      <p className="truncate text-[27px] font-bold leading-none tracking-tight tabular-nums text-slate-900">
        {value}
      </p>
      {sparkline && sparkline.length > 1 && <Sparkline points={sparkline} />}
    </div>

    {sub && (
      <p className="mt-2 truncate text-[11.5px] font-medium text-slate-500" title={sub}>
        {sub}
      </p>
    )}
  </article>
);

/**
 * Secondary "context" numbers — deliberately quieter than the KPI cards.
 * Cells ke beech ki hairline `gap-px` + background se aati hai, isliye 2, 3 ya
 * 5 column — kisi bhi breakpoint par sahi jagah par rehti hai.
 */
export const ContextStrip = ({
  items,
}: {
  items: { label: string; value: string; title?: string }[];
}) => (
  <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
    <div className="grid grid-cols-2 gap-px bg-slate-100 sm:grid-cols-3 lg:grid-cols-5">
      {items.map(({ label, value, title }) => (
        <div key={label} className="min-w-0 bg-white px-4 py-3 transition-colors hover:bg-slate-50/80">
          <p className="truncate text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">
            {label}
          </p>
          <p
            className="mt-1 truncate text-[15px] font-semibold tabular-nums leading-6 text-slate-900 sm:text-base"
            title={title ?? value}
          >
            {value}
          </p>
        </div>
      ))}
    </div>
  </div>
);

/** Shared centered empty state for panels and queues. */
export const EmptyState = ({
  icon,
  title,
  text,
  tone = "neutral",
  className = "px-5 py-10",
}: {
  icon: ReactNode;
  title: string;
  text?: string;
  tone?: "neutral" | "success";
  className?: string;
}) => (
  <div className={`flex flex-col items-center gap-2 text-center ${className}`}>
    <span
      className={`flex h-11 w-11 items-center justify-center rounded-full ${
        tone === "success" ? "bg-emerald-50 text-emerald-500" : "bg-slate-100 text-slate-400"
      }`}
    >
      {icon}
    </span>
    <p className="text-sm font-semibold text-slate-700">{title}</p>
    {text && <p className="max-w-sm text-xs leading-relaxed text-slate-400">{text}</p>}
  </div>
);

/**
 * Partial-failure notice. The dashboard aggregates four endpoints, so one of
 * them can fail while the rest still render — that is worth saying out loud
 * instead of silently showing zeros.
 */
export const DataWarning = ({ messages }: { messages: string[] }) =>
  messages.length === 0 ? null : (
    <div
      role="alert"
      className="mb-4 flex gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800"
    >
      <AlertTriangle size={16} className="mt-0.5 shrink-0" />
      <div className="min-w-0">
        <p className="font-semibold">Some dashboard data could not be loaded</p>
        <ul className="mt-1 list-disc space-y-0.5 pl-4">
          {messages.map((message) => (
            <li key={message}>{message}</li>
          ))}
        </ul>
      </div>
    </div>
  );
