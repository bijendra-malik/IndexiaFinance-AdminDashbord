import type { ComponentType, ReactNode } from "react";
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
    className={`flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04),0_12px_28px_-24px_rgba(15,23,42,0.35)] ${className}`}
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
  <div className="group relative flex flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition duration-200 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-[0_10px_30px_-20px_rgba(15,23,42,0.4)] sm:p-5">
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
      <div
        className="relative mt-auto pt-3"
        role="img"
        aria-label={`${Math.round(progress)}% of all applications`}
      >
        <div className="h-1 w-full overflow-hidden rounded-full bg-slate-100">
          <span
            className="block h-full rounded-full transition-[width] duration-500"
            style={{
              width: `${Math.min(100, Math.max(0, progress))}%`,
              background: `linear-gradient(90deg, ${color}, ${color}b3)`,
            }}
          />
        </div>
      </div>
    )}
  </div>
);

/**
 * Secondary "context" numbers — deliberately quieter than the KPI cards.
 * Ek hi card ke andar cells, beech me hairlines: tiles ke grid se zyada
 * "ek line ka summary" jaisa lagta hai.
 */
export const ContextStrip = ({
  items,
}: {
  items: { label: string; value: string; title?: string }[];
}) => (
  <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5">
      {items.map(({ label, value, title }, index) => (
        <div
          key={label}
          className="min-w-0 px-4 py-3 transition-colors hover:bg-slate-50/80"
          style={{
            borderTop: index >= 2 ? "1px solid rgba(226,232,240,0.9)" : undefined,
            boxShadow:
              index % 2 === 1 || (index === 2 && items.length === 5)
                ? "inset 1px 0 0 rgba(226,232,240,0.9)"
                : undefined,
          }}
        >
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
