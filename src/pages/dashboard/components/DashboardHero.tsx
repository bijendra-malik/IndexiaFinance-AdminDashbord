import { Clock, RefreshCw } from "lucide-react";
import { formatDateTime } from "../dashboardUtils";
import type { RoleTheme } from "../dashboardView";

const DashboardHero = ({
  theme,
  adminName,
  welcomeLine,
  generatedAt,
  loading,
  onRefresh,
}: {
  theme: RoleTheme;
  adminName?: string;
  welcomeLine: string;
  generatedAt?: string;
  loading: boolean;
  onRefresh: () => void;
}) => {
  const Icon = theme.icon;
  return (
    <div
      className="relative mb-5 overflow-hidden rounded-3xl px-5 py-6 text-white shadow-lg shadow-slate-900/10 ring-1 ring-inset ring-white/10 sm:px-7 sm:py-7"
      style={{ background: theme.gradient }}
    >
      <span aria-hidden="true" className="pointer-events-none absolute -right-20 -top-28 h-64 w-64 rounded-full bg-white/10 blur-2xl" />
      <span aria-hidden="true" className="pointer-events-none absolute -bottom-28 left-1/4 h-56 w-56 rounded-full bg-white/5 blur-2xl" />
      {/* Halka dot grid — gradient ko flat hone se bachata hai. */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.16]"
        style={{
          backgroundImage: "radial-gradient(circle at 1px 1px, rgba(255,255,255,0.6) 1px, transparent 0)",
          backgroundSize: "18px 18px",
        }}
      />

      <div className="relative flex flex-col gap-5 lg:flex-row lg:items-stretch lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.16em] ring-1 ring-inset ring-white/25">
              <Icon size={11} /> {theme.label}
            </span>
          </div>

          <h1 className="mt-3 text-2xl font-bold leading-tight tracking-tight sm:text-3xl">
            Welcome back, {adminName}
          </h1>
          <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-white/80">{welcomeLine}</p>

          <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px] font-medium text-white/75">
            {generatedAt && (
              <span className="inline-flex items-center gap-1">
                <Clock size={11} /> Updated {formatDateTime(generatedAt)}
              </span>
            )}
          </div>
        </div>

        <div className="flex shrink-0 flex-col items-stretch gap-2.5 lg:w-44">
          <button
            onClick={onRefresh}
            disabled={loading}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-white/15 px-3.5 py-2 text-sm font-semibold ring-1 ring-inset ring-white/30 backdrop-blur transition hover:bg-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70 disabled:opacity-60"
          >
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
            Refresh
          </button>
        </div>
      </div>
    </div>
  );
};

export default DashboardHero;
