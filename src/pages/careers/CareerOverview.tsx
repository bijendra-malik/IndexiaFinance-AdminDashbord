import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, FileText, RefreshCw } from "lucide-react";
import AdminLayout from "../../components/layout/AdminLayout";
import {
  APPLICATION_STATUSES,
  getCareerApplicationsSummary,
  listCareerApplications,
  listCareerJobs,
  type CareerApplication,
  type CareerApplicationStatus,
  type CareerJobApplicationCount,
} from "../../api/careers";
import { getApiErrorMessage } from "../../utils/apiError";
import { APPLICATION_STATUS_META, dateTime } from "./careerUi";
import { Panel, SummaryCard } from "../dashboard/components/DashboardCards";

/*
Careers overview page (/careers) — jobs aur applications ka summary.
Sidebar me Careers par click karne se ye page khulta hai. Sirf un admins ko
dikhta hai jinke paas careers.manage hai (ya super admin).
*/

interface CareerCounts {
  jobsPublished: number;
  jobsDraft: number;
  applicationsTotal: number;
  applicationsNew: number;
  byStatus: Record<CareerApplicationStatus, number>;
  byJob: CareerJobApplicationCount[];
}

const formatCount = (value: number) => value.toLocaleString("en-IN");

const STATUS_ACCENT: Record<CareerApplicationStatus, string> = {
  new: "bg-sky-500",
  reviewing: "bg-indigo-500",
  shortlisted: "bg-violet-500",
  interview: "bg-amber-500",
  rejected: "bg-rose-500",
  hired: "bg-emerald-500",
};

const CareerOverview = () => {
  const [counts, setCounts] = useState<CareerCounts | null>(null);
  const [recent, setRecent] = useState<CareerApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        const [published, draft, applications, summary] = await Promise.all([
          listCareerJobs({ status: "published", limit: 1 }),
          listCareerJobs({ status: "draft", limit: 1 }),
          listCareerApplications({ limit: 5, order: "desc" }),
          getCareerApplicationsSummary(),
        ]);
        if (cancelled) return;
        setCounts({
          jobsPublished: published.total,
          jobsDraft: draft.total,
          applicationsTotal: summary.total,
          applicationsNew: summary.byStatus.new,
          byStatus: summary.byStatus,
          byJob: summary.byJob,
        });
        setRecent(applications.items);
        setError("");
      } catch (loadError) {
        if (cancelled) return;
        setError(getApiErrorMessage(loadError, "Could not load careers overview."));
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [reloadToken]);

  const refresh = () => {
    setLoading(true);
    setError("");
    setReloadToken((token) => token + 1);
  };

  const maxJobCount = Math.max(1, ...(counts?.byJob.map((item) => item.count) ?? [0]));

  return (
    <AdminLayout>
      <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-800">Careers overview</h1>
          <p className="text-sm text-slate-500">Job posts and candidate applications at a glance.</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={refresh}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50 disabled:opacity-60"
          >
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
            Refresh
          </button>
          <Link
            to="/careers/jobs"
            className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[rgb(6,106,156)] px-3 py-2 text-sm font-semibold text-white transition hover:opacity-90"
          >
            Manage careers <ArrowRight size={14} />
          </Link>
        </div>
      </div>

      {error && !counts ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          <span>{error}</span>
          <button
            type="button"
            onClick={refresh}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-amber-800 transition hover:bg-amber-100 disabled:opacity-60"
          >
            <RefreshCw size={12} className={loading ? "animate-spin" : ""} />
            Retry
          </button>
        </div>
      ) : loading && !counts ? (
        <>
          <div className="mb-3 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className="h-24 animate-pulse rounded-xl bg-slate-100" />
            ))}
          </div>
          <div className="mb-4 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-slate-200 bg-slate-100 sm:grid-cols-3 xl:grid-cols-6">
            {Array.from({ length: 6 }).map((_, index) => (
              <div key={index} className="h-11 animate-pulse bg-white" />
            ))}
          </div>
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="h-12 animate-pulse border-b border-slate-100 bg-slate-50" />
            <div className="space-y-3 p-5">
              {Array.from({ length: 5 }).map((_, index) => (
                <div key={index} className="h-8 animate-pulse rounded-lg bg-slate-100" />
              ))}
            </div>
          </div>
        </>
      ) : counts ? (
        <>
          {error ? (
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
              <span>{error}</span>
              <button
                type="button"
                onClick={refresh}
                disabled={loading}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-amber-800 transition hover:bg-amber-100 disabled:opacity-60"
              >
                <RefreshCw size={12} className={loading ? "animate-spin" : ""} />
                Retry
              </button>
            </div>
          ) : null}

          <div className="mb-3 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Link
              to="/careers/jobs?status=published"
              aria-label="View published jobs"
              className="block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500/50 focus-visible:ring-offset-2"
            >
              <SummaryCard
                label="Published jobs"
                value={formatCount(counts.jobsPublished)}
                sub="Visible on the public careers page"
              />
            </Link>
            <Link
              to="/careers/jobs?status=draft"
              aria-label="View draft jobs"
              className="block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500/50 focus-visible:ring-offset-2"
            >
              <SummaryCard
                label="Draft jobs"
                value={formatCount(counts.jobsDraft)}
                sub="Not published yet"
              />
            </Link>
            <SummaryCard
              label="Total applications"
              value={formatCount(counts.applicationsTotal)}
              sub="All candidates so far"
            />
            <Link
              to="/careers/applications?status=new"
              aria-label="View new applications"
              className="block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500/50 focus-visible:ring-offset-2"
            >
              <SummaryCard
                label="New applications"
                value={formatCount(counts.applicationsNew)}
                sub="Waiting for review"
                badge={counts.applicationsNew > 0 ? "Needs review" : undefined}
              />
            </Link>
          </div>

          <div className="mb-4 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
            <div className="grid grid-cols-2 gap-px bg-slate-100 sm:grid-cols-3 xl:grid-cols-6">
              {APPLICATION_STATUSES.map((status) => {
                const meta = APPLICATION_STATUS_META[status];
                return (
                  <Link
                    key={status}
                    to={`/careers/applications?status=${status}`}
                    className="group flex min-w-0 items-center justify-between gap-2 bg-white px-4 py-3 transition-colors hover:bg-slate-50"
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <span
                        aria-hidden
                        className={`h-2 w-2 shrink-0 rounded-full ${STATUS_ACCENT[status]}`}
                      />
                      <span className="truncate text-[12px] font-semibold text-slate-600 group-hover:text-slate-900">
                        {meta.label}
                      </span>
                    </span>
                    <span className="text-[17px] font-bold leading-none tabular-nums text-slate-900">
                      {formatCount(counts.byStatus[status])}
                    </span>
                  </Link>
                );
              })}
            </div>
          </div>

          <div className="mb-4 grid grid-cols-1 gap-4 xl:grid-cols-5">
            <div className="xl:col-span-2">
              <Panel
                title="Applications by role"
                subtitle="Top roles by number of applications"
              >
                {counts.byJob.length === 0 ? (
                  <p className="px-5 py-8 text-center text-sm text-slate-400">
                    No applications yet.
                  </p>
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {counts.byJob.map((item) => (
                      <li key={`${item.jobId}:${item.title}`}>
                        <Link
                          to={`/careers/applications?jobId=${encodeURIComponent(item.jobId)}`}
                          className="group block px-5 py-3 transition-colors hover:bg-slate-50"
                        >
                          <div className="mb-1.5 flex items-center justify-between gap-3">
                            <span className="truncate text-sm font-semibold text-slate-700 group-hover:text-slate-900">
                              {item.title}
                            </span>
                            <span className="shrink-0 text-sm font-bold tabular-nums text-slate-900">
                              {formatCount(item.count)}
                            </span>
                          </div>
                          <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
                            <div
                              className="h-full rounded-full bg-[rgb(6,106,156)]"
                              style={{ width: `${Math.round((item.count / maxJobCount) * 100)}%` }}
                            />
                          </div>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </Panel>
            </div>

            <div className="xl:col-span-3">
              <Panel
                title="Recent applications"
                subtitle="Latest candidates from the public careers page"
                action={
                  <Link
                    to="/careers/applications"
                    className="shrink-0 text-xs font-semibold text-sky-700 hover:underline"
                  >
                    View all
                  </Link>
                }
              >
                {recent.length === 0 ? (
                  <p className="px-5 py-8 text-center text-sm text-slate-400">
                    No applications yet.
                  </p>
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {recent.map((application) => {
                      const meta = APPLICATION_STATUS_META[application.status];
                      return (
                        <li key={application.id}>
                          <Link
                            to={`/careers/applications?open=${encodeURIComponent(application.id)}`}
                            className="flex items-center gap-3 px-5 py-2.5 text-sm transition-colors hover:bg-slate-50"
                          >
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[rgba(6,106,156,0.08)] text-[rgb(6,106,156)]">
                              <FileText size={14} />
                            </span>
                            <div className="min-w-0 flex-1">
                              <p className="truncate font-semibold text-slate-800">
                                {application.fullName || "Unnamed candidate"}
                              </p>
                              <p className="truncate text-[11px] text-slate-400">
                                {application.jobTitleSnapshot} · {dateTime(application.createdAt)}
                              </p>
                            </div>
                            <span
                              className={`inline-flex shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ${meta.badge}`}
                            >
                              {meta.label}
                            </span>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </Panel>
            </div>
          </div>
        </>
      ) : null}
    </AdminLayout>
  );
};

export default CareerOverview;
