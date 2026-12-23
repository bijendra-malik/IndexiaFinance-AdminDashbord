import type { ReactNode } from "react";
import { STATUS, asBucket, type Bucket } from "../dashboardUtils";
import { avatarGradient, initialsOf } from "../../../utils/auditFormat";

const THEAD =
  "border-y border-slate-100 bg-slate-50/60 text-left text-[11px] font-bold uppercase tracking-wide text-slate-500";
const EMPTY = "px-5 py-8 text-center text-sm italic text-slate-400";

export type ChipTone = "success" | "warning" | "danger" | "info" | "neutral";

const CHIP_TONE_CLASS: Record<ChipTone, string> = {
  success: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  warning: "bg-amber-50 text-amber-700 ring-amber-200",
  danger: "bg-red-50 text-red-700 ring-red-200",
  info: "bg-sky-50 text-sky-700 ring-sky-200",
  neutral: "bg-slate-100 text-slate-600 ring-slate-200",
};

const CHIP_SIZE = {
  xs: "px-2 py-0.5 text-[11px]",
  sm: "px-2 py-0.5 text-[10px]",
  md: "px-2.5 py-1 text-xs",
} as const;

/** Common pill for statuses, kinds and small labels. */
export const Chip = ({
  tone = "neutral",
  size = "xs",
  className = "",
  children,
}: {
  tone?: ChipTone;
  size?: keyof typeof CHIP_SIZE;
  className?: string;
  children: ReactNode;
}) => (
  <span
    className={`inline-flex items-center whitespace-nowrap rounded-full font-semibold ring-1 ${CHIP_SIZE[size]} ${CHIP_TONE_CLASS[tone]} ${className}`}
  >
    {children}
  </span>
);

const BUCKET_TONE: Record<Bucket, ChipTone> = {
  Approved: "success",
  Pending: "warning",
  Rejected: "danger",
  Submitted: "info",
  Other: "neutral",
};

/** Status pill with the shared bucket colour mapping. */
export const StatusChip = ({
  status,
  size = "xs",
  className = "",
}: {
  status?: string;
  size?: keyof typeof CHIP_SIZE;
  className?: string;
}) => (
  <Chip tone={BUCKET_TONE[asBucket(status)]} size={size} className={className}>
    {status || "—"}
  </Chip>
);

/** One status pill for both tables, so colour and dot always match. */
const StatusPill = ({ status, small = false }: { status?: string; small?: boolean }) => {
  const bucket = asBucket(status);
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full font-semibold ${
        small ? "px-2 py-0.5 text-[10px]" : "px-2.5 py-1 text-[11px]"
      } ${STATUS[bucket].bg} ${STATUS[bucket].text}`}
    >
      <span
        aria-hidden="true"
        className="h-1.5 w-1.5 rounded-full"
        style={{ background: STATUS[bucket].hex }}
      />
      {status ?? "—"}
    </span>
  );
};

const AVATAR_SIZES = {
  sm: "h-7 w-7 text-[10px]",
  md: "h-8 w-8 text-[10px]",
  lg: "h-9 w-9 text-[11px]",
} as const;

/** Initials circle used across update rows, tables and supervisor cards. */
export const UserAvatar = ({
  name,
  size = "md",
  gradient = true,
  background,
  className = "",
}: {
  name?: string;
  size?: keyof typeof AVATAR_SIZES;
  gradient?: boolean;
  /** Fixed background instead of the name-based gradient. */
  background?: string;
  className?: string;
}) => (
  <span
    className={`flex shrink-0 items-center justify-center rounded-full font-bold ${AVATAR_SIZES[size]} ${
      gradient || background ? "text-white shadow-sm" : "bg-slate-100 text-slate-600"
    } ${className}`}
    style={background ? { background } : gradient ? { background: avatarGradient(name ?? "") } : undefined}
    aria-hidden="true"
  >
    {initialsOf(name ?? "")}
  </span>
);

const roleTone = (role: string) =>
  /super/i.test(role)
    ? "bg-slate-100 text-slate-700"
    : /sub/i.test(role)
      ? "bg-violet-50 text-violet-700"
      : "bg-sky-50 text-sky-700";

/**
 * "Status changed: Submitted → Pending — note" ko teen hisson me todta hai.
 * Note optional hai, aur em dash ke baad hi aata hai.
 */
const parseStatusChange = (text: string) => {
  const match = text.match(/^Status changed:\s*(.+?)\s*→\s*(.+?)(?:\s+—\s+([\s\S]+))?$/);
  if (!match) return null;
  return {
    from: match[1].trim(),
    to: match[2].trim(),
    note: (match[3] ?? "").trim(),
  };
};

/** Rows per page for both dashboard tables. */
export const PAGE_SIZE = 8;

/* Page numbers around the current page, with … for a long gap. */
const pageNumbers = (page: number, pageCount: number): (number | "…")[] => {
  if (pageCount <= 7) return Array.from({ length: pageCount }, (_, index) => index + 1);
  const wanted = [...new Set([1, pageCount, page - 1, page, page + 1])]
    .filter((value) => value >= 1 && value <= pageCount)
    .sort((a, b) => a - b);
  const out: (number | "…")[] = [];
  wanted.forEach((value, index) => {
    if (index > 0 && value - wanted[index - 1] > 1) out.push("…");
    out.push(value);
  });
  return out;
};

type PaginationProps = {
  page: number;
  pageCount: number;
  from: number;
  to: number;
  total: number;
  onPage: (page: number) => void;
};

/** Footer bar: range, page buttons, previous/next. */
export const Pagination = ({ page, pageCount, from, to, total, onPage }: PaginationProps) => (
  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-4 py-2.5 text-[11px] text-slate-500">
    <span>
      Showing <span className="font-semibold text-slate-700">{from}–{to}</span> of {total}
    </span>
    {pageCount > 1 && (
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => onPage(page - 1)}
          disabled={page <= 1}
          className="h-7 rounded-lg px-2 font-semibold transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
        >
          Prev
        </button>
        {pageNumbers(page, pageCount).map((value, index) =>
          value === "…" ? (
            <span key={`gap-${index}`} className="px-1 text-slate-400">…</span>
          ) : (
            <button
              key={value}
              type="button"
              onClick={() => onPage(value)}
              aria-current={value === page ? "page" : undefined}
              className={`h-7 min-w-7 rounded-lg px-2 font-semibold tabular-nums transition ${
                value === page
                  ? "bg-slate-900 text-white shadow-sm"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              {value}
            </button>
          )
        )}
        <button
          type="button"
          onClick={() => onPage(page + 1)}
          disabled={page >= pageCount}
          className="h-7 rounded-lg px-2 font-semibold transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
        >
          Next
        </button>
      </div>
    )}
  </div>
);

export { THEAD, EMPTY, StatusPill, roleTone, parseStatusChange };
