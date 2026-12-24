import { useEffect, useRef, useState, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { Briefcase, Download, FileText, Inbox, Mail, MapPin, Phone, Search, Trash2, X } from "lucide-react";
import AdminLayout from "../../components/layout/AdminLayout";
import PageHeader from "../../components/common/PageHeader";
import Pagination from "../../components/common/Pagination";
import FilterSelect from "../../components/common/FilterSelect";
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
  APPLICATION_GENDERS,
  APPLICATION_STATUSES,
  APPLICATION_TRANSITIONS,
  addCareerApplicationNote,
  deleteCareerApplication,
  downloadCareerResume,
  getCareerApplication,
  listCareerApplications,
  listCareerJobs,
  updateCareerApplicationStatus,
  type CareerApplication,
  type CareerApplicationDetail,
  type CareerApplicationStatus,
  type CareerJob,
  type CareerListResult,
  type CareerResume,
} from "../../api/careers";
import {
  APPLICATION_STATUS_META,
  BRAND,
  JOB_STATUS_META,
  dateOnly,
  dateTime,
  fileSize,
} from "./careerUi";
import { initialsOf } from "../../utils/auditFormat";

/*
==========================================
Careers — applications list (/careers/applications)

Website se aayi candidate applications. Card khulne par center popup me poori
detail aati hai: contact info, resume download (authorized), status change
(sirf allowed next statuses), status history aur internal notes.
==========================================
*/

const PAGE_SIZE = 20;

const EMAIL_STATUS_META: Record<
  "sending" | "sent" | "failed",
  { label: string; badge: string }
> = {
  sending: { label: "Sending…", badge: "bg-amber-50 text-amber-800 ring-amber-200" },
  sent: { label: "Sent", badge: "bg-emerald-50 text-emerald-700 ring-emerald-200" },
  failed: { label: "Failed", badge: "bg-rose-50 text-rose-700 ring-rose-200" },
};

const CareerApplications = () => {
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [status, setStatus] = useState<CareerApplicationStatus | "all">(() => {
    const initial = searchParams.get("status");
    return APPLICATION_STATUSES.find((item) => item === initial) ?? "all";
  });
  const [jobFilter, setJobFilter] = useState(() => searchParams.get("jobId") || "all");
  const [genderFilter, setGenderFilter] = useState("all");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [order, setOrder] = useState<"desc" | "asc">("desc");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [reloadKey, setReloadKey] = useState(0);

  const [result, setResult] = useState<CareerListResult<CareerApplication> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [jobs, setJobs] = useState<CareerJob[]>([]);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<CareerApplicationDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");
  const [nextStatus, setNextStatus] = useState<CareerApplicationStatus | "">("");
  /* Reject / Hired se pehle confirm popup ke liye. */
  const [confirmStatus, setConfirmStatus] = useState<CareerApplicationStatus | null>(null);
  const [statusBusy, setStatusBusy] = useState(false);
  const [interviewDate, setInterviewDate] = useState("");
  const [interviewTime, setInterviewTime] = useState("");
  const [noteText, setNoteText] = useState("");
  const [noteBusy, setNoteBusy] = useState(false);
  const [downloadingId, setDownloadingId] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<CareerApplication | null>(null);
  const [deleting, setDeleting] = useState(false);
  /* Fast open/close me purane request ka response naye detail par na likhe. */
  const detailRequestRef = useRef(0);
  /* StrictMode me same deep-link ka double fetch rokne ke liye. */
  const lastOpenIdRef = useRef("");

  /* Jobs dropdown ke liye — Open Application filter ke saath. */
  useEffect(() => {
    let cancelled = false;
    listCareerJobs({ limit: 100, sortBy: "createdAt", order: "desc" })
      .then((data) => {
        if (!cancelled) setJobs(data.items);
      })
      .catch(() => {
        if (!cancelled) setJobs([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    const request = async () => {
      if (fromDate && toDate && fromDate > toDate) {
        setError("From date cannot be after To date.");
        setLoading(false);
        return;
      }
      try {
        const data = await listCareerApplications({
          status,
          jobId: jobFilter,
          gender: genderFilter,
          fromDate,
          toDate,
          search,
          order,
          page,
          limit: PAGE_SIZE,
        });
        if (cancelled) return;
        setResult(data);
        setError("");
      } catch (loadError) {
        if (cancelled) return;
        setError(getApiErrorMessage(loadError, "Could not load applications."));
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void request();
    return () => {
      cancelled = true;
    };
  }, [status, jobFilter, genderFilter, fromDate, toDate, search, order, page, reloadKey]);

  const refresh = () => {
    setLoading(true);
    setReloadKey((value) => value + 1);
  };

  const applications = result?.items ?? [];

  const submitSearch = (event: FormEvent) => {
    event.preventDefault();
    setLoading(true);
    setPage(1);
    setSearch(searchInput.trim());
  };

  const resetDetail = () => {
    setDetail(null);
    setDetailError("");
    setNextStatus("");
    setInterviewDate("");
    setInterviewTime("");
    setConfirmStatus(null);
    setNoteText("");
  };

  /* Direct id se popup kholo — list page/filter par depend nahi karta. */
  const openApplicationById = async (applicationId: string) => {
    const requestId = ++detailRequestRef.current;
    setSelectedId(applicationId);
    resetDetail();
    setDetailLoading(true);
    try {
      const data = await getCareerApplication(applicationId);
      if (requestId !== detailRequestRef.current) return;
      setDetail(data);
    } catch (loadError) {
      if (requestId !== detailRequestRef.current) return;
      setDetailError(getApiErrorMessage(loadError, "Could not load this application."));
    } finally {
      if (requestId === detailRequestRef.current) setDetailLoading(false);
    }
  };

  const openApplication = (application: CareerApplication) => {
    void openApplicationById(application.id);
  };

  const closeModal = () => {
    detailRequestRef.current += 1;
    setSelectedId(null);
    setDetailLoading(false);
    resetDetail();
  };

  /* Status/note responses skip the job lookup, so keep the shown job info. */
  const mergeJobInfo = (updated: CareerApplicationDetail, previous: CareerApplicationDetail) => ({
    ...updated,
    jobType: updated.jobType || previous.jobType,
    jobDepartment: updated.jobDepartment || previous.jobDepartment,
    jobLocation: updated.jobLocation || previous.jobLocation,
  });

  /* Mail background me jati hai — 4s baad list/detail refresh se sent/failed dikh jata hai. */
  const scheduleEmailRefresh = (applicationId: string) => {
    window.setTimeout(() => {
      setReloadKey((value) => value + 1);
      getCareerApplication(applicationId)
        .then((fresh) => {
          setDetail((current) =>
            current && current.id === fresh.id ? mergeJobInfo(fresh, current) : current
          );
        })
        .catch(() => {
          /* detail refresh failure is harmless */
        });
    }, 4000);
  };

  const changeApplicationStatus = async (statusToSet: CareerApplicationStatus) => {
    if (!detail) return;
    setStatusBusy(true);
    try {
      const updated = await updateCareerApplicationStatus(
        detail.id,
        statusToSet,
        statusToSet === "interview"
          ? { interviewDate: interviewDate || undefined, interviewTime: interviewTime || undefined }
          : undefined
      );
      setDetail(mergeJobInfo(updated, detail));
      setNextStatus("");
      setInterviewDate("");
      setInterviewTime("");
      showToast(
        updated.email
          ? `Status updated. Email is being sent to ${updated.email}.`
          : "Status updated.",
        "success"
      );
      setReloadKey((value) => value + 1);
      scheduleEmailRefresh(detail.id);
    } catch (updateError) {
      showToast(
        getApiErrorMessage(updateError, "Could not change the application status."),
        "error"
      );
    } finally {
      setStatusBusy(false);
    }
  };

  const addNote = async () => {
    if (!detail || !noteText.trim() || noteBusy) return;
    setNoteBusy(true);
    try {
      const updated = await addCareerApplicationNote(detail.id, noteText.trim());
      setDetail(mergeJobInfo(updated, detail));
      setNoteText("");
      showToast("Internal note added", "success");
    } catch (saveError) {
      showToast(getApiErrorMessage(saveError, "Could not add the note."), "error");
    } finally {
      setNoteBusy(false);
    }
  };

  const downloadResume = async (applicationId: string, resume: CareerResume | null) => {
    if (!resume) {
      showToast("No resume is attached to this application.", "error");
      return;
    }
    setDownloadingId(applicationId);
    try {
      await downloadCareerResume(applicationId, resume.originalName || undefined);
    } catch (downloadError) {
      showToast(getApiErrorMessage(downloadError, "Could not download the resume."), "error");
    } finally {
      setDownloadingId("");
    }
  };

  const confirmDeleteApplication = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    try {
      await deleteCareerApplication(deleteTarget.id);
      showToast("Application deleted successfully", "success");
      if (selectedId === deleteTarget.id) closeModal();
      setDeleteTarget(null);
      setReloadKey((value) => value + 1);
    } catch (deleteError) {
      showToast(getApiErrorMessage(deleteError, "Could not delete the application."), "error");
    } finally {
      setDeleting(false);
    }
  };

  /* Dashboard/notification se "open" link aaye to application direct id se kholo. */
  useEffect(() => {
    const openId = searchParams.get("open");
    if (!openId) {
      lastOpenIdRef.current = "";
      return;
    }
    if (lastOpenIdRef.current === openId) return;
    lastOpenIdRef.current = openId;

    /* Sirf `open` hatao — status jaise baaki params safe rehte hain. */
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.delete("open");
        return next;
      },
      { replace: true }
    );

    void openApplicationById(openId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, setSearchParams]);

  const allowedNext = detail ? APPLICATION_TRANSITIONS[detail.status] ?? [] : [];

  /* Reject aur Hired se pehle confirm poochte hain; baaki status seedhe lagte hain. */
  const requestStatusChange = () => {
    if (!nextStatus) return;
    if (nextStatus === "interview" && (!interviewDate || !interviewTime)) {
      showToast("Interview date and time are required.", "error");
      return;
    }
    if (nextStatus === "rejected" || nextStatus === "hired") {
      setConfirmStatus(nextStatus);
      return;
    }
    void changeApplicationStatus(nextStatus);
  };

  return (
    <AdminLayout>
      <PageHeader
        icon={FileText}
        title="Careers — Applications"
        subtitle="Candidate applications from the public careers page. Open a card to see details, change status and add internal notes."
        onRefresh={refresh}
        refreshing={loading}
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
                setStatus(value as CareerApplicationStatus | "all");
              }}
              options={[
                { value: "all", label: "All statuses" },
                ...APPLICATION_STATUSES.map((value) => ({
                  value,
                  label: APPLICATION_STATUS_META[value].label,
                })),
              ]}
              compact
            />
            <FilterSelect
              label="Filter by job"
              value={jobFilter}
              onChange={(value) => {
                setLoading(true);
                setPage(1);
                setJobFilter(value);
              }}
              options={[
                { value: "all", label: "All jobs" },
                { value: "open", label: "Open application" },
                ...jobs.map((job) => ({
                  value: job.id,
                  label: `${job.title} (${JOB_STATUS_META[job.status].label})`,
                })),
              ]}
              compact
            />
            <FilterSelect
              label="Filter by gender"
              value={genderFilter}
              onChange={(value) => {
                setLoading(true);
                setPage(1);
                setGenderFilter(value);
              }}
              options={[
                { value: "all", label: "All genders" },
                ...APPLICATION_GENDERS.map((value) => ({ value, label: value })),
              ]}
              compact
            />
            <div className="flex items-center gap-1.5">
              <label htmlFor="career-app-from-date" className="text-[11px] font-medium text-slate-500">
                From
              </label>
              <input
                id="career-app-from-date"
                type="date"
                value={fromDate}
                max={toDate || undefined}
                onChange={(event) => {
                  setLoading(true);
                  setPage(1);
                  setFromDate(event.target.value);
                }}
                className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700 outline-none focus:border-[rgb(6,106,156)]"
              />
              <label htmlFor="career-app-to-date" className="text-[11px] font-medium text-slate-500">
                To
              </label>
              <input
                id="career-app-to-date"
                type="date"
                value={toDate}
                min={fromDate || undefined}
                onChange={(event) => {
                  setLoading(true);
                  setPage(1);
                  setToDate(event.target.value);
                }}
                className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700 outline-none focus:border-[rgb(6,106,156)]"
              />
              {(fromDate || toDate) && (
                <button
                  type="button"
                  onClick={() => {
                    setLoading(true);
                    setPage(1);
                    setFromDate("");
                    setToDate("");
                  }}
                  className="text-xs text-slate-500 hover:text-slate-700"
                  title="Clear date range"
                >
                  <X size={12} />
                </button>
              )}
            </div>
            <FilterSelect
              label="Sort by date"
              value={order}
              onChange={(value) => {
                setLoading(true);
                setPage(1);
                setOrder(value === "asc" ? "asc" : "desc");
              }}
              options={[
                { value: "desc", label: "Newest first" },
                { value: "asc", label: "Oldest first" },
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
                  placeholder="Name, email or phone"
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
        ) : applications.length === 0 ? (
          <TableEmpty
            icon={Inbox}
            title="No applications found"
            description="Applications from the public careers page will appear here."
          />
        ) : (
          <div className="grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-3">
            {applications.map((application) => (
              <article
                key={application.id}
                className="flex flex-col rounded-2xl border border-slate-200 bg-white p-4 transition hover:border-[rgba(6,106,156,0.4)] hover:shadow-sm"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white"
                      style={{ background: BRAND }}
                      aria-hidden
                    >
                      {initialsOf(application.fullName)}
                    </span>
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => openApplication(application)}
                        className="block max-w-full truncate text-left text-sm font-semibold text-slate-800 hover:text-[rgb(6,106,156)] hover:underline"
                      >
                        {application.fullName || "Unnamed candidate"}
                      </button>
                      <span className="block max-w-full truncate text-[11px] text-slate-400">
                        {application.email}
                      </span>
                    </div>
                  </div>
                  <span
                    className={`inline-flex shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ${APPLICATION_STATUS_META[application.status].badge}`}
                  >
                    {APPLICATION_STATUS_META[application.status].label}
                  </span>
                </div>

                <div className="mt-3 rounded-xl border border-slate-100 bg-slate-50/70 p-2.5">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
                    Applied for
                  </p>
                  <p className="mt-0.5 truncate text-sm font-semibold text-slate-700">
                    {application.jobTitleSnapshot}
                  </p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span className="inline-flex items-center gap-1 rounded-full bg-[rgba(6,106,156,0.08)] px-2 py-0.5 font-semibold text-[rgb(6,106,156)]">
                      <Briefcase size={11} />
                      {application.jobType || "Open application"}
                    </span>
                    {application.jobDepartment && (
                      <span className="rounded-full border border-slate-200 bg-white px-2 py-0.5 text-slate-500">
                        {application.jobDepartment}
                      </span>
                    )}
                    {application.jobLocation && (
                      <span className="inline-flex items-center gap-1 text-slate-500">
                        <MapPin size={11} /> {application.jobLocation}
                      </span>
                    )}
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                  <a href={`tel:${application.phone}`} className="hover:underline">
                    {application.phone || "—"}
                  </a>
                  <span>Applied {dateTime(application.createdAt)}</span>
                </div>

                {application.lastEmail && (
                  <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                    <Mail size={11} className="shrink-0 text-slate-400" />
                    <span>Last email:</span>
                    <span
                      className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ${EMAIL_STATUS_META[application.lastEmail.status].badge}`}
                    >
                      {EMAIL_STATUS_META[application.lastEmail.status].label}
                    </span>
                    <span className="text-slate-400">{dateTime(application.lastEmail.at)}</span>
                    {application.lastEmail.status === "failed" && application.lastEmail.error && (
                      <span
                        className="w-full break-words [overflow-wrap:anywhere] text-rose-600"
                        title={application.lastEmail.error}
                      >
                        Reason: {application.lastEmail.error}
                      </span>
                    )}
                  </div>
                )}

                <div className="mt-3 flex items-center gap-2 border-t border-slate-100 pt-3">
                  <button
                    type="button"
                    onClick={() => openApplication(application)}
                    className="flex-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition hover:border-[rgb(6,106,156)] hover:text-[rgb(6,106,156)]"
                  >
                    View details
                  </button>
                  {application.resume && (
                    <button
                      type="button"
                      onClick={() => void downloadResume(application.id, application.resume)}
                      disabled={downloadingId === application.id}
                      title="Download resume"
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition hover:border-[rgb(6,106,156)] hover:text-[rgb(6,106,156)] disabled:opacity-50"
                    >
                      <Download size={12} />
                      {downloadingId === application.id ? "Saving…" : "Resume"}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(application)}
                    title="Delete application"
                    aria-label={`Delete application of ${application.fullName || "candidate"}`}
                    className="inline-flex items-center justify-center rounded-lg border border-rose-200 px-2 py-1.5 text-rose-600 transition hover:bg-rose-50"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              </article>
            ))}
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
            itemLabel="applications"
          />
        )}
      </TableCard>

      {/* Detail modal */}
      {selectedId && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/40 p-4 backdrop-blur-sm"
          onClick={closeModal}
        >
          <div
            className="my-6 w-full min-w-0 max-w-2xl overflow-hidden rounded-2xl bg-white shadow-2xl"
            onClick={(event) => event.stopPropagation()}
            role="dialog"
            aria-modal="true"
          >
            <div className="h-1.5" style={{ background: BRAND }} />
            <div className="max-h-[calc(100vh-6rem)] overflow-y-auto p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
                Job application
              </p>
              <div className="flex items-center gap-2">
                {detail && (
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(detail)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 px-2.5 py-1.5 text-xs font-semibold text-rose-600 transition hover:bg-rose-50"
                  >
                    <Trash2 size={12} /> Delete
                  </button>
                )}
                <button
                  type="button"
                  onClick={closeModal}
                  aria-label="Close"
                  className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-50"
                >
                  <X size={15} />
                </button>
              </div>
            </div>

            {detailLoading ? (
              <p className="px-1 py-12 text-center text-sm text-slate-400">
                Loading application…
              </p>
            ) : detailError ? (
              <p className="mt-4 rounded-xl border border-rose-100 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                {detailError}
              </p>
            ) : detail ? (
              <>
                <div className="mt-1 flex items-start gap-3">
                  <span
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white"
                    style={{ background: BRAND }}
                    aria-hidden
                  >
                    {initialsOf(detail.fullName)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <h2 className="truncate text-lg font-bold text-slate-900">
                      {detail.fullName || "Unnamed candidate"}
                    </h2>
                    <p className="text-xs text-slate-400 [overflow-wrap:anywhere]">
                      {detail.jobTitleSnapshot} · {dateTime(detail.createdAt)}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ${APPLICATION_STATUS_META[detail.status].badge}`}
                      >
                        {APPLICATION_STATUS_META[detail.status].label}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-[rgba(6,106,156,0.08)] px-2.5 py-0.5 text-[11px] font-semibold text-[rgb(6,106,156)]">
                        <Briefcase size={11} />
                        {detail.jobType || "Open application"}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="mt-4 space-y-2 text-sm">
                  <a
                    href={`mailto:${detail.email}`}
                    className="flex items-center gap-2 break-all text-slate-700 hover:text-[rgb(6,106,156)]"
                  >
                    <Mail size={14} className="shrink-0 text-slate-400" />
                    {detail.email || "—"}
                  </a>
                  <a
                    href={`tel:${detail.phone}`}
                    className="flex items-center gap-2 break-all text-slate-700 hover:text-[rgb(6,106,156)]"
                  >
                    <Phone size={14} className="shrink-0 text-slate-400" />
                    {detail.phone || "—"}
                  </a>
                  <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                    <span>
                      Gender: <span className="font-medium text-slate-700">{detail.gender || "—"}</span>
                    </span>
                    <span>
                      Experience:{" "}
                      <span className="font-medium text-slate-700">{detail.experience || "—"}</span>
                    </span>
                  </p>
                </div>

                {detail.lastEmail && (
                  <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                    <Mail size={12} className="shrink-0 text-slate-400" />
                    <span>Last email:</span>
                    <span
                      className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ${EMAIL_STATUS_META[detail.lastEmail.status].badge}`}
                    >
                      {EMAIL_STATUS_META[detail.lastEmail.status].label}
                    </span>
                    <span className="text-slate-400">
                      {detail.lastEmail.to || detail.email} · {dateTime(detail.lastEmail.at)}
                    </span>
                    {detail.lastEmail.status === "failed" && detail.lastEmail.error && (
                      <span className="w-full break-words rounded-lg bg-rose-50 px-2.5 py-1.5 text-rose-700 [overflow-wrap:anywhere]">
                        Reason: {detail.lastEmail.error}
                      </span>
                    )}
                  </div>
                )}

                {detail.about && (
                  <section className="mt-4 rounded-xl border border-slate-200 bg-slate-50/60 p-3">
                    <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
                      About the candidate
                    </p>
                    <p className="mt-1 max-h-60 overflow-y-auto text-sm whitespace-pre-line text-slate-700 [overflow-wrap:anywhere]">
                      {detail.about}
                    </p>
                  </section>
                )}

                <section className="mt-4 rounded-xl border border-slate-200 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex min-w-0 flex-1 items-center gap-2.5">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[rgba(6,106,156,0.08)] text-[rgb(6,106,156)]">
                        <FileText size={16} />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-800">
                          {detail.resume?.originalName || "No resume attached"}
                        </p>
                        <p className="text-[11px] break-words text-slate-400">
                          {detail.resume
                            ? `${detail.resume.extension.toUpperCase() || "FILE"} · ${fileSize(detail.resume.size)} · ${dateTime(detail.resume.uploadedAt)}`
                            : "Resume metadata is missing."}
                        </p>
                      </div>
                    </div>
                    {detail.resume && (
                      <button
                        type="button"
                        onClick={() => void downloadResume(detail.id, detail.resume)}
                        disabled={downloadingId === detail.id}
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition hover:border-[rgb(6,106,156)] hover:text-[rgb(6,106,156)] disabled:opacity-50"
                      >
                        <Download size={13} />
                        {downloadingId === detail.id ? "Downloading…" : "Download"}
                      </button>
                    )}
                  </div>
                </section>

                <section className="mt-4 rounded-xl border border-slate-200 p-3">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
                    Update status
                  </p>
                  {allowedNext.length === 0 ? (
                    <p className="mt-1.5 text-xs text-slate-500">
                      {detail.status === "hired"
                        ? "This candidate is hired. No further status change is allowed."
                        : "No further status change is allowed from this status."}
                    </p>
                  ) : (
                    <>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <select
                        value={nextStatus}
                        onChange={(event) => {
                          const value = event.target.value as CareerApplicationStatus | "";
                          setNextStatus(value);
                          if (value !== "interview") {
                            setInterviewDate("");
                            setInterviewTime("");
                          }
                        }}
                        disabled={statusBusy}
                        aria-label="Next status"
                        className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-700 outline-none focus:border-[rgb(6,106,156)] disabled:opacity-60"
                      >
                        <option value="">Select next status</option>
                        {allowedNext.map((value) => (
                          <option key={value} value={value}>
                            {APPLICATION_STATUS_META[value].label}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={requestStatusChange}
                        disabled={
                          !nextStatus ||
                          statusBusy ||
                          (nextStatus === "interview" && (!interviewDate || !interviewTime))
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-white transition hover:brightness-110 disabled:opacity-50"
                        style={{ background: BRAND }}
                      >
                        {statusBusy ? "Saving…" : "Update status"}
                      </button>
                    </div>
                    {nextStatus === "interview" && (
                      <div className="mt-2 grid gap-2 sm:grid-cols-2">
                        <label className="text-[11px] text-slate-500">
                          Interview date (required)
                          <input
                            type="date"
                            value={interviewDate}
                            onChange={(event) => setInterviewDate(event.target.value)}
                            disabled={statusBusy}
                            className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 outline-none focus:border-[rgb(6,106,156)] disabled:opacity-60"
                          />
                        </label>
                        <label className="text-[11px] text-slate-500">
                          Interview time (required)
                          <input
                            type="time"
                            value={interviewTime}
                            onChange={(event) => setInterviewTime(event.target.value)}
                            disabled={statusBusy}
                            className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 outline-none focus:border-[rgb(6,106,156)] disabled:opacity-60"
                          />
                        </label>
                        <p className="text-[11px] text-slate-400 sm:col-span-2">
                          Interview date aur time dono required hain. Ye detail candidate ke mail me jayegi.
                        </p>
                      </div>
                    )}
                    </>
                  )}
                </section>

                <section className="mt-4">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
                    Status history
                  </p>
                  {detail.statusHistory.length === 0 ? (
                    <p className="mt-1.5 text-xs text-slate-400">No status changes yet.</p>
                  ) : (
                    <ol className="mt-2 space-y-2">
                      {detail.statusHistory.map((entry, index) => (
                        <li
                          key={`${entry.changedAt ?? "entry"}-${index}`}
                          className="rounded-xl border border-slate-100 bg-slate-50/60 px-3 py-2 text-xs"
                        >
                          <p className="font-semibold break-words text-slate-700">
                            {APPLICATION_STATUS_META[entry.oldStatus].label} →{" "}
                            {APPLICATION_STATUS_META[entry.newStatus].label}
                          </p>
                          {(entry.interviewDate || entry.interviewTime) && (
                            <p className="mt-0.5 text-[11px] break-words font-medium text-amber-800">
                              Interview:{" "}
                              {[
                                entry.interviewDate ? dateOnly(`${entry.interviewDate}T00:00:00`) : "",
                                entry.interviewTime,
                              ]
                                .filter(Boolean)
                                .join(" · ")}
                            </p>
                          )}
                          <p className="mt-0.5 text-[11px] break-words text-slate-400">
                            {entry.changedByName || "Admin"} · {dateTime(entry.changedAt)}
                          </p>
                        </li>
                      ))}
                    </ol>
                  )}
                </section>

                <section className="mt-4 pb-2">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
                    Internal notes
                  </p>
                  {detail.internalNotes.length === 0 ? (
                    <p className="mt-1.5 text-xs text-slate-400">No internal notes yet.</p>
                  ) : (
                    <ul className="mt-2 space-y-2">
                      {detail.internalNotes.map((note, index) => (
                        <li
                          key={`${note.addedAt ?? "note"}-${index}`}
                          className="rounded-xl border border-amber-100 bg-amber-50/60 px-3 py-2 text-sm"
                        >
                          <p className="whitespace-pre-line text-slate-700 [overflow-wrap:anywhere]">{note.note}</p>
                          <p className="mt-1 text-[11px] break-words text-slate-400">
                            {note.addedByName || "Admin"} · {dateTime(note.addedAt)}
                          </p>
                        </li>
                      ))}
                    </ul>
                  )}
                  <div className="mt-2">
                    <textarea
                      value={noteText}
                      onChange={(event) => setNoteText(event.target.value)}
                      rows={3}
                      maxLength={1000}
                      placeholder="Add an internal note (not visible to the candidate)"
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-800 outline-none focus:border-[rgb(6,106,156)] focus:ring-2 focus:ring-[rgba(6,106,156,0.2)]"
                    />
                    <div className="mt-1.5 flex items-center justify-between gap-2">
                      <span className="text-[11px] text-slate-400">{noteText.length}/1000</span>
                      <button
                        type="button"
                        onClick={() => void addNote()}
                        disabled={!noteText.trim() || noteBusy}
                        className="rounded-lg px-3 py-1.5 text-xs font-semibold text-white transition hover:brightness-110 disabled:opacity-50"
                        style={{ background: BRAND }}
                      >
                        {noteBusy ? "Saving…" : "Add note"}
                      </button>
                    </div>
                  </div>
                </section>
              </>
            ) : null}
            </div>
          </div>
        </div>
      )}

      {deleteTarget && (
        <ConfirmDialog
          title="Delete application?"
          message={`${deleteTarget.fullName || "This application"} will be permanently deleted with the resume file. The candidate will not be notified.`}
          confirmLabel="Delete application"
          isSubmitting={deleting}
          onCancel={() => {
            if (!deleting) setDeleteTarget(null);
          }}
          onConfirm={() => void confirmDeleteApplication()}
        />
      )}

      {detail && confirmStatus && (
        <ConfirmDialog
          title={confirmStatus === "rejected" ? "Reject application?" : "Mark as hired?"}
          message={
            confirmStatus === "rejected"
              ? `${detail.fullName || "This candidate"}'s application will be marked Rejected. The candidate will get an email.`
              : `${detail.fullName || "This candidate"} will be marked Hired. The candidate will get an email.`
          }
          confirmLabel={confirmStatus === "rejected" ? "Reject" : "Mark as hired"}
          danger={confirmStatus === "rejected"}
          onCancel={() => setConfirmStatus(null)}
          onConfirm={() => {
            const statusToSet = confirmStatus;
            setConfirmStatus(null);
            void changeApplicationStatus(statusToSet);
          }}
        />
      )}
    </AdminLayout>
  );
};

export default CareerApplications;
