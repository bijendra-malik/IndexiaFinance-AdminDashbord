import type { ReactNode } from "react";
import { ChevronLeft, ChevronRight, type LucideIcon } from "lucide-react";

/*
==========================================
Small shared pieces of the eligibility page

The card surface, the anchored dropdown, the table footer and its pager are
used in more than one block — they live here instead of being repeated.
==========================================
*/

/* Soft card border + hairline shadow — the same surface everywhere on the page. */
export const CARD =
  "rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]";

const PAGE_LIMITS = [10, 20, 50, 100];

/** Card shell with a hairline header. */
export const Card = ({
  title,
  className = "",
  bodyClassName = "min-h-0 flex-1 p-4",
  children,
}: {
  title: string;
  className?: string;
  bodyClassName?: string;
  children: ReactNode;
}) => (
  <section className={`flex flex-col overflow-hidden ${CARD} ${className}`}>
    <div className="border-b border-slate-100 px-4 py-3">
      <h2 className="text-[13.5px] font-semibold tracking-tight text-slate-800">{title}</h2>
    </div>
    <div className={bodyClassName}>{children}</div>
  </section>
);

/** Empty state used by the product grid and the table's two views. */
export const EmptyState = ({
  icon: Icon,
  title,
  body,
  action,
}: {
  icon: LucideIcon;
  title: string;
  body: string;
  action?: ReactNode;
}) => (
  <div className="flex flex-col items-center gap-2 px-5 py-12 text-center">
    <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
      <Icon size={22} />
    </span>
    <p className="text-sm font-semibold text-slate-700">{title}</p>
    <p className="max-w-sm text-xs leading-relaxed text-slate-400">{body}</p>
    {action}
  </div>
);

/** Anchored dropdown: a click-away overlay plus the panel itself. */
export const Popover = ({
  open,
  onClose,
  className,
  children,
}: {
  open: boolean;
  onClose: () => void;
  className: string;
  children: ReactNode;
}) =>
  open ? (
    <>
      <div className="fixed inset-0 z-20" onClick={onClose} />
      <div
        className={`absolute top-full z-30 mt-1.5 rounded-xl border border-slate-200 bg-white shadow-lg ${className}`}
      >
        {children}
      </div>
    </>
  ) : null;

/** Pager: Prev, a window of 5 page numbers, Next. */
const PageNav = ({
  page,
  pages,
  onChange,
}: {
  page: number;
  pages: number;
  onChange: (next: number) => void;
}) => {
  const start = Math.max(1, Math.min(page - 2, pages - 4));
  const numbers = Array.from({ length: Math.min(5, pages) }, (_, index) => start + index);

  const base =
    "inline-flex h-7 min-w-7 items-center justify-center rounded-md border px-2 text-[11.5px] font-semibold transition";

  return (
    <div className="flex items-center gap-1">
      <button
        type="button"
        onClick={() => onChange(Math.max(1, page - 1))}
        disabled={page <= 1}
        className={`${base} gap-0.5 border-slate-200 bg-white px-1.5 text-slate-600 hover:bg-slate-50 disabled:opacity-40`}
      >
        <ChevronLeft size={11} /> Prev
      </button>
      {numbers.map((number) => (
        <button
          key={number}
          type="button"
          onClick={() => onChange(number)}
          aria-current={number === page ? "page" : undefined}
          className={`${base} ${
            number === page
              ? "border-slate-900 bg-slate-900 text-white"
              : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
          }`}
        >
          {number}
        </button>
      ))}
      <button
        type="button"
        onClick={() => onChange(Math.min(pages, page + 1))}
        disabled={page >= pages}
        className={`${base} gap-0.5 border-slate-200 bg-white px-1.5 text-slate-600 hover:bg-slate-50 disabled:opacity-40`}
      >
        Next <ChevronRight size={11} />
      </button>
    </div>
  );
};

/** Table footer: "Showing …" plus the pager and the rows-per-page select. */
export const TableFooter = ({
  summary,
  page,
  pages,
  onPage,
  perPage,
  onPerPage,
}: {
  summary: string;
  page: number;
  pages: number;
  onPage: (next: number) => void;
  perPage: number;
  onPerPage: (next: number) => void;
}) => (
  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-4 py-2.5 text-[11.5px] text-slate-500">
    <span>{summary}</span>
    <div className="flex items-center gap-3">
      <PageNav page={page} pages={pages} onChange={onPage} />
      <select
        value={perPage}
        onChange={(event) => onPerPage(Number(event.target.value))}
        aria-label="Rows per page"
        className="h-7 rounded-md border border-slate-200 bg-white px-1.5 text-[11.5px] font-medium text-slate-600 outline-none focus:border-emerald-400"
      >
        {PAGE_LIMITS.map((size) => (
          <option key={size} value={size}>
            {size} / page
          </option>
        ))}
      </select>
    </div>
  </div>
);
