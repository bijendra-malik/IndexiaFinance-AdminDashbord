import axiosInstance from "./axiosInstance";

/*
==========================================
Careers admin API — /api/admin/careers

Jobs, applications, internal notes and resume download. Every endpoint needs
the `careers.manage` permission. The axios base URL already ends with
/api/admin, so paths here start with "/careers".
==========================================
*/

export const CAREER_JOB_STATUSES = ["draft", "published", "closed", "archived"] as const;
export type CareerJobStatus = (typeof CAREER_JOB_STATUSES)[number];
export type CareerJobStatusFilter = CareerJobStatus | "all";

export const EMPLOYMENT_TYPES = ["Full-time", "Part-time", "Contract", "Internship"] as const;
export type EmploymentType = (typeof EMPLOYMENT_TYPES)[number];

export const WORK_MODES = ["Work from Office", "Work from Home", "Hybrid"] as const;

/** Same options as the website apply form. */
export const EXPERIENCE_LEVELS = [
  "Fresher",
  "Less than 1 year",
  "1-2 years",
  "2-5 years",
  "5+ years",
] as const;

export const GENDER_PREFERENCES = ["Male", "Female", "Any", "Other"] as const;

/** Candidate gender values the backend accepts on apply and on list filters. */
export const APPLICATION_GENDERS = ["Male", "Female", "Prefer not to say"] as const;

export const GENDER_PREFERENCE_LABELS: Record<string, string> = {
  Any: "Both",
  Male: "Male",
  Female: "Female",
  Other: "Other",
};

/** Label ("Both", "Male", ...) back to the value the API accepts ("Any", "Male", ...). */
export const genderPreferenceValue = (label?: string | null): string =>
  GENDER_PREFERENCES.find((value) => GENDER_PREFERENCE_LABELS[value] === label) ?? "";

export const APPLICATION_STATUSES = [
  "new",
  "reviewing",
  "shortlisted",
  "interview",
  "rejected",
  "hired",
] as const;
export type CareerApplicationStatus = (typeof APPLICATION_STATUSES)[number];
export type CareerApplicationStatusFilter = CareerApplicationStatus | "all";

/** Backend transition map — the UI only offers statuses the API will accept. */
export const APPLICATION_TRANSITIONS: Record<
  CareerApplicationStatus,
  CareerApplicationStatus[]
> = {
  new: ["reviewing", "shortlisted", "rejected"],
  reviewing: ["shortlisted", "interview", "rejected"],
  shortlisted: ["interview", "hired", "rejected"],
  interview: ["shortlisted", "hired", "rejected"],
  rejected: ["reviewing"],
  hired: [],
};

export interface CareerJob {
  id: string;
  title: string;
  applyUrl: string;
  department: string;
  location: string;
  employmentType: string;
  workMode: string;
  workingDays: string;
  workTiming: string;
  experience: string;
  salaryMin: number | null;
  salaryMax: number | null;
  salaryNegotiable: boolean;
  salaryLabel: string;
  educationQualification: string;
  genderPreferenceLabel: string;
  description: string;
  requirements: string[];
  skills: string[];
  publishedAt: string | null;
  createdAt: string | null;
  updatedAt: string | null;
  status: CareerJobStatus;
  sortOrder: number;
}

/** Fields sent on create and update. Status has its own endpoint on update. */
export interface CareerJobPayload {
  title: string;
  department: string;
  location: string;
  employmentType: string;
  workMode: string;
  workingDays: string;
  workTiming: string;
  experience?: string;
  salaryMin?: number | null;
  salaryMax?: number | null;
  salaryNegotiable?: boolean;
  educationQualification?: string;
  genderPreference: string;
  description: string;
  requirements: string[];
  skills: string[];
  sortOrder: number;
}

export interface CareerResume {
  originalName: string;
  extension: string;
  size: number;
  uploadedAt: string | null;
}

export interface CareerLastEmail {
  type: string;
  status: "sending" | "sent" | "failed";
  to: string;
  at: string | null;
  error: string;
}

export interface CareerApplication {
  id: string;
  jobTitleSnapshot: string;
  jobType: string;
  jobDepartment: string;
  jobLocation: string;
  fullName: string;
  email: string;
  phone: string;
  gender: string | null;
  experience: string;
  about: string;
  resume: CareerResume | null;
  status: CareerApplicationStatus;
  createdAt: string | null;
  lastEmail: CareerLastEmail | null;
}

export interface CareerInternalNote {
  note: string;
  addedByName: string;
  addedAt: string | null;
}

export interface CareerStatusHistoryEntry {
  oldStatus: CareerApplicationStatus;
  newStatus: CareerApplicationStatus;
  changedByName: string;
  changedAt: string | null;
  interviewDate: string;
  interviewTime: string;
}

export interface CareerApplicationDetail extends CareerApplication {
  internalNotes: CareerInternalNote[];
  statusHistory: CareerStatusHistoryEntry[];
}

export interface CareerJobApplicationCount {
  /** Job id, or "open" when the application has no job. */
  jobId: string;
  title: string;
  count: number;
}

export interface CareerApplicationSummary {
  total: number;
  byStatus: Record<CareerApplicationStatus, number>;
  byJob: CareerJobApplicationCount[];
}

export interface CareerListResult<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface CareerJobFilters {
  status?: CareerJobStatusFilter;
  search?: string;
  employmentType?: string;
  sortBy?: "sortOrder" | "createdAt";
  order?: "asc" | "desc";
  page?: number;
  limit?: number;
}

export interface CareerApplicationFilters {
  status?: CareerApplicationStatusFilter;
  /** A job id, "open" (no job) or "all". */
  jobId?: string;
  /** A gender value, or "all". */
  gender?: string;
  /** YYYY-MM-DD, inclusive. */
  fromDate?: string;
  /** YYYY-MM-DD, inclusive. */
  toDate?: string;
  search?: string;
  order?: "asc" | "desc";
  page?: number;
  limit?: number;
}

// ── Response parsers ─────────────────────────────────────────────────────────

const recordOf = (value: unknown): Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};

const asText = (value: unknown): string =>
  typeof value === "string" ? value : typeof value === "number" ? String(value) : "";

const asNullableText = (value: unknown): string | null => {
  const text = asText(value);
  return text ? text : null;
};

const asNumber = (value: unknown): number =>
  typeof value === "number" && Number.isFinite(value) ? value : 0;

const asNullableNumber = (value: unknown): number | null =>
  typeof value === "number" && Number.isFinite(value) ? value : null;

const asStringList = (value: unknown): string[] =>
  Array.isArray(value) ? value.map(asText).filter(Boolean) : [];

const asJobStatus = (value: unknown): CareerJobStatus =>
  CAREER_JOB_STATUSES.find((status) => status === value) ?? "draft";

const asApplicationStatus = (value: unknown): CareerApplicationStatus =>
  APPLICATION_STATUSES.find((status) => status === value) ?? "new";

const toJob = (value: unknown): CareerJob => {
  const item = recordOf(value);
  return {
    id: asText(item.id ?? item._id),
    title: asText(item.title),
    applyUrl: asText(item.applyUrl),
    department: asText(item.department),
    location: asText(item.location),
    employmentType: asText(item.employmentType) || "Full-time",
    workMode: asText(item.workMode) || "Work from Office",
    workingDays: asText(item.workingDays) || "6 Days",
    workTiming: asText(item.workTiming) || "09:30 AM to 06:30 PM",
    experience: asText(item.experience),
    salaryMin: asNullableNumber(item.salaryMin),
    salaryMax: asNullableNumber(item.salaryMax),
    salaryNegotiable: item.salaryNegotiable === true,
    salaryLabel: asText(item.salaryLabel),
    educationQualification: asText(item.educationQualification),
    genderPreferenceLabel: asText(item.genderPreferenceLabel),
    description: asText(item.description),
    requirements: asStringList(item.requirements),
    skills: asStringList(item.skills),
    publishedAt: asNullableText(item.publishedAt),
    createdAt: asNullableText(item.createdAt),
    updatedAt: asNullableText(item.updatedAt),
    status: asJobStatus(item.status),
    sortOrder: asNumber(item.sortOrder),
  };
};

const toResume = (value: unknown): CareerResume | null => {
  if (value === null || typeof value !== "object") return null;
  const item = recordOf(value);
  const originalName = asText(item.originalName);
  const extension = asText(item.extension);
  if (!originalName && !extension) return null;
  return {
    originalName: originalName || "resume",
    extension,
    size: asNumber(item.size),
    uploadedAt: asNullableText(item.uploadedAt),
  };
};

const toLastEmail = (value: unknown): CareerLastEmail | null => {
  if (value === null || typeof value !== "object") return null;
  const item = recordOf(value);
  const status = asText(item.status);
  if (status !== "sending" && status !== "sent" && status !== "failed") return null;
  return {
    type: asText(item.type),
    status,
    to: asText(item.to),
    at: asNullableText(item.at),
    error: asText(item.error),
  };
};

const toApplication = (value: unknown): CareerApplication => {
  const item = recordOf(value);
  return {
    id: asText(item.id ?? item._id),
    jobTitleSnapshot: asText(item.jobTitleSnapshot) || "Open Application",
    jobType: asText(item.jobEmploymentType),
    jobDepartment: asText(item.jobDepartment),
    jobLocation: asText(item.jobLocation),
    fullName: asText(item.fullName),
    email: asText(item.email),
    phone: asText(item.phone),
    gender: asNullableText(item.gender),
    experience: asText(item.experience),
    about: asText(item.about),
    resume: toResume(item.resume),
    status: asApplicationStatus(item.status),
    createdAt: asNullableText(item.createdAt),
    lastEmail: toLastEmail(item.lastEmail),
  };
};

const toApplicationDetail = (value: unknown): CareerApplicationDetail => {
  const item = recordOf(value);
  const notes = Array.isArray(item.internalNotes) ? item.internalNotes : [];
  const history = Array.isArray(item.statusHistory) ? item.statusHistory : [];
  return {
    ...toApplication(value),
    internalNotes: notes.map((raw) => {
      const note = recordOf(raw);
      return {
        note: asText(note.note),
        addedByName: asText(note.addedByName),
        addedAt: asNullableText(note.addedAt),
      };
    }),
    statusHistory: history.map((raw) => {
      const entry = recordOf(raw);
      return {
        oldStatus: asApplicationStatus(entry.oldStatus),
        newStatus: asApplicationStatus(entry.newStatus),
        changedByName: asText(entry.changedByName),
        changedAt: asNullableText(entry.changedAt),
        interviewDate: asText(entry.interviewDate),
        interviewTime: asText(entry.interviewTime),
      };
    }),
  };
};

const parsePaged = <T>(
  body: Record<string, unknown>,
  map: (value: unknown) => T
): CareerListResult<T> => {
  const pagination = recordOf(body.pagination);
  const items = (Array.isArray(body.data) ? body.data : []).map(map);
  const limit = asNumber(pagination.limit) || 20;
  const total = asNumber(pagination.total) || items.length;
  const page = asNumber(pagination.page) || 1;
  const totalPages = asNumber(pagination.totalPages) || Math.max(1, Math.ceil(total / limit));
  return { items, total, page, limit, totalPages };
};

// ── Jobs ─────────────────────────────────────────────────────────────────────

const cleanJobPayload = (
  payload: CareerJobPayload & { status?: CareerJobStatus }
): Record<string, unknown> => {
  const body: Record<string, unknown> = {
    title: payload.title.trim(),
    department: payload.department.trim(),
    location: payload.location.trim(),
    employmentType: payload.employmentType,
    workMode: payload.workMode,
    workingDays: payload.workingDays.trim(),
    workTiming: payload.workTiming.trim(),
    experience: payload.experience?.trim() ?? "",
    salaryMin: payload.salaryMin ?? null,
    salaryMax: payload.salaryMax ?? null,
    salaryNegotiable: Boolean(payload.salaryNegotiable),
    educationQualification: payload.educationQualification?.trim() ?? "",
    genderPreference: payload.genderPreference,
    description: payload.description.trim(),
    requirements: payload.requirements,
    skills: payload.skills,
    sortOrder: payload.sortOrder,
  };
  if (payload.status) body.status = payload.status;
  return body;
};

export const listCareerJobs = async (
  filters: CareerJobFilters = {}
): Promise<CareerListResult<CareerJob>> => {
  const { data } = await axiosInstance.get<Record<string, unknown>>("/careers/jobs", {
    params: {
      ...(filters.status && filters.status !== "all" ? { status: filters.status } : {}),
      ...(filters.search?.trim() ? { search: filters.search.trim() } : {}),
      ...(filters.employmentType && filters.employmentType !== "all"
        ? { employmentType: filters.employmentType }
        : {}),
      ...(filters.sortBy ? { sortBy: filters.sortBy } : {}),
      ...(filters.order ? { order: filters.order } : {}),
      ...(filters.page ? { page: filters.page } : {}),
      ...(filters.limit ? { limit: filters.limit } : {}),
    },
  });
  return parsePaged(data, toJob);
};

export const createCareerJob = async (
  payload: CareerJobPayload & { status?: CareerJobStatus }
): Promise<CareerJob> => {
  const { data } = await axiosInstance.post<Record<string, unknown>>(
    "/careers/jobs",
    cleanJobPayload(payload)
  );
  return toJob(data.data);
};

export const updateCareerJob = async (
  id: string,
  payload: CareerJobPayload
): Promise<CareerJob> => {
  const { data } = await axiosInstance.patch<Record<string, unknown>>(
    `/careers/jobs/${encodeURIComponent(id)}`,
    cleanJobPayload(payload)
  );
  return toJob(data.data);
};

export const updateCareerJobStatus = async (
  id: string,
  status: CareerJobStatus
): Promise<CareerJob> => {
  const { data } = await axiosInstance.patch<Record<string, unknown>>(
    `/careers/jobs/${encodeURIComponent(id)}/status`,
    { status }
  );
  return toJob(data.data);
};

export const deleteCareerJob = async (id: string): Promise<void> => {
  await axiosInstance.delete(`/careers/jobs/${encodeURIComponent(id)}`);
};

// ── Applications ─────────────────────────────────────────────────────────────

export const listCareerApplications = async (
  filters: CareerApplicationFilters = {}
): Promise<CareerListResult<CareerApplication>> => {
  const { data } = await axiosInstance.get<Record<string, unknown>>("/careers/applications", {
    params: {
      ...(filters.status && filters.status !== "all" ? { status: filters.status } : {}),
      ...(filters.jobId && filters.jobId !== "all" ? { jobId: filters.jobId } : {}),
      ...(filters.gender && filters.gender !== "all" ? { gender: filters.gender } : {}),
      ...(filters.fromDate ? { fromDate: filters.fromDate } : {}),
      ...(filters.toDate ? { toDate: filters.toDate } : {}),
      ...(filters.search?.trim() ? { search: filters.search.trim() } : {}),
      ...(filters.order ? { order: filters.order } : {}),
      ...(filters.page ? { page: filters.page } : {}),
      ...(filters.limit ? { limit: filters.limit } : {}),
    },
  });
  return parsePaged(data, toApplication);
};

export const getCareerApplicationsSummary = async (): Promise<CareerApplicationSummary> => {
  const { data } = await axiosInstance.get<Record<string, unknown>>(
    "/careers/applications/summary"
  );
  const summary = recordOf(data.data);
  const rawByStatus = recordOf(summary.byStatus);
  const byStatus = Object.fromEntries(
    APPLICATION_STATUSES.map((status) => [status, asNumber(rawByStatus[status])])
  ) as Record<CareerApplicationStatus, number>;
  const total =
    asNumber(summary.total) ||
    APPLICATION_STATUSES.reduce((sum, status) => sum + byStatus[status], 0);
  const rawByJob = Array.isArray(summary.byJob) ? summary.byJob : [];
  const byJob = rawByJob
    .map((value) => {
      const item = recordOf(value);
      return {
        jobId: asText(item.jobId) || "open",
        title: asText(item.title) || "Open Application",
        count: asNumber(item.count),
      };
    })
    .filter((item) => item.count > 0);
  return { total, byStatus, byJob };
};

export const deleteCareerApplication = async (id: string): Promise<void> => {
  await axiosInstance.delete(`/careers/applications/${encodeURIComponent(id)}`);
};

export const getCareerApplication = async (id: string): Promise<CareerApplicationDetail> => {
  const { data } = await axiosInstance.get<Record<string, unknown>>(
    `/careers/applications/${encodeURIComponent(id)}`
  );
  return toApplicationDetail(data.data);
};

export const updateCareerApplicationStatus = async (
  id: string,
  status: CareerApplicationStatus,
  interview?: { interviewDate?: string; interviewTime?: string }
): Promise<CareerApplicationDetail> => {
  const { data } = await axiosInstance.patch<Record<string, unknown>>(
    `/careers/applications/${encodeURIComponent(id)}/status`,
    {
      status,
      ...(status === "interview" && interview?.interviewDate
        ? { interviewDate: interview.interviewDate }
        : {}),
      ...(status === "interview" && interview?.interviewTime
        ? { interviewTime: interview.interviewTime }
        : {}),
    }
  );
  return toApplicationDetail(data.data);
};

export const addCareerApplicationNote = async (
  id: string,
  note: string
): Promise<CareerApplicationDetail> => {
  const { data } = await axiosInstance.post<Record<string, unknown>>(
    `/careers/applications/${encodeURIComponent(id)}/notes`,
    { note }
  );
  return toApplicationDetail(data.data);
};

/**
 * Authorized resume download. The token is sent by the axios interceptor; the
 * file arrives as a blob and is saved through a temporary object URL.
 */
export const downloadCareerResume = async (
  id: string,
  fileName?: string
): Promise<void> => {
  let blob: Blob;
  try {
    const response = await axiosInstance.get<Blob>(
      `/careers/applications/${encodeURIComponent(id)}/resume`,
      { responseType: "blob" }
    );
    blob = response.data instanceof Blob ? response.data : new Blob([response.data]);
  } catch (error) {
    /* Error bodies also arrive as a blob when responseType is "blob". */
    const errorData = (error as { response?: { data?: unknown } })?.response?.data;
    if (errorData instanceof Blob) {
      const text = await errorData.text().catch(() => "");
      let message = "";
      try {
        const parsed = JSON.parse(text) as { message?: string };
        if (typeof parsed?.message === "string") message = parsed.message;
      } catch {
        /* not JSON — fall through to the original error */
      }
      if (message) throw new Error(message, { cause: error });
    }
    throw error;
  }

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName?.trim() || `resume-${id}`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
};
