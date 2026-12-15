import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Search } from "lucide-react";
import type { AdminActivityUpdate } from "../../../api/dashboard";
import {
  STATUS,
  adminLabel,
  applicationDetailPath,
  asBucket,
  formatDateTime,
  roleLabel,
  shortDateTime,
} from "../dashboardUtils";
import {
  EMPTY,
  PAGE_SIZE,
  Pagination,
  StatusPill,
  THEAD,
  initialsOf,
  parseStatusChange,
  roleTone,
} from "./tableUi";

/* Update type filter, business order. */
type UpdateFilter = "All" | "Decisions" | "Recommendations" | "Notes";
const UPDATE_FILTERS: UpdateFilter[] = ["All", "Decisions", "Recommendations", "Notes"];

const updateKindOf = (update: AdminActivityUpdate): Exclude<UpdateFilter, "All"> =>
  update.kind === "status" ? "Decisions" : update.suggestedStatus ? "Recommendations" : "Notes";

/** One row per admin note, status recommendation or final status change. */
export const AdminUpdatesTable = ({ updates }: { updates: AdminActivityUpdate[] }) => {
  const [filter, setFilter] = useState<UpdateFilter>("All");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);

  /* Naya filter ya search page 1 se shuru hona chahiye. */
  useEffect(() => setPage(1), [filter, query]);

  const counts = useMemo(
    () =>
      updates.reduce<Record<string, number>>((totals, update) => {
        const kind = updateKindOf(update);
        totals[kind] = (totals[kind] ?? 0) + 1;
        return totals;
      }, {}),
    [updates]
  );

  const search = query.trim().toLowerCase();
  const visible = useMemo(
    () =>
      updates.filter((update) => {
        if (filter !== "All" && updateKindOf(update) !== filter) return false;
        if (!search) return true;
        return [
          update.fullName,
          update.applicationNo,
          update.label,
          update.text,
          adminLabel(update.addedByName),
        ].some((value) => String(value ?? "").toLowerCase().includes(search));
      }),
    [updates, filter, search]
  );

  if (updates.length === 0) {
    return <p className={EMPTY}>No admin updates yet.</p>;
  }

  const pageCount = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
  const current = Math.min(page, pageCount);
  const pageRows = visible.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);

  return (
    <div>
      {/* ── Toolbar: type filter + search ── */}
      <div className="flex flex-col gap-2.5 border-b border-slate-100 px-4 py-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="scrollbar-hidden -mx-1 flex items-center gap-1.5 overflow-x-auto px-1">
          {UPDATE_FILTERS.map((key) => {
            const active = filter === key;
            const count = key === "All" ? updates.length : counts[key] ?? 0;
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
            placeholder="Search admin, applicant or note"
            className="h-9 w-full rounded-xl border border-slate-200 bg-white pl-8 pr-3 text-xs text-slate-700 placeholder:text-slate-400 focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-100"
          />
        </label>
      </div>

      {visible.length === 0 ? (
        <p className={EMPTY}>No updates match this filter.</p>
      ) : (
        <>
          {/* ── Desktop table ── */}
          <div className="hidden xl:block">
            <table className="w-full table-fixed text-sm" aria-label="Recent admin updates">
              <thead>
                <tr className={THEAD}>
                  <th scope="col" className="w-[19%] px-3 py-2.5">Admin</th>
                  <th scope="col" className="w-[22%] px-3 py-2.5">Application</th>
                  <th scope="col" className="w-[18%] px-3 py-2.5">Update</th>
                  <th scope="col" className="w-[12%] px-3 py-2.5" title="The application's status now">
                    Current status
                  </th>
                  <th scope="col" className="w-[14%] px-3 py-2.5 text-right">When</th>
                  <th scope="col" className="w-[15%] px-3 py-2.5 text-right" aria-label="Application link" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pageRows.map((update) => {
                  const detailPath = applicationDetailPath(update.slug, update.applicationId);
                  const suggestion = update.suggestedStatus;
                  const isDecision = update.kind === "status";
                  const adminName = adminLabel(update.addedByName);
                  const role = roleLabel(update.addedByRole);
                  /* "Super Admin" ke neeche dobara "Super admin" chip nahi chahiye. */
                  const showRole =
                    Boolean(role) &&
                    role.toLowerCase() !== adminName.toLowerCase() &&
                    !adminName.toLowerCase().startsWith(role.toLowerCase());
                  const text = (update.text ?? "").trim();
                  const transition = isDecision ? parseStatusChange(text) : null;
                  /* Backend "Recommended Approved" bhejta hai — chip wahi keh raha hai. */
                  const repeatsSuggestion =
                    !isDecision &&
                    Boolean(suggestion) &&
                    text.toLowerCase() === `recommended ${suggestion}`.toLowerCase();
                  const note = transition ? transition.note : repeatsSuggestion ? "" : text;

                  return (
                    <tr key={update._id} className="align-top transition-colors hover:bg-slate-50/80">
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-2.5">
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[10px] font-bold text-slate-600">
                            {initialsOf(adminName)}
                          </span>
                          <span className="min-w-0">
                            <span className="block max-w-[12rem] truncate text-xs font-semibold text-slate-800">
                              {adminName}
                            </span>
                            {update.addedByName?.includes("@") && (
                              <span
                                className="block max-w-[12rem] truncate text-[10px] text-slate-400"
                                title={update.addedByName}
                              >
                                {update.addedByName}
                              </span>
                            )}
                            {showRole && (
                              <span
                                className={`mt-1 inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${roleTone(role)}`}
                              >
                                {role}
                              </span>
                            )}
                          </span>
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        {detailPath ? (
                          <Link
                            to={detailPath}
                            className="font-semibold text-slate-800 hover:text-[rgb(6,106,156)] hover:underline"
                          >
                            {update.fullName || "—"}
                          </Link>
                        ) : (
                          <span className="font-semibold text-slate-800">{update.fullName || "—"}</span>
                        )}
                        <span className="mt-0.5 block text-[11px] text-slate-400">
                          <span className="font-mono">
                            {update.applicationNo || update.applicationId.slice(-8).toUpperCase()}
                          </span>{" · "}
                          {update.label}
                        </span>
                      </td>
                      <td className="px-3 py-3">
                        <span
                          className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                            isDecision
                              ? "bg-slate-800 text-white"
                              : suggestion
                                ? STATUS[asBucket(suggestion)].bg + " " + STATUS[asBucket(suggestion)].text
                                : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {isDecision
                            ? "Status changed"
                            : suggestion
                              ? `Recommends ${suggestion}`
                              : "Note"}
                        </span>

                        {transition ? (
                          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                            <StatusPill status={transition.from} small />
                            <ArrowRight size={12} className="shrink-0 text-slate-400" />
                            <StatusPill status={transition.to} small />
                          </div>
                        ) : null}
                        {transition?.note && (
                          <p className="mt-1.5 line-clamp-2 whitespace-pre-wrap break-words text-xs text-slate-500">
                            {transition.note}
                          </p>
                        )}
                        {!transition && note && (
                          <p className="mt-1.5 line-clamp-2 break-words text-slate-700">{note}</p>
                        )}
                        {!transition && !note && (
                          <p className="mt-1.5 text-slate-300">—</p>
                        )}
                      </td>
                      <td className="px-3 py-3">
                        <StatusPill status={update.loanStatus} />
                      </td>
                      <td
                        className="whitespace-nowrap px-3 py-3 text-right text-xs text-slate-500"
                        title={formatDateTime(update.addedAt)}
                      >
                        {shortDateTime(update.addedAt)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-right">
                        {detailPath ? (
                          <Link
                            to={detailPath}
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-700 hover:underline"
                          >
                            View details <ArrowRight size={11} />
                          </Link>
                        ) : (
                          <span className="text-[11px] text-slate-300">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* ── Mobile cards ── */}
          <ul className="divide-y divide-slate-100 xl:hidden">
            {pageRows.map((update) => {
              const adminName = adminLabel(update.addedByName);
              const suggestion = update.suggestedStatus;
              const text = (update.text ?? "").trim();
              const transition = update.kind === "status" ? parseStatusChange(text) : null;
              const repeatsSuggestion =
                suggestion && text.toLowerCase() === `recommended ${suggestion}`.toLowerCase();
              const note = transition ? transition.note : repeatsSuggestion ? "" : text;
              const detailPath = applicationDetailPath(update.slug, update.applicationId);
              const card = (
                <>
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[10px] font-bold text-slate-600">
                    {initialsOf(adminName)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2">
                      <span className="truncate text-[13px] font-semibold text-slate-800">
                        {update.fullName || "—"}
                      </span>
                      <span className="shrink-0 text-[11px] text-slate-400">
                        {shortDateTime(update.addedAt)}
                      </span>
                    </span>
                    <span className="mt-0.5 block text-[11px] text-slate-500">
                      {adminName} · {update.label}
                    </span>
                    <span className="mt-1 flex flex-wrap items-center gap-1.5">
                      <StatusPill status={update.loanStatus} small />
                      {note && (
                        <span className="line-clamp-1 text-[11px] text-slate-500">{note}</span>
                      )}
                    </span>
                  </span>
                </>
              );
              return (
                <li key={update._id}>
                  {detailPath ? (
                    <Link
                      to={detailPath}
                      className="flex w-full items-start gap-3 px-4 py-3 transition-colors hover:bg-slate-50/80"
                    >
                      {card}
                    </Link>
                  ) : (
                    <div className="flex w-full items-start gap-3 px-4 py-3">{card}</div>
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
