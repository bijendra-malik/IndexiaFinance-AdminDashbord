import { useState, type FormEvent } from "react";
import { Loader2, X } from "lucide-react";
import {
  CAREER_JOB_STATUSES,
  EMPLOYMENT_TYPES,
  WORK_MODES,
  EXPERIENCE_LEVELS,
  GENDER_PREFERENCES,
  GENDER_PREFERENCE_LABELS,
  genderPreferenceValue,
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
  const [department, setDepartment] = useState(job?.department ?? "");
  const [location, setLocation] = useState(job?.location ?? "");
  const [employmentType, setEmploymentType] = useState<string>(
    job?.employmentType ?? "Full-time"
  );
  const [workMode, setWorkMode] = useState<string>(job?.workMode ?? "Work from Office");
  const [workingDays, setWorkingDays] = useState(job?.workingDays ?? "6 Days");
  const [workTiming, setWorkTiming] = useState(job?.workTiming ?? "10:00 AM to 07:00 PM");
  const [genderPreference, setGenderPreference] = useState<string>(
    genderPreferenceValue(job?.genderPreferenceLabel)
  );
  const [experience, setExperience] = useState(job?.experience ?? "");
  const [salaryNegotiable, setSalaryNegotiable] = useState(job?.salaryNegotiable ?? false);
  const [salaryMin, setSalaryMin] = useState(
    job?.salaryMin != null ? String(job.salaryMin) : ""
  );
  const [salaryMax, setSalaryMax] = useState(
    job?.salaryMax != null ? String(job.salaryMax) : ""
  );
  const [educationQualification, setEducationQualification] = useState(
    job?.educationQualification ?? ""
  );
  const [sortOrder, setSortOrder] = useState(String(job?.sortOrder ?? 0));
  const [status, setStatus] = useState<CareerJobStatus>(job?.status ?? "draft");
  const [description, setDescription] = useState(job?.description ?? "");
  const [requirementsText, setRequirementsText] = useState(
    (job?.requirements ?? []).join("\n")
  );
  const [skillsText, setSkillsText] = useState((job?.skills ?? []).join("\n"));
  const [errors, setErrors] = useState<Record<string, string>>({});
  /* Purani job ka text jo nayi list me nahi hai, wo option me dikhta hai. */
  const hasLegacyExperience =
    experience !== "" && !(EXPERIENCE_LEVELS as readonly string[]).includes(experience);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (isSubmitting) return;

    const next: Record<string, string> = {};
    if (title.trim().length < 2) next.title = "Title must be at least 2 characters.";
    if (!department.trim()) next.department = "Department is required.";
    if (!location.trim()) next.location = "Location is required.";
    if (!description.trim()) next.description = "Job description is required.";
    if (!genderPreference) next.genderPreference = "Gender preference is required.";

    const sortValue = Number(sortOrder);
    if (sortOrder.trim() === "" || !Number.isInteger(sortValue)) {
      next.sortOrder = "Sort order must be a whole number.";
    }

    const parseSalary = (raw: string): number | null =>
      raw.trim() === "" ? null : Number(raw);
    const minValue = salaryNegotiable ? null : parseSalary(salaryMin);
    const maxValue = salaryNegotiable ? null : parseSalary(salaryMax);
    const salaryOk = (value: number | null) =>
      value === null || (Number.isInteger(value) && value >= 0);
    if (!salaryOk(minValue)) next.salaryMin = "Minimum salary must be a whole number, 0 or more.";
    if (!salaryOk(maxValue)) next.salaryMax = "Maximum salary must be a whole number, 0 or more.";
    else if (minValue !== null && salaryOk(minValue) && maxValue !== null && maxValue < minValue) {
      next.salaryMax = "Maximum salary must be at least the minimum salary.";
    }

    setErrors(next);
    if (Object.keys(next).length > 0) return;

    onSubmit({
      title: title.trim(),
      department: department.trim(),
      location: location.trim(),
      employmentType,
      workMode,
      workingDays: workingDays.trim(),
      workTiming: workTiming.trim(),
      experience: experience.trim(),
      salaryMin: minValue,
      salaryMax: maxValue,
      salaryNegotiable,
      educationQualification: educationQualification.trim(),
      genderPreference,
      description: description.trim(),
      requirements: splitList(requirementsText),
      skills: splitList(skillsText),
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
              <p className="mt-1 text-[11px] text-slate-400">
                Team or function, e.g. Operations, HR or Sales.
              </p>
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
              <label className={LABEL_CLASS} htmlFor="career-job-work-mode">
                Work mode
              </label>
              <select
                id="career-job-work-mode"
                value={workMode}
                onChange={(event) => setWorkMode(event.target.value)}
                className={INPUT_CLASS}
              >
                {WORK_MODES.map((mode) => (
                  <option key={mode} value={mode}>
                    {mode}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className={LABEL_CLASS} htmlFor="career-job-working-days">
                Working days
              </label>
              <input
                id="career-job-working-days"
                value={workingDays}
                onChange={(event) => setWorkingDays(event.target.value)}
                placeholder="6 Days"
                maxLength={60}
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label className={LABEL_CLASS} htmlFor="career-job-work-timing">
                Timing
              </label>
              <input
                id="career-job-work-timing"
                value={workTiming}
                onChange={(event) => setWorkTiming(event.target.value)}
                placeholder="10:00 AM to 07:00 PM"
                maxLength={60}
                className={INPUT_CLASS}
              />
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
                <option value="">Select gender preference</option>
                {GENDER_PREFERENCES.map((value) => (
                  <option key={value} value={value}>
                    {GENDER_PREFERENCE_LABELS[value]}
                  </option>
                ))}
              </select>
              {errors.genderPreference && (
                <p className="mt-1 text-xs text-rose-600">{errors.genderPreference}</p>
              )}
            </div>

            <div>
              <label className={LABEL_CLASS} htmlFor="career-job-experience">
                Experience
              </label>
              <select
                id="career-job-experience"
                value={experience}
                onChange={(event) => setExperience(event.target.value)}
                className={INPUT_CLASS}
              >
                <option value="">Select experience</option>
                {hasLegacyExperience && <option value={experience}>{experience}</option>}
                {EXPERIENCE_LEVELS.map((level) => (
                  <option key={level} value={level}>
                    {level}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className={LABEL_CLASS} htmlFor="career-job-education">
                Education qualification
              </label>
              <input
                id="career-job-education"
                value={educationQualification}
                onChange={(event) => setEducationQualification(event.target.value)}
                placeholder="Graduate / Post Graduate"
                maxLength={150}
                className={INPUT_CLASS}
              />
              <p className="mt-1 text-[11px] text-slate-400">
                Optional. Minimum degree needed for this role.
              </p>
            </div>

            <div className="sm:col-span-2">
              <label className={LABEL_CLASS}>Salary range (per month)</label>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <div className="relative">
                    <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-slate-400">
                      ₹
                    </span>
                    <input
                      id="career-job-salary-min"
                      type="number"
                      min={0}
                      step={1000}
                      value={salaryMin}
                      onChange={(event) => setSalaryMin(event.target.value)}
                      disabled={salaryNegotiable}
                      placeholder="Minimum, e.g. 25000"
                      aria-label="Minimum salary per month"
                      className={`${INPUT_CLASS} pl-7 disabled:bg-slate-50 disabled:text-slate-400`}
                    />
                  </div>
                  {errors.salaryMin && (
                    <p className="mt-1 text-xs text-rose-600">{errors.salaryMin}</p>
                  )}
                </div>
                <div>
                  <div className="relative">
                    <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-slate-400">
                      ₹
                    </span>
                    <input
                      id="career-job-salary-max"
                      type="number"
                      min={0}
                      step={1000}
                      value={salaryMax}
                      onChange={(event) => setSalaryMax(event.target.value)}
                      disabled={salaryNegotiable}
                      placeholder="Maximum, e.g. 40000"
                      aria-label="Maximum salary per month"
                      className={`${INPUT_CLASS} pl-7 disabled:bg-slate-50 disabled:text-slate-400`}
                    />
                  </div>
                  {errors.salaryMax && (
                    <p className="mt-1 text-xs text-rose-600">{errors.salaryMax}</p>
                  )}
                </div>
              </div>
              <label className="mt-2.5 inline-flex items-center gap-2 text-xs font-medium text-slate-600">
                <input
                  type="checkbox"
                  checked={salaryNegotiable}
                  onChange={(event) => setSalaryNegotiable(event.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 accent-[rgb(6,106,156)]"
                />
                Negotiable — depends on current salary, experience and qualification
              </label>
              <p className="mt-1 text-[11px] text-slate-400">
                Fill min / max for a fixed range. Tick the box when the salary is decided per
                candidate. Leave both empty if salary is not decided yet.
              </p>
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
