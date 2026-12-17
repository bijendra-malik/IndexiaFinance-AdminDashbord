import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, FileText } from "lucide-react";
import {
  listCareerApplications,
  listCareerJobs,
  type CareerApplication,
} from "../../api/careers";
import { getApiErrorMessage } from "../../utils/apiError";
import { APPLICATION_STATUS_META, dateTime } from "../careers/careerUi";
import { Panel, SummaryCard } from "./components/DashboardCards";

/*
==========================================
Dashboard — Careers overview card

Sirf un admins ko dikhta hai jinke paas careers.manage hai (ya super admin).
Jobs aur applications ke counts alag-alag careers endpoints se aate hain
(limit: 1, sirf pagination.total ke liye). Data fail ho to baaki dashboard
par koi asar nahi padta.
==========================================
*/

interface CareerCounts {
  jobsPublished: number;
  jobsDraft: number;
  applicationsTotal: number;
  applicationsNew: number;
}

const formatCount = (value: number) => value.toLocaleString("en-IN");

const CareersOverview = () => {
  const [counts, setCounts] = useState<CareerCounts | null>(null);
  const [recent, setRecent] = useState<CareerApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        const [published, draft, applications, fresh] = await Promise.all([
          listCareerJobs({ status: "published", limit: 1 }),
          listCareerJobs({ status: "draft", limit: 1 }),
          listCareerApplications({ limit: 3, order: "desc" }),
          listCareerApplications({ status: "new", limit: 1 }),
        ]);
        if (cancelled) return;
        setCounts({
          jobsPublished: published.total,
          jobsDraft: draft.total,
          applicationsTotal: applications.total,
          applicationsNew: fresh.total,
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
  }, []);

  return (
    <section className="mb-5">
      <div className="mb-3 flex items-end justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-800">Careers overview</h2>
          <p className="text-sm text-slate-500">Job posts and candidate applications at a glance.</p>
        </div>
        <Link
          to="/careers/jobs"
          className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-sky-700 hover:underline"
        >
          Manage careers <ArrowRight size={14} />
        </Link>
      </div>

      {error ? (
        <p className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          {error}
        </p>
      ) : loading ? (
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="h-24 animate-pulse rounded-xl bg-slate-100" />
          ))}
        </div>
      ) : counts ? (
        <>
          <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <SummaryCard
              label="Published jobs"
              value={formatCount(counts.jobsPublished)}
              sub="Visible on the public careers page"
            />
            <SummaryCard
              label="Draft jobs"
              value={formatCount(counts.jobsDraft)}
              sub="Not published yet"
            />
            <SummaryCard
              label="Total applications"
              value={formatCount(counts.applicationsTotal)}
              sub="All candidates so far"
            />
            <SummaryCard
              label="New applications"
              value={formatCount(counts.applicationsNew)}
              sub="Waiting for review"
            />
          </div>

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
                    <li
                      key={application.id}
                      className="flex items-center gap-3 px-5 py-2.5 text-sm"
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
                    </li>
                  );
                })}
              </ul>
            )}
          </Panel>
        </>
      ) : null}
    </section>
  );
};

export default CareersOverview;
