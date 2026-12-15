import { useEffect, useState, type FormEvent } from "react";
import { Briefcase, Pencil, Plus, Search, X } from "lucide-react";
import AdminLayout from "../../components/layout/AdminLayout";
import PageHeader from "../../components/common/PageHeader";
import Pagination from "../../components/common/Pagination";
import FilterSelect from "../../components/common/FilterSelect";
import {
  TableCard,
  TableEmpty,
  TableError,
  TableSkeleton,
  Th,
} from "../../components/common/TableShell";
import { useToast } from "../../context/ToastContext";
import { getApiErrorMessage } from "../../utils/apiError";
import {
  CAREER_JOB_STATUSES,
  EMPLOYMENT_TYPES,
  createCareerJob,
  listCareerJobs,
  updateCareerJob,
  updateCareerJobStatus,
  type CareerJob,
  type CareerJobStatus,
  type CareerListResult,
} from "../../api/careers";
import { BRAND, JOB_STATUS_META, dateOnly } from "./careerUi";
import CareerJobFormModal, {
  type CareerJobFormValues,
} from "./components/CareerJobFormModal";

/*
==========================================
Careers — jobs list (/careers/jobs)

Admin yahan se job openings banata hai, edit karta hai aur status badalta hai
(draft / published / closed / archived). Public page par sirf published jobs
dikhte hain. Jobs delete nahi hote — archive karne par list se hat jaate hain.
==========================================
*/

const PAGE_SIZE = 20;

const CareerJobs = () => {
  const { showToast } = useToast();

  const [status, setStatus] = useState<CareerJobStatus | "all">("all");
  const [employmentType, setEmploymentType] = useState("all");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [reloadKey, setReloadKey] = useState(0);

  const [result, setResult] = useState<CareerListResult<CareerJob> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [modal, setModal] = useState<{ mode: "create" | "edit"; job?: CareerJob } | null>(
    null
  );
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

  const changeStatus = async (job: CareerJob, next: CareerJobStatus) => {
    if (job.status === next) return;
    setBusyId(job.id);
    try {
      const updated = await updateCareerJobStatus(job.id, next);
      replaceJob(updated);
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
        subtitle="Job openings for the public careers page. Draft jobs stay hidden until you publish them."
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

      <TableCard>
        <div className="border-b border-slate-100 bg-slate-50/60 px-4 py-3.5">
          <div className="flex flex-wrap items-center gap-2">
            <FilterSelect
              label="Filter by status"
              value={status}
              onChange={(value) => {
                setLoading(true);
                setPage(1);
                setStatus(value as CareerJobStatus | "all");
              }}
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
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/60">
                  <Th>Job</Th>
                  <Th>Department / Location</Th>
                  <Th>Type</Th>
                  <Th>Openings</Th>
                  <Th>Deadline</Th>
                  <Th>Status</Th>
                  <Th right>Actions</Th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {jobs.map((job) => (
                  <tr key={job.id} className="align-top transition hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => setModal({ mode: "edit", job })}
                        className="block max-w-[16rem] truncate text-left font-semibold text-slate-800 hover:text-[rgb(6,106,156)] hover:underline"
                      >
                        {job.title}
                      </button>
                      <span className="block truncate text-[11px] text-slate-400">
                        /{job.slug}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      <span className="block">{job.department}</span>
                      <span className="block text-[11px] text-slate-400">{job.location}</span>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-slate-600">
                      {job.employmentType}
                    </td>
                    <td className="px-4 py-3 tabular-nums text-slate-600">{job.openings}</td>
                    <td className="px-4 py-3 whitespace-nowrap text-slate-600">
                      {dateOnly(job.applicationDeadline)}
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={job.status}
                        onChange={(event) =>
                          void changeStatus(job, event.target.value as CareerJobStatus)
                        }
                        disabled={busyId === job.id}
                        aria-label={`Status for ${job.title}`}
                        className={`rounded-full px-2 py-1 text-[11px] font-semibold ring-1 outline-none disabled:opacity-60 ${JOB_STATUS_META[job.status].badge}`}
                      >
                        {CAREER_JOB_STATUSES.map((value) => (
                          <option key={value} value={value}>
                            {JOB_STATUS_META[value].label}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => setModal({ mode: "edit", job })}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-600 transition hover:border-[rgb(6,106,156)] hover:text-[rgb(6,106,156)]"
                      >
                        <Pencil size={12} /> Edit
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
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
    </AdminLayout>
  );
};

export default CareerJobs;
