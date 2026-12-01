/*
==========================================
Team work board — "how much work each employee did"

This used to sit in the middle of the dashboard, even though its question is
the eligibility page's own: which admin did what and who is idle. It lives here
now, below the eligibility checks — so "who ran the check" and "who worked on
it" sit on one page.

One place, one glance:
  employee  -> role, assigned products/modules, active or idle
  work done -> total updates, decisions, recommendations, notes
  what they did -> expand for their latest records + note, opens the record

Data comes from two endpoints:
  /admins    -> the real team (role, loan access, module access, last login)
  /activity  -> which admin wrote what on which record (admins + updates)
A row still shows when an admin has zero work in `/activity` — "who did nothing"
is half the answer to the same question.
==========================================
*/

import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  Clock3,
  Flame,
  Loader2,
  MessageSquare,
  RefreshCw,
  Search,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import {
  getAdminActivity,
  type AdminActivityResult,
  type AdminActivityUpdate,
} from "../../api/adminActivity";
import { listManagedAdmins, type ManagedAdmin } from "../../api/adminUsers";
import { getApiErrorMessage } from "../../utils/apiError";
import { LOAN_TYPES } from "../../constants/loanTypes";
import { adminLabel, avatarGradient, initialsOf, roleLabel } from "../../utils/auditFormat";
import { applicationDetailPath, shortDateTime } from "../dashboard/dashboardUtils";

const BRAND_GRADIENT = "linear-gradient(135deg, rgb(6,106,156), rgb(38,174,144))";

const WINDOWS = [
  { days: 7, label: "7D" },
  { days: 30, label: "30D" },
  { days: 90, label: "90D" },
  { days: 0, label: "All" },
];

/** Work within this many days = active right now. */
const ACTIVE_MS = 7 * 24 * 60 * 60 * 1000;

type SortKey = "work" | "recent" | "name";

interface WorkStats {
  total: number;
  decisions: number;
  recommendations: number;
  notes: number;
  records: number;
  products: { label: string; count: number }[];
  lastAt: string | null;
  recent: AdminActivityUpdate[];
}

const EMPTY_WORK: WorkStats = {
  total: 0,
  decisions: 0,
  recommendations: 0,
  notes: 0,
  records: 0,
  products: [],
  lastAt: null,
  recent: [],
};

type WorkBucket = {
  total: number;
  decisions: number;
  recommendations: number;
  notes: number;
  records: Set<string>;
  products: Map<string, number>;
  lastAt: string | null;
  recent: AdminActivityUpdate[];
};

/**
 * Joins a directory row to an activity row — email is the most reliable key,
 * then ids and names. If an admin has no work, the summary comes back empty
 * (the row still shows, for "who did nothing").
 */
const workFor = (
  employee: ManagedAdmin,
  activityAdmins: AdminActivityResult["admins"],
  workByKey: Map<string, WorkBucket>
): WorkStats => {
  const email = employee.email.trim().toLowerCase();
  const match =
    activityAdmins.find((admin) => admin.email.trim().toLowerCase() === email) ??
    activityAdmins.find((admin) => admin.id && admin.id === employee.id);

  const keys = [match?.id, match?.name, employee.id, employee.name, employee.loginId].filter(
    (key): key is string => Boolean(key)
  );

  for (const key of keys) {
    const found = workByKey.get(key);
    if (!found) continue;
    return {
      total: found.total,
      decisions: found.decisions,
      recommendations: found.recommendations,
      notes: found.notes,
      records: found.records.size,
      products: [...found.products.entries()]
        .map(([label, count]) => ({ label, count }))
        .sort((left, right) => right.count - left.count)
        .slice(0, 3),
      lastAt: found.lastAt,
      recent: found.recent,
    };
  }

  /* The feed has the row but its updates fall outside the 500-row limit — the total is still true. */
  if (match && match.total > 0) return { ...EMPTY_WORK, total: match.total };
  return EMPTY_WORK;
};

/** Customer/franchise rows go to their own record, loans to the application. */
const targetPath = (update: AdminActivityUpdate): string | null => {
  if (update.entity === "customer") {
    return `/customers?customer=${encodeURIComponent(update.entityId || update.applicationId)}`;
  }
  if (update.entity === "franchise") {
    return `/franchises/${update.entityId || update.applicationId}`;
  }
  return applicationDetailPath(update.slug, update.applicationId);
};

const recordLabel = (update: AdminActivityUpdate) =>
  update.entity === "customer"
    ? "Customer"
    : update.entity === "franchise"
      ? "Franchise"
      : update.label || "Loan";

const kindChip = (kind: AdminActivityUpdate["kind"]) => {
  if (kind === "status") {
    return {
      label: "Decision",
      icon: CheckCircle2,
      className: "bg-emerald-50 text-emerald-700 ring-emerald-200",
    };
  }
  if (kind === "recommendation") {
    return {
      label: "Recommendation",
      icon: Clock3,
      className: "bg-amber-50 text-amber-700 ring-amber-200",
    };
  }
  return {
    label: "Note",
    icon: MessageSquare,
    className: "bg-slate-100 text-slate-600 ring-slate-200",
  };
};

/** Assigned scope in one line: products + modules. */
const scopeLabel = (employee: ManagedAdmin): string => {
  if (employee.role === "super_admin") return "All products + modules";

  const loans =
    employee.loanAccess === "all" ? LOAN_TYPES.length : employee.loanAccess.length;
  const modules =
    employee.moduleAccess === "all" ? 2 : (employee.moduleAccess ?? []).length;

  const parts: string[] = [];
  if (loans > 0) {
    const all = employee.loanAccess === "all" ? "All loan products" : `${loans} loan product${loans === 1 ? "" : "s"}`;
    parts.push(all);
  }
  if (modules > 0) {
    parts.push(`Modules: ${modules === 2 ? "Customers + Franchises" : employee.moduleAccess?.[0] === "customers" ? "Customers" : "Franchises"}`);
  }
  return parts.join(" · ") || "Nothing assigned";
};

const StatTile = ({
  label,
  value,
  hint,
  tone,
  icon: Icon,
  tint,
}: {
  label: string;
  value: string | number;
  hint: string;
  tone: string;
  icon: typeof Activity;
  tint: string;
}) => (
  <div className="flex items-start justify-between gap-2.5 rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-3">
    <div className="min-w-0">
      <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">{label}</p>
      <p className={`mt-1 truncate text-lg font-bold leading-none tabular-nums ${tone}`}>
        {value}
      </p>
      <p className="mt-1.5 line-clamp-2 text-[10px] leading-snug text-slate-400">{hint}</p>
    </div>
    <span
      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
      style={{ background: tint }}
    >
      <Icon size={15} className="text-slate-600" />
    </span>
  </div>
);

const TeamWorkBoard = () => {
  const [employees, setEmployees] = useState<ManagedAdmin[]>([]);
  const [activity, setActivity] = useState<AdminActivityResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [days, setDays] = useState(30);
  const [reloadKey, setReloadKey] = useState(0);
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<SortKey>("work");
  const [expanded, setExpanded] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);

    Promise.allSettled([listManagedAdmins(), getAdminActivity({ days, limit: 500 })]).then(
      ([adminsResult, activityResult]) => {
        if (controller.signal.aborted) return;

        const messages: string[] = [];

        if (adminsResult.status === "fulfilled") {
          setEmployees(adminsResult.value.admins);
        } else {
          setEmployees([]);
          messages.push(getApiErrorMessage(adminsResult.reason, "Could not load the team list."));
        }

        if (activityResult.status === "fulfilled") {
          setActivity(activityResult.value);
        } else {
          setActivity(null);
          messages.push(getApiErrorMessage(activityResult.reason, "Could not load team work."));
        }

        setError(messages.join(" "));
        setLoading(false);
      }
    );

    return () => controller.abort();
  }, [days, reloadKey]);

  /* One admin's work summary from all their updates. */
  const workByKey = useMemo(() => {
    const map = new Map<string, WorkBucket>();

    (activity?.updates ?? []).forEach((update) => {
      const key = update.adminId || update.adminName;
      if (!key) return;
      const bucket =
        map.get(key) ??
        {
          total: 0,
          decisions: 0,
          recommendations: 0,
          notes: 0,
          records: new Set<string>(),
          products: new Map<string, number>(),
          lastAt: null,
          recent: [],
        };

      bucket.total += 1;
      if (update.kind === "status") bucket.decisions += 1;
      else if (update.kind === "recommendation") bucket.recommendations += 1;
      else bucket.notes += 1;

      const recordKey = `${update.entity ?? "loan"}:${update.entityId || update.applicationId}`;
      if (update.applicationId || update.entityId) bucket.records.add(recordKey);

      const product = update.entity ? null : update.label || "Loan";
      if (product) bucket.products.set(product, (bucket.products.get(product) ?? 0) + 1);

      if (!bucket.lastAt || new Date(update.addedAt).getTime() > new Date(bucket.lastAt).getTime()) {
        bucket.lastAt = update.addedAt;
      }
      if (bucket.recent.length < 8) bucket.recent.push(update);

      map.set(key, bucket);
    });

    return map;
  }, [activity]);

  const activityAdmins = activity?.admins ?? [];

  const rows = useMemo(() => {
    const needle = search.trim().toLowerCase();
    const withWork = employees.map((employee) => ({
      employee,
      work: workFor(employee, activityAdmins, workByKey),
    }));

    const filtered = needle
      ? withWork.filter(({ employee }) =>
          [employee.name, employee.loginId, employee.email, roleLabel(employee.role)]
            .filter(Boolean)
            .some((value) => value.toLowerCase().includes(needle))
        )
      : withWork;

    return [...filtered].sort((left, right) => {
      if (sort === "name") return adminLabel(left.employee.name).localeCompare(adminLabel(right.employee.name));
      if (sort === "recent") {
        const leftTime = left.work.lastAt ? new Date(left.work.lastAt).getTime() : 0;
        const rightTime = right.work.lastAt ? new Date(right.work.lastAt).getTime() : 0;
        return rightTime - leftTime;
      }
      return right.work.total - left.work.total;
    });
  }, [employees, search, sort, workByKey, activityAdmins]);

  const totalWork = rows.reduce((sum, row) => sum + row.work.total, 0);
  const totalDecisions = rows.reduce((sum, row) => sum + row.work.decisions, 0);
  const idle = rows.filter((row) => row.work.total === 0).length;
  const busiest = rows.find((row) => row.work.total > 0);
  const maxWork = rows.reduce((max, row) => Math.max(max, row.work.total), 0);
  const windowLabel = WINDOWS.find((option) => option.days === days)?.label ?? `${days}D`;
  const windowText = days === 0 ? "all time" : `last ${windowLabel}`;

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
        <div className="min-w-0">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-800">
            <span
              className="flex h-7 w-7 items-center justify-center rounded-lg text-white"
              style={{ background: BRAND_GRADIENT }}
            >
              <Users size={14} />
            </span>
            Team work
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-slate-500">
            Employee-wise work — how many records each person worked on, how many decisions
            they made, and when they were last active.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5">
            {WINDOWS.map((option) => (
              <button
                key={option.days}
                type="button"
                onClick={() => setDays(option.days)}
                aria-pressed={days === option.days}
                className={`rounded-md px-2.5 py-1.5 text-[11px] font-semibold transition ${
                  days === option.days ? "text-white shadow-sm" : "text-slate-500 hover:text-slate-700"
                }`}
                style={days === option.days ? { background: BRAND_GRADIENT } : undefined}
              >
                {option.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setReloadKey((key) => key + 1)}
            disabled={loading}
            aria-label="Refresh team work"
            className="rounded-lg border border-slate-200 p-2 text-slate-500 transition hover:bg-slate-50 hover:text-slate-700 disabled:opacity-50"
          >
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
          </button>
        </div>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-2 gap-2.5 px-5 py-3 lg:grid-cols-4">
        <StatTile
          label="Work items"
          value={totalWork}
          hint={`Logged in ${windowText}`}
          tone="text-slate-800"
          icon={Activity}
          tint="#e0f2fe"
        />
        <StatTile
          label="Decisions"
          value={totalDecisions}
          hint="Final calls recorded by the team"
          tone="text-emerald-700"
          icon={CheckCircle2}
          tint="#ecfdf5"
        />
        <StatTile
          label="Busiest"
          value={busiest ? adminLabel(busiest.employee.name) : "—"}
          hint={busiest ? `${busiest.work.total} work item(s)` : "No work logged yet"}
          tone="text-[rgb(6,106,156)]"
          icon={Flame}
          tint="#fffbeb"
        />
        <StatTile
          label="Idle employees"
          value={idle}
          hint={`No work in ${windowText}`}
          tone={idle > 0 ? "text-amber-600" : "text-slate-800"}
          icon={Clock3}
          tint="#f8fafc"
        />
      </div>

      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 px-5 py-3">
        <div className="relative min-w-[180px] flex-1">
          <Search
            size={14}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search employee, ID or email…"
            aria-label="Search employees"
            className="w-full rounded-lg border border-slate-200 py-2 pl-9 pr-8 text-xs text-slate-700 outline-none transition focus:border-[rgb(6,106,156)] focus:ring-2 focus:ring-[rgba(6,106,156,0.12)]"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-600"
            >
              <X size={12} />
            </button>
          )}
        </div>

        <span className="w-[11rem] shrink-0">
          <select
            value={sort}
            onChange={(event) => setSort(event.target.value as SortKey)}
            aria-label="Sort employees"
            className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-600 outline-none transition focus:border-[rgb(6,106,156)] focus:ring-2 focus:ring-[rgba(6,106,156,0.12)]"
          >
            <option value="work">Most work first</option>
            <option value="recent">Recently active</option>
            <option value="name">Name (A–Z)</option>
          </select>
        </span>

        <span className="ml-auto text-[11px] text-slate-400">
          {rows.length} of {employees.length} employees
        </span>
      </div>

      {/* Rows */}
      {error ? (
        <div className="px-5 py-10 text-center" role="alert">
          <span className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-rose-50 text-rose-500">
            <AlertTriangle size={18} />
          </span>
          <p className="text-sm text-rose-600">{error}</p>
          <button
            type="button"
            onClick={() => setReloadKey((key) => key + 1)}
            className="mt-2 text-xs font-semibold text-[rgb(6,106,156)] hover:underline"
          >
            Try again
          </button>
        </div>
      ) : loading && rows.length === 0 ? (
        <div className="flex items-center justify-center gap-2 py-12 text-sm text-slate-400">
          <Loader2 size={16} className="animate-spin" /> Loading team work…
        </div>
      ) : rows.length === 0 ? (
        <div className="px-5 py-12 text-center">
          <span className="mx-auto mb-2 flex h-11 w-11 items-center justify-center rounded-full bg-slate-50 text-slate-300">
            <Users size={20} />
          </span>
          <p className="text-sm font-semibold text-slate-600">
            {employees.length === 0 ? "No team members yet" : "No employee matches this search"}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            {employees.length === 0
              ? "Add admins on the Team page — their work will then show here."
              : "Clear the search or try another name."}
          </p>
        </div>
      ) : (
        <ul className="max-h-[26rem] divide-y divide-slate-100 overflow-y-auto">
          {rows.map(({ employee, work }, index) => {
            const name = adminLabel(employee.name);
            const key = employee.email || employee.id;
            const open = expanded === key;
            const lastActive = work.lastAt ? shortDateTime(work.lastAt) : "No activity";
            const share = maxWork > 0 ? Math.max(4, (work.total / maxWork) * 100) : 0;
            const isActive =
              Boolean(work.lastAt) && Date.now() - new Date(work.lastAt as string).getTime() < ACTIVE_MS;

            return (
              <li key={key} className={open ? "bg-slate-50/50" : ""}>
                <button
                  type="button"
                  onClick={() => setExpanded(open ? null : key)}
                  aria-expanded={open}
                  className="flex w-full flex-wrap items-center gap-3 px-4 py-3 text-left transition hover:bg-slate-50/80"
                >
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[10px] font-bold text-slate-500">
                    {index + 1}
                  </span>

                  <span className="relative shrink-0">
                    <span
                      className="flex h-9 w-9 items-center justify-center rounded-full text-[11px] font-bold text-white"
                      style={{ background: avatarGradient(employee.name) }}
                      aria-hidden
                    >
                      {initialsOf(employee.name)}
                    </span>
                    {isActive && (
                      <span
                        className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-emerald-500"
                        title="Active in the last 7 days"
                      />
                    )}
                  </span>

                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-1.5">
                      <span className="truncate text-sm font-semibold text-slate-800" title={employee.email}>
                        {name}
                      </span>
                      <span
                        className={`rounded px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide ${
                          employee.role === "super_admin"
                            ? "bg-amber-50 text-amber-700"
                            : employee.role === "sub_admin"
                              ? "bg-sky-50 text-sky-700"
                              : "bg-slate-100 text-slate-500"
                        }`}
                      >
                        {roleLabel(employee.role) || "Admin"}
                      </span>
                      {!employee.isActive && (
                        <span className="rounded bg-rose-50 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-rose-600">
                          Inactive
                        </span>
                      )}
                      {work.total === 0 && (
                        <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-amber-700">
                          No work
                        </span>
                      )}
                    </span>
                    <span className="mt-0.5 block truncate text-[11px] text-slate-500">
                      {scopeLabel(employee)}
                    </span>
                  </span>

                  {/* Numbers */}
                  <span className="flex shrink-0 items-center gap-4 text-right">
                    <span className="w-20">
                      <span className="block text-sm font-bold tabular-nums text-slate-800">
                        {work.total}
                      </span>
                      <span className="mt-1 block h-1 overflow-hidden rounded-full bg-slate-200">
                        <span
                          className="block h-full rounded-full"
                          style={{ width: `${share}%`, background: BRAND_GRADIENT }}
                        />
                      </span>
                      <span className="mt-1 block text-[9px] font-semibold uppercase tracking-wide text-slate-400">
                        Work
                      </span>
                    </span>

                    <span className="hidden w-16 sm:block">
                      <span className="block text-sm font-bold tabular-nums text-emerald-700">
                        {work.decisions}
                      </span>
                      <span className="mt-1 block text-[9px] font-semibold uppercase tracking-wide text-slate-400">
                        Decisions
                      </span>
                    </span>

                    <span className="hidden w-16 md:block">
                      <span className="block text-sm font-bold tabular-nums text-slate-700">
                        {work.records}
                      </span>
                      <span className="mt-1 block text-[9px] font-semibold uppercase tracking-wide text-slate-400">
                        Records
                      </span>
                    </span>

                    <span className="hidden w-28 lg:block">
                      <span className="block truncate text-[11px] font-semibold text-slate-600">
                        {lastActive}
                      </span>
                      <span className="mt-1 block text-[9px] font-semibold uppercase tracking-wide text-slate-400">
                        Last active
                      </span>
                    </span>
                  </span>

                  <ChevronDown
                    size={15}
                    className={`shrink-0 text-slate-400 transition ${open ? "rotate-180" : ""}`}
                  />
                </button>

                {open && (
                  <div className="border-t border-slate-100 bg-white px-4 py-3">
                    <div className="mb-2 flex flex-wrap items-center gap-1.5 text-[10px]">
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 font-semibold text-slate-600">
                        {work.notes} note(s)
                      </span>
                      <span className="rounded-full bg-amber-50 px-2 py-0.5 font-semibold text-amber-700">
                        {work.recommendations} recommendation(s)
                      </span>
                      <span className="rounded-full bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-700">
                        {work.decisions} decision(s)
                      </span>
                      {work.products.map((product) => (
                        <span
                          key={product.label}
                          className="rounded-full bg-sky-50 px-2 py-0.5 font-semibold text-sky-700"
                        >
                          {product.label} · {product.count}
                        </span>
                      ))}
                      <span className="ml-auto inline-flex items-center gap-1 font-semibold text-slate-400 lg:hidden">
                        <Clock3 size={11} /> {lastActive}
                      </span>
                    </div>

                    {work.recent.length === 0 ? (
                      <p className="rounded-lg bg-slate-50 px-3 py-4 text-center text-xs text-slate-400">
                        <Activity size={13} className="mr-1 inline" />
                        No updates were recorded in this window.
                      </p>
                    ) : (
                      <ol className="space-y-1.5">
                        {work.recent.map((update) => {
                          const kind = kindChip(update.kind);
                          const KindIcon = kind.icon;
                          const path = targetPath(update);
                          return (
                            <li
                              key={update.id}
                              className="flex flex-wrap items-start gap-2 rounded-lg border border-slate-100 px-3 py-2"
                            >
                              <span
                                className={`mt-0.5 inline-flex shrink-0 items-center gap-1 rounded-full px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide ring-1 ${kind.className}`}
                              >
                                <KindIcon size={10} /> {kind.label}
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="block truncate text-[11px] font-semibold text-slate-700">
                                  {recordLabel(update)}
                                  {update.customerName ? ` · ${update.customerName}` : ""}
                                </span>
                                <span className="mt-0.5 line-clamp-2 block text-[11px] leading-relaxed text-slate-500">
                                  {update.text || "—"}
                                </span>
                              </span>
                              <span className="shrink-0 text-[10px] tabular-nums text-slate-400">
                                {shortDateTime(update.addedAt)}
                              </span>
                              {path && (
                                <Link
                                  to={path}
                                  className="shrink-0 text-[10px] font-semibold text-sky-700 hover:underline"
                                >
                                  Open
                                </Link>
                              )}
                            </li>
                          );
                        })}
                      </ol>
                    )}

                    {employee.role === "super_admin" && (
                      <p className="mt-2 inline-flex items-center gap-1 text-[10px] text-slate-400">
                        <ShieldCheck size={11} /> Super admin — access to the whole organisation.
                      </p>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
};

export default TeamWorkBoard;
