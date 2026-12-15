import { useState, type FormEvent } from "react";
import { Loader2, X } from "lucide-react";
import {
  CAREER_JOB_STATUSES,
  EMPLOYMENT_TYPES,
  GENDER_PREFERENCES,
  type CareerJob,
  type CareerJobPayload,
  type CareerJobStatus,
} from "../../../api/careers";
import { BRAND } from "../careerUi";

/*
==========================================
Career job create / edit modal.

Status is only shown on create. On edit the status changes from the jobs list,
because the backend has a separate status endpoint.
==========================================
*/

export type CareerJobFormValues = CareerJobPayload & { status?: CareerJobStatus };

const LABEL_CLASS = "mb-1 block text-xs font-semibold text-slate-600";
const INPUT_CLASS =
  "w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none transition focus:border-[rgb(6,106,156)] focus:ring-2 focus:ring-[rgba(6,106,156,0.2)]";

const SLUG_PATTERN = /^[a-zA-Z0-9][a-zA-Z0-9 -]{0,119}$/;

const splitList = (value: string): string[] => {
  const seen = new Set<string>();
  const out: string[] = [];
  value.split(/[\r\n,]+/).forEach((part) => {
    const item = part.trim();
    if (!item) return;
    const key = item.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    out.push(item);
  });
  return out;
};

/** ISO timestamp → `YYYY-MM-DD` in local time for the date input. */
const toDateInput = (value?: string | null): string => {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
};

const CareerJobFormModal = ({
  mode,
  job,
  isSubmitting,
  onClose,
  onSubmit,
}: {
  mode: "create" | "edit";
  job?: CareerJob;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (values: CareerJobFormValues) => void;
}) => {
  const isEdit = mode === "edit";

  const [title, setTitle] = useState(job?.title ?? "");
  const [slug, setSlug] = useState(job?.slug ?? "");
  const [department, setDepartment] = useState(job?.department ?? "");
  const [location, setLocation] = useState(job?.location ?? "");
  const [employmentType, setEmploymentType] = useState<string>(
    job?.employmentType ?? "Full-time"
  );
  const [genderPreference, setGenderPreference] = useState<string>(
    job?.genderPreference ?? "Any"
  );
  const [experience, setExperience] = useState(job?.experience ?? "");
  const [openings, setOpenings] = useState(String(job?.openings ?? 1));
  const [deadline, setDeadline] = useState(toDateInput(job?.applicationDeadline));
  const [sortOrder, setSortOrder] = useState(String(job?.sortOrder ?? 0));
  const [status, setStatus] = useState<CareerJobStatus>(job?.status ?? "draft");
  const [description, setDescription] = useState(job?.description ?? "");
  const [requirementsText, setRequirementsText] = useState(
    (job?.requirements ?? []).join("\n")
  );
  const [skillsText, setSkillsText] = useState((job?.skills ?? []).join("\n"));
  const [errors, setErrors] = useState<Record<string, string>>({});

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (isSubmitting) return;

    const next: Record<string, string> = {};
    if (title.trim().length < 2) next.title = "Title must be at least 2 characters.";
    if (slug.trim() && !SLUG_PATTERN.test(slug.trim())) {
      next.slug = "Use letters, numbers, spaces and hyphens only.";
    }
    if (!department.trim()) next.department = "Department is required.";
    if (!location.trim()) next.location = "Location is required.";
    if (!description.trim()) next.description = "Job description is required.";

    const openingCount = Number(openings);
    if (openings.trim() === "" || !Number.isInteger(openingCount) || openingCount < 0 || openingCount > 10000) {
      next.openings = "Use a whole number between 0 and 10000.";
    }

    const sortValue = Number(sortOrder);
    if (sortOrder.trim() === "" || !Number.isInteger(sortValue)) {
      next.sortOrder = "Sort order must be a whole number.";
    }

    let deadlineIso: string | null = null;
    if (deadline) {
      const parsed = new Date(`${deadline}T23:59:59`);
      if (Number.isNaN(parsed.getTime())) {
        next.deadline = "Enter a valid date.";
      } else {
        deadlineIso = parsed.toISOString();
      }
    }

    setErrors(next);
    if (Object.keys(next).length > 0) return;

    onSubmit({
      title: title.trim(),
      slug: slug.trim() || undefined,
      department: department.trim(),
      location: location.trim(),
      employmentType,
      experience: experience.trim(),
      genderPreference,
      description: description.trim(),
      requirements: splitList(requirementsText),
      skills: splitList(skillsText),
      openings: openingCount,
      applicationDeadline: deadlineIso,
      sortOrder: sortValue,
      ...(isEdit ? {} : { status }),
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/40 p-4 backdrop-blur-sm"
      onClick={() => {
        if (!isSubmitting) onClose();
      }}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(event) => event.stopPropagation()}
        className="my-6 w-full max-w-3xl overflow-hidden rounded-2xl bg-white shadow-2xl"
        noValidate
      >
        <div className="h-1.5" style={{ background: BRAND }} />

        <div className="flex items-start justify-between gap-4 px-6 pt-5">
          <div>
            <h2 className="text-lg font-bold text-slate-800">
              {isEdit ? "Edit job" : "Post a new job"}
            </h2>
            <p className="mt-0.5 text-sm text-slate-500">
              {isEdit
                ? "Change the job details. Use the status dropdown on the jobs list to publish, close or archive it."
                : "Fill the job details. Save it as a draft, or publish it right away."}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Close"
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 disabled:opacity-50"
          >
            <X size={18} />
          </button>
        </div>

        <div className="max-h-[calc(100vh-14rem)] space-y-4 overflow-y-auto px-6 py-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className={LABEL_CLASS} htmlFor="career-job-title">
                Job title
              </label>
              <input
                id="career-job-title"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="Loan Officer"
                maxLength={150}
                className={INPUT_CLASS}
                autoFocus
              />
              {errors.title && <p className="mt-1 text-xs text-rose-600">{errors.title}</p>}
            </div>

            <div>
              <label className={LABEL_CLASS} htmlFor="career-job-slug">
                Public link slug <span className="font-normal text-slate-400">(optional)</span>
              </label>
              <input
                id="career-job-slug"
                value={slug}
                onChange={(event) => setSlug(event.target.value)}
                placeholder="loan-officer"
                maxLength={120}
                className={INPUT_CLASS}
              />
              {errors.slug ? (
                <p className="mt-1 text-xs text-rose-600">{errors.slug}</p>
              ) : (
                <p className="mt-1 text-[11px] text-slate-400">
                  Leave blank to build it from the title. A duplicate gets a number suffix.
                </p>
              )}
            </div>

            <div>
              <label className={LABEL_CLASS} htmlFor="career-job-department">
                Department
              </label>
              <input
                id="career-job-department"
                value={department}
                onChange={(event) => setDepartment(event.target.value)}
                placeholder="Operations"
                maxLength={120}
                className={INPUT_CLASS}
              />
              {errors.department && (
                <p className="mt-1 text-xs text-rose-600">{errors.department}</p>
              )}
            </div>

            <div>
              <label className={LABEL_CLASS} htmlFor="career-job-location">
                Location
              </label>
              <input
                id="career-job-location"
                value={location}
                onChange={(event) => setLocation(event.target.value)}
                placeholder="Mumbai"
                maxLength={150}
                className={INPUT_CLASS}
              />
              {errors.location && <p className="mt-1 text-xs text-rose-600">{errors.location}</p>}
            </div>

            <div>
              <label className={LABEL_CLASS} htmlFor="career-job-type">
                Employment type
              </label>
              <select
                id="career-job-type"
                value={employmentType}
                onChange={(event) => setEmploymentType(event.target.value)}
                className={INPUT_CLASS}
              >
                {EMPLOYMENT_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className={LABEL_CLASS} htmlFor="career-job-gender">
                Gender preference
              </label>
              <select
                id="career-job-gender"
                value={genderPreference}
                onChange={(event) => setGenderPreference(event.target.value)}
                className={INPUT_CLASS}
              >
                {GENDER_PREFERENCES.map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className={LABEL_CLASS} htmlFor="career-job-experience">
                Experience
              </label>
              <input
                id="career-job-experience"
                value={experience}
                onChange={(event) => setExperience(event.target.value)}
                placeholder="1-3 years"
                maxLength={120}
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label className={LABEL_CLASS} htmlFor="career-job-openings">
                Openings
              </label>
              <input
                id="career-job-openings"
                type="number"
                min={0}
                max={10000}
                value={openings}
                onChange={(event) => setOpenings(event.target.value)}
                className={INPUT_CLASS}
              />
              {errors.openings && <p className="mt-1 text-xs text-rose-600">{errors.openings}</p>}
            </div>

            <div>
              <label className={LABEL_CLASS} htmlFor="career-job-deadline">
                Application deadline <span className="font-normal text-slate-400">(optional)</span>
              </label>
              <input
                id="career-job-deadline"
                type="date"
                value={deadline}
                onChange={(event) => setDeadline(event.target.value)}
                className={INPUT_CLASS}
              />
              {errors.deadline ? (
                <p className="mt-1 text-xs text-rose-600">{errors.deadline}</p>
              ) : (
                <p className="mt-1 text-[11px] text-slate-400">
                  Applications stop after this day. Blank means no deadline.
                </p>
              )}
            </div>

            <div>
              <label className={LABEL_CLASS} htmlFor="career-job-sort">
                Sort order
              </label>
              <input
                id="career-job-sort"
                type="number"
                value={sortOrder}
                onChange={(event) => setSortOrder(event.target.value)}
                className={INPUT_CLASS}
              />
              {errors.sortOrder ? (
                <p className="mt-1 text-xs text-rose-600">{errors.sortOrder}</p>
              ) : (
                <p className="mt-1 text-[11px] text-slate-400">Lower numbers show first.</p>
              )}
            </div>

            {!isEdit && (
              <div>
                <label className={LABEL_CLASS} htmlFor="career-job-status">
                  Status
                </label>
                <select
                  id="career-job-status"
                  value={status}
                  onChange={(event) => setStatus(event.target.value as CareerJobStatus)}
                  className={INPUT_CLASS}
                >
                  {CAREER_JOB_STATUSES.map((value) => (
                    <option key={value} value={value}>
                      {value}
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-[11px] text-slate-400">
                  Only published jobs appear on the public careers page.
                </p>
              </div>
            )}
          </div>

          <div>
            <label className={LABEL_CLASS} htmlFor="career-job-description">
              Job description
            </label>
            <textarea
              id="career-job-description"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              rows={5}
              maxLength={20000}
              placeholder="What the role does and what the day looks like."
              className={INPUT_CLASS}
            />
            {errors.description && (
              <p className="mt-1 text-xs text-rose-600">{errors.description}</p>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className={LABEL_CLASS} htmlFor="career-job-requirements">
                Requirements
              </label>
              <textarea
                id="career-job-requirements"
                value={requirementsText}
                onChange={(event) => setRequirementsText(event.target.value)}
                rows={4}
                placeholder={"Graduate\n1+ year experience"}
                className={INPUT_CLASS}
              />
              <p className="mt-1 text-[11px] text-slate-400">One item per line, or comma separated.</p>
            </div>

            <div>
              <label className={LABEL_CLASS} htmlFor="career-job-skills">
                Skills
              </label>
              <textarea
                id="career-job-skills"
                value={skillsText}
                onChange={(event) => setSkillsText(event.target.value)}
                rows={4}
                placeholder={"Excel\nCommunication"}
                className={INPUT_CLASS}
              />
              <p className="mt-1 text-[11px] text-slate-400">One item per line, or comma separated.</p>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-slate-100 bg-slate-50/60 px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-50 disabled:opacity-60"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:brightness-110 disabled:opacity-60"
            style={{ background: BRAND }}
          >
            {isSubmitting && <Loader2 size={14} className="animate-spin" />}
            {isEdit ? "Save changes" : "Create job"}
          </button>
        </div>
      </form>
    </div>
  );
};

export default CareerJobFormModal;
