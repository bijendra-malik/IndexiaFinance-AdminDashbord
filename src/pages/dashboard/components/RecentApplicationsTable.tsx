import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Search } from "lucide-react";
import type { RecentApplication } from "../../../api/dashboard";
import {
  BRAND,
  STATUS,
  amountOf,
  applicationDetailPath,
  asBucket,
  formatCurrency,
  formatDate,
  formatDateTime,
  shortDate,
  type Bucket,
} from "../dashboardUtils";
import { initialsOf } from "../../../utils/auditFormat";
import { EMPTY, PAGE_SIZE, Pagination, StatusPill, THEAD } from "./tableUi";

/* Filter chips, in business order. */
type AppFilter = "All" | Bucket;
const APP_FILTERS: AppFilter[] = ["All", "Submitted", "Pending", "Approved", "Rejected"];

/**
 * Recent applications, one row per application.
 *
 * Ek hi panel me three tools: status filter, search aur a count footer.
 * Desktop par table, chhoti screen par card list — is liye mobile par
 * horizontal scroll nahi karna padta. Amount aur date right me hain,
 * taaki numbers column me line up rahen.
 */
export const RecentApplicationsTable = ({
  applications,
}: {
  applications: RecentApplication[];
}) => {
  const [filter, setFilter] = useState<AppFilter>("All");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);

  /* Naya filter ya search page 1 se shuru hona chahiye. */
  useEffect(() => setPage(1), [filter, query]);

  const counts = useMemo(
    () =>
      applications.reduce<Record<string, number>>((totals, application) => {
        const bucket = asBucket(application.status);
        totals[bucket] = (totals[bucket] ?? 0) + 1;
        return totals;
      }, {}),
    [applications]
  );

  const search = query.trim().toLowerCase();
  const visible = useMemo(
    () =>
      applications.filter((application) => {
        if (filter !== "All" && asBucket(application.status) !== filter) return false;
        if (!search) return true;
        return [application.fullName, application.label, application.mobile].some((value) =>
          String(value ?? "").toLowerCase().includes(search)
        );
      }),
    [applications, filter, search]
  );

  if (applications.length === 0) {
    return <p className={EMPTY}>No applications yet.</p>;
  }

  const filters: AppFilter[] = counts.Other
    ? [...APP_FILTERS, "Other"]
    : APP_FILTERS;
  const pageCount = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
  const current = Math.min(page, pageCount);
  const pageRows = visible.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);

  return (
    <div>
      {/* ── Toolbar: status filter + search ── */}
      <div className="flex flex-col gap-2.5 border-b border-slate-100 px-4 py-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="scrollbar-hidden -mx-1 flex items-center gap-1.5 overflow-x-auto px-1">
          {filters.map((key) => {
            const active = filter === key;
            const count = key === "All" ? applications.length : counts[key] ?? 0;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                aria-pressed={active}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-semibold transition ${
                  active
                    ? "bg-slate-900 text-white shadow-sm"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {key !== "All" && (
                  <span
                    aria-hidden="true"
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ background: STATUS[key as Bucket].hex }}
                  />
                )}
                {key}
                <span
                  className={`rounded-full px-1.5 text-[10px] tabular-nums ${
                    active ? "bg-white/20 text-white" : "bg-white text-slate-500"
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <label className="relative block w-full lg:w-64">
          <Search
            size={13}
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search name, product or mobile"
            className="h-9 w-full rounded-xl border border-slate-200 bg-white pl-8 pr-3 text-xs text-slate-700 placeholder:text-slate-400 focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-100"
          />
        </label>
      </div>

      {visible.length === 0 ? (
        <p className={EMPTY}>No applications match this filter.</p>
      ) : (
        <>
          {/* ── Desktop table ── */}
          <div className="hidden xl:block">
            <table className="w-full table-fixed text-sm" aria-label="Recent loan applications">
              <thead>
                <tr className={THEAD}>
                  <th scope="col" className="w-[27%] px-4 py-2.5">Applicant</th>
                  <th scope="col" className="w-[17%] px-3 py-2.5">Loan Type</th>
                  <th scope="col" className="w-[19%] px-3 py-2.5 text-right">Amount</th>
                  <th scope="col" className="w-[15%] px-3 py-2.5">Status</th>
                  <th scope="col" className="w-[11%] px-3 py-2.5">Updates</th>
                  <th scope="col" className="w-[11%] px-4 py-2.5 text-right">Applied</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pageRows.map((application) => {
                  const detailPath = applicationDetailPath(application.slug, application._id);
                  const updatesCount = application.adminUpdatesCount ?? 0;
                  const updateTitle = application.lastUpdateAt
                    ? "Last update: " + formatDateTime(application.lastUpdateAt)
                    : undefined;
                  const applicant = (
                    <>
                      <span
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white shadow-sm"
                        style={{ background: BRAND.gradient }}
                      >
                        {initialsOf(application.fullName)}
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate font-semibold text-slate-800 transition group-hover:text-[rgb(6,106,156)] group-hover:underline">
                          {application.fullName ?? "—"}
                        </span>
                        {application.mobile && (
                          <span className="block font-mono text-[10px] text-slate-400">
                            {application.mobile}
                          </span>
                        )}
                      </span>
                    </>
                  );
                  return (
                    // `_id` alone is a unique key — the old slug-based key produced
                    // duplicate-key warnings when the payload had no slug.
                    <tr key={application._id} className="group transition-colors hover:bg-slate-50/80">
                      <td className="px-5 py-3">
                        {detailPath ? (
                          <Link
                            to={detailPath}
                            className="group flex items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300"
                          >
                            {applicant}
                          </Link>
                        ) : (
                          <span className="flex items-center gap-2.5">{applicant}</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-600">{application.label}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-right font-semibold tabular-nums text-slate-800">
                        {amountOf(application) === null ? "—" : formatCurrency(amountOf(application)!)}
                      </td>
                      <td className="px-4 py-3">
                        <StatusPill status={application.status} />
                      </td>
                      <td className="px-4 py-3">
                        {updatesCount > 0 ? (
                          <span
                            className="inline-flex items-center whitespace-nowrap rounded-full bg-[rgba(6,106,156,0.08)] px-2.5 py-1 text-[11px] font-semibold text-[rgb(6,106,156)]"
                            title={updateTitle}
                          >
                            {updatesCount} {updatesCount === 1 ? "update" : "updates"}
                          </span>
                        ) : (
                          <span className="text-slate-300">—</span>
                        )}
                      </td>
                      <td
                        className="whitespace-nowrap px-5 py-3 text-right text-xs text-slate-500"
                        title={formatDate(application.createdAt)}
                      >
                        {shortDate(application.createdAt)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* ── Mobile cards ── */}
          <ul className="divide-y divide-slate-100 xl:hidden">
            {pageRows.map((application) => {
              const detailPath = applicationDetailPath(application.slug, application._id);
              const card = (
                <>
                  <span
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white shadow-sm"
                    style={{ background: BRAND.gradient }}
                  >
                    {initialsOf(application.fullName)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-semibold text-slate-800">
                      {application.fullName ?? "—"}
                    </span>
                    <span className="mt-1 flex flex-wrap items-center gap-1.5">
                      <span className="truncate text-[11px] text-slate-500">{application.label}</span>
                      <StatusPill status={application.status} small />
                    </span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="block whitespace-nowrap text-[13px] font-semibold tabular-nums text-slate-800">
                      {amountOf(application) === null ? "—" : formatCurrency(amountOf(application)!)}
                    </span>
                    <span
                      className="mt-0.5 block text-[11px] text-slate-400"
                      title={formatDate(application.createdAt)}
                    >
                      {shortDate(application.createdAt)}
                    </span>
                  </span>
                </>
              );
              return (
                <li key={application._id} className="group transition-colors hover:bg-slate-50/80">
                  {detailPath ? (
                    <Link to={detailPath} className="flex items-center gap-3 px-4 py-3">
                      {card}
                    </Link>
                  ) : (
                    <span className="flex items-center gap-3 px-4 py-3">{card}</span>
                  )}
                </li>
              );
            })}
          </ul>
        </>
      )}

      {visible.length > 0 && (
        <Pagination
          page={current}
          pageCount={pageCount}
          from={(current - 1) * PAGE_SIZE + 1}
          to={Math.min(current * PAGE_SIZE, visible.length)}
          total={visible.length}
          onPage={setPage}
        />
      )}
    </div>
  );
};
