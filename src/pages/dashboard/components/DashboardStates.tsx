import { AlertTriangle, FileText, RefreshCw } from "lucide-react";

export const DashboardErrorState = ({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) => (
  <div className="flex flex-col items-center gap-3 rounded-2xl border border-slate-200 bg-white px-6 py-16 text-center">
    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-red-50">
      <AlertTriangle size={22} className="text-red-400" />
    </div>
    <p className="text-sm font-medium text-red-600">{message}</p>
    <button
      onClick={onRetry}
      className="flex items-center gap-1.5 rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium transition hover:bg-slate-50"
    >
      <RefreshCw size={14} /> Retry
    </button>
  </div>
);

export const DashboardLoadingState = () => (
  <div className="space-y-4">
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      {Array.from({ length: 4 }).map((_, index) => (
        <div key={index} className="h-28 animate-pulse rounded-2xl bg-slate-100" />
      ))}
    </div>
    <div className="h-24 animate-pulse rounded-2xl bg-slate-100" />
    <div className="grid gap-4 xl:grid-cols-5">
      <div className="h-80 animate-pulse rounded-2xl bg-slate-100 xl:col-span-3" />
      <div className="h-80 animate-pulse rounded-2xl bg-slate-100 xl:col-span-2" />
    </div>
    <div className="h-72 animate-pulse rounded-2xl bg-slate-100" />
  </div>
);

export const DashboardNoProductsState = () => (
  <div className="rounded-2xl border border-slate-200 bg-white px-6 py-14 text-center">
    <span className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400">
      <FileText size={22} />
    </span>
    <p className="text-sm font-semibold text-slate-800">No loan products assigned</p>
    <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-slate-500">
      The super admin has not assigned any loan product to you, so franchise customer
      applications cannot load. Refresh the dashboard after you get access.
    </p>
  </div>
);

export const DashboardAccessBlocked = ({ backendMode }: { backendMode?: string }) => (
  <div className="rounded-2xl border border-amber-200 bg-amber-50/70 px-6 py-14 text-center">
    <span className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-amber-100 text-amber-600">
      <AlertTriangle size={22} />
    </span>
    <p className="text-sm font-semibold text-amber-900">
      You do not have access to this overview
    </p>
    <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-amber-700">
      The dashboard response is a{" "}
      <span className="font-semibold">
        {backendMode === "franchises"
          ? "franchises"
          : backendMode === "customers"
            ? "customers"
            : "accounts"}
      </span>{" "}
      overview, which is not included in your module access. Ask the super admin for
      this access, then refresh the dashboard.
    </p>
  </div>
);
