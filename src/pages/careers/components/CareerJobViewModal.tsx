import { Pencil, X } from "lucide-react";
import type { CareerJob } from "../../../api/careers";
import { BRAND, JOB_STATUS_META, dateTime } from "../careerUi";

/*
==========================================
Career job details modal.

Admin jobs list se "View" par khulta hai. Job ki poori details dikhata hai:
basic info, salary, education, description, requirements aur skills.
==========================================
*/

const Field = ({ label, value }: { label: string; value: string }) => (
  <div className="min-w-0">
    <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">{label}</p>
    <p className="mt-0.5 break-words text-sm text-slate-700">{value || "—"}</p>
  </div>
);

const CareerJobViewModal = ({
  job,
  onClose,
  onEdit,
}: {
  job: CareerJob;
  onClose: () => void;
  onEdit: () => void;
}) => (
  <div
    className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/40 p-4 backdrop-blur-sm"
    onClick={onClose}
  >
    <div
      className="my-6 w-full max-w-2xl overflow-hidden rounded-2xl bg-white shadow-2xl"
      onClick={(event) => event.stopPropagation()}
      role="dialog"
      aria-modal="true"
      aria-label={`Job details: ${job.title}`}
    >
      <div className="h-1.5" style={{ background: BRAND }} />
      <div className="max-h-[calc(100vh-6rem)] overflow-y-auto p-5">
        <div className="flex items-center justify-between gap-3">
          <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
            Job details
          </p>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-50"
          >
            <X size={15} />
          </button>
        </div>

        <div className="mt-1 flex items-start justify-between gap-3">
          <h2 className="text-lg font-bold break-words text-slate-900">{job.title}</h2>
          <span
            className={`inline-flex shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ${JOB_STATUS_META[job.status].badge}`}
          >
            {JOB_STATUS_META[job.status].label}
          </span>
        </div>

        <div className="mt-4 grid gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3 sm:grid-cols-2">
          <Field label="Department" value={job.department} />
          <Field label="Location" value={job.location} />
          <Field label="Employment type" value={job.employmentType} />
          <Field label="Experience" value={job.experience} />
          <Field label="Gender preference" value={job.genderPreferenceLabel} />
          <Field label="Education qualification" value={job.educationQualification} />
          <Field label="Salary" value={job.salaryLabel} />
          <Field label="Sort order" value={String(job.sortOrder)} />
          <Field label="Created" value={dateTime(job.createdAt)} />
          <Field label="Published" value={dateTime(job.publishedAt)} />
          <Field label="Last updated" value={dateTime(job.updatedAt)} />
        </div>

        <section className="mt-4 rounded-xl border border-slate-200 p-3">
          <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
            Job description
          </p>
          <p className="mt-1 text-sm whitespace-pre-line text-slate-700">
            {job.description || "—"}
          </p>
        </section>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <section className="rounded-xl border border-slate-200 p-3">
            <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
              Requirements ({job.requirements.length})
            </p>
            {job.requirements.length === 0 ? (
              <p className="mt-1 text-xs text-slate-400">No requirements added.</p>
            ) : (
              <ul className="mt-2 space-y-1.5 text-sm text-slate-700">
                {job.requirements.map((item, index) => (
                  <li key={index} className="flex gap-1.5">
                    <span className="mt-0.5 text-[rgb(38,174,144)]">+</span>
                    <span className="break-words">{item}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rounded-xl border border-slate-200 p-3">
            <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
              Skills ({job.skills.length})
            </p>
            {job.skills.length === 0 ? (
              <p className="mt-1 text-xs text-slate-400">No skills added.</p>
            ) : (
              <ul className="mt-2 space-y-1.5 text-sm text-slate-700">
                {job.skills.map((item, index) => (
                  <li key={index} className="flex gap-1.5">
                    <span className="mt-0.5 text-[rgb(38,174,144)]">+</span>
                    <span className="break-words">{item}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <div className="mt-5 flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-50"
          >
            Close
          </button>
          <button
            type="button"
            onClick={onEdit}
            className="inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:brightness-110"
            style={{ background: BRAND }}
          >
            <Pencil size={13} /> Edit job
          </button>
        </div>
      </div>
    </div>
  </div>
);

export default CareerJobViewModal;
