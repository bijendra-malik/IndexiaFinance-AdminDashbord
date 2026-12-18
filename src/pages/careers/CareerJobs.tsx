import { useEffect, useState, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Briefcase,
  CheckCircle2,
  CircleSlash,
  Eye,
  GraduationCap,
  IndianRupee,
  MapPin,
  Pencil,
  Plus,
  Search,
  Trash2,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import AdminLayout from "../../components/layout/AdminLayout";
import PageHeader from "../../components/common/PageHeader";
import Pagination from "../../components/common/Pagination";
import FilterSelect from "../../components/common/FilterSelect";
import StatCard from "../../components/common/StatCard";
import ConfirmDialog from "../../components/common/ConfirmDialog";
import {
  TableCard,
  TableEmpty,
  TableError,
  TableSkeleton,
} from "../../components/common/TableShell";
import { useToast } from "../../context/ToastContext";
import { getApiErrorMessage } from "../../utils/apiError";
import {
  CAREER_JOB_STATUSES,
  EMPLOYMENT_TYPES,
  createCareerJob,
  deleteCareerJob,
  listCareerJobs,
  updateCareerJob,
  updateCareerJobStatus,
  type CareerJob,
  type CareerJobStatus,
  type CareerListResult,
} from "../../api/careers";
import { BRAND, JOB_STATUS_META } from "./careerUi";
import CareerJobFormModal, {
  type CareerJobFormValues,
} from "./components/CareerJobFormModal";
import CareerJobViewModal from "./components/CareerJobViewModal";

/*
==========================================
Careers — jobs list (/careers/jobs)

Admin yahan se job openings banata hai, edit karta hai, poori details dekhta
hai, status badalta hai (draft / published / closed / archived) aur job delete
bhi kar sakta hai. Public page par sirf published jobs dikhte hain. Applications
apna job title snapshot rakhti hain, isliye delete se wo safe rehti hain.
==========================================
*/

const PAGE_SIZE = 20;

type JobCounts = { total: number; published: number; draft: number; closed: number };

/* Stat cards — click karke status filter lagta hai. */
const STAT_CARDS: {
  status: CareerJobStatus | "all";
  countKey: keyof JobCounts;
  label: string;
  icon: LucideIcon;
  bgClass: string;
  iconClass: string;
  labelClass: string;
  subtext: string;
}[] = [
  {
    status: "all",
    countKey: "total",
    label: "Total jobs",
    icon: Briefcase,
    bgClass: "bg-sky-50",
    iconClass: "text-sky-600",
    labelClass: "text-sky-700",
    subtext: "All jobs, including archived",
  },
  {
    status: "published",
    countKey: "published",
    label: "Published",
    icon: CheckCircle2,
    bgClass: "bg-emerald-50",
    iconClass: "text-emerald-600",
    labelClass: "text-emerald-700",
    subtext: "Visible on the website",
  },
  {
    status: "draft",
    countKey: "draft",
    label: "Draft",
    icon: Pencil,
    bgClass: "bg-indigo-50",
    iconClass: "text-indigo-600",
    labelClass: "text-indigo-700",
    subtext: "Not published yet",
  },
  {
    status: "closed",
    countKey: "closed",
    label: "Closed",
    icon: CircleSlash,
    bgClass: "bg-amber-50",
    iconClass: "text-amber-600",
    labelClass: "text-amber-700",
    subtext: "No new applications",
  },
];

const CareerJobs = () => {
  const { showToast } = useToast();

  const [searchParams] = useSearchParams();
  const [status, setStatus] = useState<CareerJobStatus | "all">(() => {
    const initial = searchParams.get("status");
    return CAREER_JOB_STATUSES.find((item) => item === initial) ?? "all";
  });
  const [employmentType, setEmploymentType] = useState("all");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [reloadKey, setReloadKey] = useState(0);

  const [result, setResult] = useState<CareerListResult<CareerJob> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [counts, setCounts] = useState<JobCounts | null>(null);
  const [countsKey, setCountsKey] = useState(0);

  const [modal, setModal] = useState<{ mode: "create" | "edit"; job?: CareerJob } | null>(
    null
  );
  const [viewJob, setViewJob] = useState<CareerJob | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CareerJob | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState("");

  useEffect(() => {
    let cancelled = false;

    const request = async () => {
      try {
        const data = await listCareerJobs({
          status,
          employmentType,
          search,
          page,
          limit: PAGE_SIZE,
        });
        if (cancelled) return;
        setResult(data);
        setError("");
      } catch (loadError) {
        if (cancelled) return;
        setError(getApiErrorMessage(loadError, "Could not load jobs."));
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void request();
    return () => {
      cancelled = true;
    };
  }, [status, employmentType, search, page, reloadKey]);

  const refresh = () => {
    setLoading(true);
    setReloadKey((value) => value + 1);
    setCountsKey((value) => value + 1);
  };

  /* Stat cards ke liye har status ka total — list API limit=1 se sirf total leti hai. */
  useEffect(() => {
    let cancelled = false;

    const loadCounts = async () => {
      try {
        const [all, published, draft, closed] = await Promise.all([
          listCareerJobs({ status: "all", page: 1, limit: 1 }),
          listCareerJobs({ status: "published", page: 1, limit: 1 }),
          listCareerJobs({ status: "draft", page: 1, limit: 1 }),
          listCareerJobs({ status: "closed", page: 1, limit: 1 }),
        ]);
        if (cancelled) return;
        setCounts({
          total: all.total,
          published: published.total,
          draft: draft.total,
          closed: closed.total,
        });
      } catch {
        if (!cancelled) setCounts(null);
      }
    };

    void loadCounts();
    return () => {
      cancelled = true;
    };
  }, [countsKey]);

  const changeStatusFilter = (next: CareerJobStatus | "all") => {
    if (next === status) return;
    setLoading(true);
    setPage(1);
    setStatus(next);
  };

  const jobs = result?.items ?? [];

  const replaceJob = (updated: CareerJob) => {
    setResult((current) =>
      current
        ? {
            ...current,
            items: current.items.map((job) => (job.id === updated.id ? updated : job)),
          }
        : current
    );
  };

  const submitSearch = (event: FormEvent) => {
    event.preventDefault();
    setLoading(true);
    setPage(1);
    setSearch(searchInput.trim());
  };

  const submitJob = async (values: CareerJobFormValues) => {
    setSubmitting(true);
    try {
      if (modal?.mode === "edit" && modal.job) {
        const updated = await updateCareerJob(modal.job.id, values);
        replaceJob(updated);
        showToast("Job updated successfully", "success");
      } else {
        await createCareerJob(values);
        showToast("Job created successfully", "success");
        refresh();
      }
      setModal(null);
    } catch (saveError) {
      showToast(getApiErrorMessage(saveError, "Could not save the job."), "error");
    } finally {
      setSubmitting(false);
    }
  };

  const confirmDeleteJob = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    try {
      await deleteCareerJob(deleteTarget.id);
      setDeleteTarget(null);
      setViewJob((current) => (current?.id === deleteTarget.id ? null : current));
      showToast("Job deleted successfully", "success");
      refresh();
    } catch (deleteError) {
      showToast(getApiErrorMessage(deleteError, "Could not delete the job."), "error");
    } finally {
      setDeleting(false);
    }
  };

  const changeStatus = async (job: CareerJob, next: CareerJobStatus) => {
    if (job.status === next) return;
    setBusyId(job.id);
    try {
      const updated = await updateCareerJobStatus(job.id, next);
      replaceJob(updated);
      setCountsKey((value) => value + 1);
      showToast(`Job marked ${JOB_STATUS_META[next].label.toLowerCase()}`, "success");
    } catch (updateError) {
      showToast(getApiErrorMessage(updateError, "Could not change the job status."), "error");
    } finally {
      setBusyId("");
    }
  };

  return (
    <AdminLayout>
      <PageHeader
        icon={Briefcase}
        title="Careers — Jobs"
        subtitle="Job posts for the public careers page. Draft jobs stay hidden until you publish them."
        onRefresh={refresh}
        refreshing={loading}
        actions={
          <button
            type="button"
            onClick={() => setModal({ mode: "create" })}
            className="inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:brightness-110"
            style={{ background: BRAND }}
          >
            <Plus size={15} /> New job
          </button>
        }
      />

      <div className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {STAT_CARDS.map(({ status: cardStatus, countKey, label, icon, bgClass, iconClass, labelClass, subtext }) => (
          <StatCard
            key={cardStatus}
            label={label}
            value={counts ? counts[countKey] : "—"}
            icon={icon}
            bgClass={bgClass}
            iconClass={iconClass}
            labelClass={labelClass}
            subtext={subtext}
            active={status === cardStatus}
            onClick={() => changeStatusFilter(cardStatus)}
          />
        ))}
      </div>

      <TableCard>
        <div className="border-b border-slate-100 bg-slate-50/60 px-4 py-3.5">
          <div className="flex flex-wrap items-center gap-2">
            <FilterSelect
              label="Filter by status"
              value={status}
              onChange={(value) => changeStatusFilter(value as CareerJobStatus | "all")}
              options={[
                { value: "all", label: "All statuses" },
                ...CAREER_JOB_STATUSES.map((value) => ({
                  value,
                  label: JOB_STATUS_META[value].label,
                })),
              ]}
              compact
            />
            <FilterSelect
              label="Filter by employment type"
              value={employmentType}
              onChange={(value) => {
                setLoading(true);
                setPage(1);
                setEmploymentType(value);
              }}
              options={[
                { value: "all", label: "All types" },
                ...EMPLOYMENT_TYPES.map((value) => ({ value, label: value })),
              ]}
              compact
            />

            <form onSubmit={submitSearch} className="flex items-center gap-2 sm:ml-auto">
              <div className="relative">
                <Search
                  size={13}
                  className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-slate-400"
                />
                <input
                  value={searchInput}
                  onChange={(event) => setSearchInput(event.target.value)}
                  placeholder="Search by job title"
                  className="w-56 rounded-lg border border-slate-200 py-1.5 pr-2.5 pl-8 text-xs text-slate-800 outline-none focus:border-[rgb(6,106,156)]"
                />
              </div>
              <button
                type="submit"
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:border-[rgb(6,106,156)] hover:text-[rgb(6,106,156)]"
              >
                Search
              </button>
              {search && (
                <button
                  type="button"
                  onClick={() => {
                    setLoading(true);
                    setSearch("");
                    setSearchInput("");
                    setPage(1);
                  }}
                  className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-700"
                >
                  <X size={12} /> Clear
                </button>
              )}
            </form>
          </div>
        </div>

        {loading ? (
          <TableSkeleton rows={5} />
        ) : error ? (
          <TableError message={error} onRetry={refresh} />
        ) : jobs.length === 0 ? (
          <TableEmpty
            icon={Briefcase}
            title="No jobs yet"
            description="Create a job here. Publish it when you want it to show on the public careers page."
            action={
              <button
                type="button"
                onClick={() => setModal({ mode: "create" })}
                className="mt-1 inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold text-white transition hover:brightness-110"
                style={{ background: BRAND }}
              >
                <Plus size={15} /> New job
              </button>
            }
          />
        ) : (
          <div className="grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-3">
            {jobs.map((job) => {
              const extraRequirements = Math.max(0, job.requirements.length - 4);
              return (
              <article
                key={job.id}
                className="flex flex-col rounded-2xl border border-slate-200 bg-white p-4 transition hover:border-[rgba(6,106,156,0.4)] hover:shadow-sm"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[rgba(6,106,156,0.08)] text-[rgb(6,106,156)]"
                    aria-hidden
                  >
                    <Briefcase size={16} />
                  </span>
                  <button
                    type="button"
                    onClick={() => setModal({ mode: "edit", job })}
                    className="block max-w-full truncate text-left text-sm font-semibold text-slate-800 hover:text-[rgb(6,106,156)] hover:underline"
                  >
                    {job.title}
                  </button>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-slate-600">
                    {job.department}
                  </span>
                  <span className="inline-flex items-center gap-1 text-slate-500">
                    <MapPin size={11} /> {job.location}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-[rgba(6,106,156,0.08)] px-2 py-0.5 font-semibold text-[rgb(6,106,156)]">
                    <Briefcase size={11} /> {job.employmentType}
                  </span>
                  {job.genderPreferenceLabel && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[rgba(38,174,144,0.1)] px-2 py-0.5 font-semibold text-[rgb(24,130,108)]">
                      <Users size={11} /> {job.genderPreferenceLabel}
                    </span>
                  )}
                  {job.salaryLabel && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-700">
                      <IndianRupee size={11} /> {job.salaryLabel}
                    </span>
                  )}
                  {job.educationQualification && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-2 py-0.5 font-semibold text-sky-700">
                      <GraduationCap size={11} /> {job.educationQualification}
                    </span>
                  )}
                </div>

                <p className="mt-3 line-clamp-3 text-xs text-slate-500">{job.description}</p>

                {job.requirements.length > 0 && (
                  <ul className="mt-3 space-y-1 text-[11px] text-slate-600">
                    {job.requirements.slice(0, 4).map((item, index) => (
                      <li key={index} className="flex gap-1.5">
                        <span className="mt-1 text-[rgb(38,174,144)]">+</span>
                        <span className="line-clamp-2">{item}</span>
                      </li>
                    ))}
                    {extraRequirements > 0 && (
                      <li className="pl-4 text-slate-400">
                        +{extraRequirements} more requirement{extraRequirements === 1 ? "" : "s"}
                      </li>
                    )}
                  </ul>
                )}

                <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                  <select
                    value={job.status}
                    onChange={(event) =>
                      void changeStatus(job, event.target.value as CareerJobStatus)
                    }
                    disabled={busyId === job.id}
                    aria-label={`Status for ${job.title}`}
                    className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 outline-none disabled:opacity-60 ${JOB_STATUS_META[job.status].badge}`}
                  >
                    {CAREER_JOB_STATUSES.map((value) => (
                      <option key={value} value={value}>
                        {JOB_STATUS_META[value].label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => setViewJob(job)}
                    title="View full details"
                    className="ml-auto inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition hover:border-[rgb(6,106,156)] hover:text-[rgb(6,106,156)]"
                  >
                    <Eye size={12} /> View
                  </button>
                  <button
                    type="button"
                    onClick={() => setModal({ mode: "edit", job })}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition hover:border-[rgb(6,106,156)] hover:text-[rgb(6,106,156)]"
                  >
                    <Pencil size={12} /> Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(job)}
                    title="Delete job"
                    aria-label={`Delete ${job.title}`}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2 py-1.5 text-xs font-semibold text-rose-600 transition hover:bg-rose-50"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              </article>
              );
            })}
          </div>
        )}

        {result && !loading && !error && result.total > 0 && (
          <Pagination
            page={result.page}
            totalPages={result.totalPages}
            total={result.total}
            pageSize={result.limit}
            onPage={(next) => {
              setLoading(true);
              setPage(next);
            }}
            disabled={loading}
            itemLabel="jobs"
          />
        )}
      </TableCard>

      {modal && (
        <CareerJobFormModal
          mode={modal.mode}
          job={modal.job}
          isSubmitting={submitting}
          onClose={() => {
            if (!submitting) setModal(null);
          }}
          onSubmit={(values) => void submitJob(values)}
        />
      )}

      {viewJob && (
        <CareerJobViewModal
          job={viewJob}
          onClose={() => setViewJob(null)}
          onEdit={() => {
            const job = viewJob;
            setViewJob(null);
            setModal({ mode: "edit", job });
          }}
        />
      )}

      {deleteTarget && (
        <ConfirmDialog
          title="Delete job?"
          message={`"${deleteTarget.title}" will be permanently deleted. Existing applications stay safe with their job title. This cannot be undone.`}
          confirmLabel="Delete job"
          isSubmitting={deleting}
          onCancel={() => {
            if (!deleting) setDeleteTarget(null);
          }}
          onConfirm={() => void confirmDeleteJob()}
        />
      )}
    </AdminLayout>
  );
};

export default CareerJobs;
