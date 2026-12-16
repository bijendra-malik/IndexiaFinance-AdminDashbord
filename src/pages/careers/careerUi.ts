import type { CareerApplicationStatus, CareerJobStatus } from "../../api/careers";

/*
==========================================
Careers UI helpers — shared by the jobs and applications pages.

Status labels, badge colours and small formatters live here so both pages
show the same words and colours.
==========================================
*/

export const BRAND = "linear-gradient(135deg, rgb(6,106,156), rgb(38,174,144))";

/** Readable salary line for a job. Empty when the job has no salary info. */
export const salaryLabel = (job: {
  salaryMin: number | null;
  salaryMax: number | null;
  salaryNegotiable: boolean;
}): string => {
  if (job.salaryNegotiable) return "Depends on experience & qualification";
  const money = (value: number) => `₹${value.toLocaleString("en-IN")}`;
  if (job.salaryMin !== null && job.salaryMax !== null) {
    return `${money(job.salaryMin)} – ${money(job.salaryMax)} / month`;
  }
  if (job.salaryMin !== null) return `From ${money(job.salaryMin)} / month`;
  if (job.salaryMax !== null) return `Up to ${money(job.salaryMax)} / month`;
  return "";
};

export const JOB_STATUS_META: Record<CareerJobStatus, { label: string; badge: string }> = {
  draft: { label: "Draft", badge: "bg-slate-100 text-slate-600 ring-slate-200" },
  published: { label: "Published", badge: "bg-emerald-50 text-emerald-700 ring-emerald-200" },
  closed: { label: "Closed", badge: "bg-amber-50 text-amber-800 ring-amber-200" },
  archived: { label: "Archived", badge: "bg-slate-100 text-slate-500 ring-slate-200" },
};

export const APPLICATION_STATUS_META: Record<
  CareerApplicationStatus,
  { label: string; badge: string }
> = {
  new: { label: "New", badge: "bg-sky-50 text-sky-700 ring-sky-200" },
  reviewing: { label: "Reviewing", badge: "bg-indigo-50 text-indigo-700 ring-indigo-200" },
  shortlisted: { label: "Shortlisted", badge: "bg-violet-50 text-violet-700 ring-violet-200" },
  interview: { label: "Interview", badge: "bg-amber-50 text-amber-800 ring-amber-200" },
  rejected: { label: "Rejected", badge: "bg-rose-50 text-rose-700 ring-rose-200" },
  hired: { label: "Hired", badge: "bg-emerald-50 text-emerald-700 ring-emerald-200" },
};

export const dateTime = (value?: string | null): string => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

export const dateOnly = (value?: string | null): string => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

export const fileSize = (bytes?: number | null): string => {
  if (!bytes || bytes <= 0) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

export const initialsOf = (name: string): string =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("") || "?";
