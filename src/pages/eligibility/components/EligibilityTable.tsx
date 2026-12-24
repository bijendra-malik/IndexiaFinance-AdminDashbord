import {
  BadgeCheck,
  Download,
  Inbox,
  MoreVertical,
  RefreshCw,
  Trash2,
  Users,
  XCircle,
} from "lucide-react";
import { formatRupees, type EligibilityCheck } from "../../../api/eligibilityChecks";
import { initialsOf } from "../../../utils/auditFormat";
import {
  compactRupees,
  dateTime,
  loanAmountOf,
  type ClientGroup,
} from "../eligibilityUtils";
import { collectsOccupation, hasIncomeModel, monthlyFigureLabel, listSummary } from "../checkBreakdown";
import { CARD, EmptyState, TableFooter } from "./EligibilityUi";

/*
==========================================
The eligibility table

Two views share the bulk-action bar: one row per check, or one row per client.
Column widths are declared once (percentages, table-fixed) so the ten wide
columns fit and every long value truncates inside its own cell.
==========================================
*/

/* Widths in order: checkbox, S.No., applicant, contact, profile, product,
   income, result, max loan, pricing, actions. */
const CHECK_COLUMNS = [2.5, 3.5, 16.5, 12.5, 8, 12, 10.5, 9, 9, 9.5, 7.5];

/* Avatar tints cycle per row, like the reference table. */
const AVATAR_TINTS = [
  "bg-slate-100 text-slate-600",
  "bg-violet-50 text-violet-600",
  "bg-amber-50 text-amber-600",
  "bg-sky-50 text-sky-600",
  "bg-rose-50 text-rose-500",
];

const Pricing = ({ check }: { check: EligibilityCheck }) => (
  <span className="block truncate text-[9.5px] text-slate-600">
    {check.roi === null ? (
      <span className="text-amber-600">Rate on request</span>
    ) : (
      <>
        {check.roi}% p.a.
        {check.tenureMonths ? (
          <span className="text-slate-400"> · {check.tenureMonths} mo</span>
        ) : null}
      </>
    )}
  </span>
);

export const EligibilityTable = ({
  view,
  checks,
  clients,
  loading,
  clientLoading,
  selectedIds,
  deleting,
  canDelete,
  onToggleAll,
  onToggle,
  onOpenCheck,
  onOpenClient,
  onDelete,
  onBulkDelete,
  onExportSelected,
  onRefresh,
  page,
  pages,
  total,
  clientPage,
  clientPages,
  clientTotal,
  perPage,
  onPage,
  onClientPage,
  onPerPage,
}: {
  view: "checks" | "clients";
  checks: EligibilityCheck[];
  clients: ClientGroup[];
  loading: boolean;
  clientLoading: boolean;
  selectedIds: Set<string>;
  deleting: boolean;
  /** Only a super admin may delete a check. */
  canDelete: boolean;
  onToggleAll: () => void;
  onToggle: (id: string) => void;
  onOpenCheck: (check: EligibilityCheck) => void;
  onOpenClient: (key: string) => void;
  onDelete: (check: EligibilityCheck) => void;
  onBulkDelete: () => void;
  onExportSelected: () => void;
  onRefresh: () => void;
  page: number;
  pages: number;
  total: number;
  clientPage: number;
  clientPages: number;
  clientTotal: number;
  perPage: number;
  onPage: (next: number) => void;
  onClientPage: (next: number) => void;
  onPerPage: (next: number) => void;
}) => (
  <div className={`overflow-hidden ${CARD}`}>
    {/* Selection + bulk actions — always visible, like the reference */}
    <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 px-4 py-2.5">
      <label className="flex cursor-pointer items-center gap-2 text-[11.5px] font-medium text-slate-600">
        <input
          type="checkbox"
          checked={view === "checks" && checks.length > 0 && selectedIds.size === checks.length}
          onChange={onToggleAll}
          disabled={view !== "checks" || checks.length === 0}
          className="h-3.5 w-3.5 cursor-pointer rounded border-slate-300 accent-slate-900 disabled:opacity-40"
          aria-label="Select all checks on this page"
        />
        Selected ({selectedIds.size})
      </label>

      <span className="h-4 w-px bg-slate-200" />
      <span className="text-[11.5px] font-semibold text-slate-400">Bulk actions:</span>

      <button
        type="button"
        onClick={onExportSelected}
        disabled={selectedIds.size === 0}
        className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-slate-600 transition hover:text-emerald-700 disabled:opacity-40"
      >
        <Download size={12} /> Export
      </button>
      <button
        type="button"
        onClick={onBulkDelete}
        hidden={!canDelete}
        disabled={selectedIds.size === 0 || deleting}
        className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-slate-600 transition hover:text-rose-600 disabled:opacity-40"
      >
        <Trash2 size={12} /> Delete
      </button>
    </div>

    {view === "clients" ? (
      clientLoading ? (
        <p className="px-5 py-12 text-center text-sm text-slate-400">Loading clients…</p>
      ) : clients.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No clients found"
          body="No eligibility checks match this filter."
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1000px] text-sm">
            <thead>
              <tr className="border-y border-slate-100 bg-[#f8fafc] text-left text-[10.5px] font-semibold tracking-[0.06em] text-slate-500 uppercase">
                <th className="w-16 px-4 py-2.5">S.No.</th>
                <th className="px-3 py-2.5">Customer</th>
                <th className="px-3 py-2.5">Contact</th>
                <th className="px-3 py-2.5">Checks</th>
                <th className="px-3 py-2.5">Products</th>
                <th className="px-3 py-2.5">Last check</th>
                <th className="px-3 py-2.5">Eligible</th>
                <th className="px-4 py-2.5" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {clients.map((client, index) => (
                <tr
                  key={client.key}
                  onClick={() => onOpenClient(client.key)}
                  className="cursor-pointer align-top transition hover:bg-slate-50/70"
                >
                  <td className="px-4 py-3 text-[11.5px] font-semibold text-slate-400">
                    {(clientPage - 1) * perPage + index + 1}
                  </td>
                  <td className="px-2.5 py-3">
                    <div className="flex items-center gap-2.5">
                      <span
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-600"
                        aria-hidden
                      >
                        {initialsOf(client.name)}
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-[12px] font-semibold text-slate-900">
                          {client.name || "Unnamed"}
                        </span>
                        <span className="block text-[11px] text-slate-400">
                          {client.mobile || "—"}
                          {client.mobiles.length > 1 ? ` +${client.mobiles.length - 1}` : ""}
                        </span>
                      </span>
                    </div>
                  </td>
                  <td className="px-2.5 py-3">
                    <p className="truncate text-[12px] text-slate-600" title={client.emails.join(", ")}>
                      {client.emails[0] || "—"}
                    </p>
                    {client.emails.length > 1 && (
                      <p className="text-[11px] text-slate-400">
                        +{client.emails.length - 1} more email
                        {client.emails.length - 1 === 1 ? "" : "s"}
                      </p>
                    )}
                  </td>
                  <td className="px-2.5 py-3">
                    <span className="inline-flex rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap text-slate-600">
                      {client.checks.length} check{client.checks.length === 1 ? "" : "s"}
                    </span>
                  </td>
                  <td className="px-2.5 py-3">
                    <div className="flex flex-wrap gap-1">
                      {client.products.slice(0, 2).map((label) => (
                        <span
                          key={label}
                          className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] whitespace-nowrap text-slate-600"
                        >
                          {label}
                        </span>
                      ))}
                      {client.products.length > 2 && (
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-500">
                          +{client.products.length - 2}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-3 py-3 text-[11px] whitespace-nowrap text-slate-500">
                    {dateTime(client.lastCheckAt)}
                  </td>
                  <td className="px-3 py-3 text-[11.5px] whitespace-nowrap">
                    <span className="font-semibold text-emerald-600">{client.eligible}</span>
                    <span className="text-slate-400"> / {client.checks.length}</span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation();
                        onOpenClient(client.key);
                      }}
                      className="rounded-md border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-600 transition hover:border-emerald-300 hover:text-emerald-700"
                    >
                      View
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )
    ) : loading ? (
      <p className="px-5 py-12 text-center text-sm text-slate-400">Loading checks…</p>
    ) : checks.length === 0 ? (
      <EmptyState
        icon={Inbox}
        title="No eligibility checks yet"
        body="When someone runs a check on the website's /eligibility-calculator, the result — eligible or not, loan amount and EMI — will appear here."
        action={
          <button
            type="button"
            onClick={onRefresh}
            className="mt-1 inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:border-emerald-300 hover:text-emerald-700"
          >
            <RefreshCw size={12} /> Refresh
          </button>
        }
      />
    ) : (
      <div className="overflow-x-auto">
        <table className="w-full min-w-[960px] table-fixed text-[12px]">
          <colgroup>
            {CHECK_COLUMNS.map((width, index) => (
              <col key={index} style={{ width: `${width}%` }} />
            ))}
          </colgroup>
          <thead>
            <tr className="border-y border-slate-100 bg-[#f8fafc] text-left text-[10px] font-semibold tracking-[0.06em] text-slate-500 uppercase">
              <th className="w-8 px-2.5 py-2.5">
                <input
                  type="checkbox"
                  checked={selectedIds.size === checks.length && checks.length > 0}
                  onChange={onToggleAll}
                  className="h-3.5 w-3.5 cursor-pointer rounded border-slate-300 accent-emerald-600"
                  aria-label="Select all checks"
                />
              </th>
              <th className="w-9 px-2 py-2.5">S.No.</th>
              <th className="px-3 py-2.5">Applicant &amp; ID</th>
              <th className="px-3 py-2.5">Contact</th>
              <th className="px-3 py-2.5">Profile</th>
              <th className="px-3 py-2.5">Product</th>
              <th className="px-3 py-2.5">Income &amp; EMIs</th>
              <th className="px-3 py-2.5">Result</th>
              <th className="px-3 py-2.5">Max Loan</th>
              <th className="px-3 py-2.5">Pricing</th>
              <th className="px-4 py-2.5">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {checks.map((check, index) => (
              <tr
                key={check.id}
                onClick={() => onOpenCheck(check)}
                className="cursor-pointer align-top transition hover:bg-slate-50/70"
              >
                <td className="px-2.5 py-3.5">
                  <input
                    type="checkbox"
                    checked={selectedIds.has(check.id)}
                    onChange={() => onToggle(check.id)}
                    onClick={(event) => event.stopPropagation()}
                    className="h-3.5 w-3.5 cursor-pointer rounded border-slate-300 accent-emerald-600"
                    aria-label={`Select ${check.name || "check"}`}
                  />
                </td>
                <td className="px-2 py-3 text-[11.5px] font-semibold tabular-nums text-slate-400">
                  {(page - 1) * perPage + index + 1}
                </td>
                <td className="px-2.5 py-3">
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[10.5px] font-bold ${
                        AVATAR_TINTS[index % AVATAR_TINTS.length]
                      }`}
                      aria-hidden
                    >
                      {initialsOf(check.name)}
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-[11.5px] font-semibold text-slate-900">
                        {check.name || "Unnamed"}
                      </span>
                      <span className="block truncate text-[10px] text-slate-400">
                        {check.checkNo || "—"} · {dateTime(check.checkedAt)}
                      </span>
                      {check.assignedTo && (
                        <span className="block truncate text-[9.5px] font-semibold text-emerald-600">
                          → {check.assignedTo.name || check.assignedTo.email}
                        </span>
                      )}
                    </span>
                  </div>
                </td>
                <td className="px-2.5 py-3">
                  <a
                    href={`tel:${check.mobile}`}
                    onClick={(event) => event.stopPropagation()}
                    className="block truncate text-[11.5px] font-medium text-slate-700 hover:underline"
                  >
                    {check.mobile || "—"}
                  </a>
                  {check.email && (
                    <a
                      href={`mailto:${check.email}`}
                      onClick={(event) => event.stopPropagation()}
                      className="block truncate text-[11px] text-slate-400 hover:underline"
                      title={check.email}
                    >
                      {check.email}
                    </a>
                  )}
                </td>
                <td className="px-2.5 py-3 text-[10px] text-slate-600">
                  <span className="block truncate">
                    {check.age !== null ? `${check.age} yrs` : "—"}
                    {collectsOccupation(check) && check.occupation
                      ? ` · ${check.occupation}`
                      : ""}
                  </span>
                </td>
                <td className="px-2.5 py-3">
                  <span className="inline-block max-w-full truncate rounded-full border border-slate-200 bg-white px-2 py-0.5 align-middle text-[10px] font-medium text-slate-700">
                    {check.productLabel}
                  </span>
                </td>
                <td className="px-2.5 py-3">
                  <p className="truncate text-[12px] font-semibold text-slate-800">
                    {hasIncomeModel(check)
                      ? `${formatRupees(check.monthlyIncome)} /mo`
                      : listSummary(check).primary}
                  </p>
                  <p className="truncate text-[9.5px] text-slate-400">
                    {hasIncomeModel(check)
                      ? `EMI ${compactRupees(check.existingEmi)} · Net ${compactRupees(
                          check.netIncome
                        )}`
                      : listSummary(check).secondary}
                  </p>
                </td>
                <td className="px-2.5 py-3">
                  {check.eligible ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-1.5 py-0.5 text-[9.5px] font-semibold whitespace-nowrap text-emerald-600 ring-1 ring-emerald-100 ring-inset">
                      <BadgeCheck size={10} /> Eligible
                    </span>
                  ) : (
                    <span
                      className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-1.5 py-0.5 text-[9.5px] font-semibold whitespace-nowrap text-rose-600 ring-1 ring-rose-100 ring-inset"
                      title={check.reason ?? undefined}
                    >
                      <XCircle size={10} /> Not Eligible
                    </span>
                  )}
                  {!check.eligible && check.reason && (
                    <p className="mt-1 truncate text-[10px] text-slate-400" title={check.reason}>
                      {check.reason}
                    </p>
                  )}
                </td>
                <td className="px-2.5 py-3">
                  <p
                    className="truncate text-[12px] font-semibold text-slate-900"
                    title={
                      check.maxLoanAmount ? undefined : "Calculated from the EMI, rate and tenure"
                    }
                  >
                    {formatRupees(loanAmountOf(check))}
                  </p>
                  {check.monthlyEmi !== null && (
                    <p className="truncate text-[9.5px] text-slate-400">
                      {monthlyFigureLabel(check)} {formatRupees(check.monthlyEmi)} /mo
                    </p>
                  )}
                </td>
                <td className="px-2.5 py-3">
                  <Pricing check={check} />
                </td>
                <td className="px-2.5 py-3">
                  <div className="flex items-center justify-end gap-1">
                    <button
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation();
                        onOpenCheck(check);
                      }}
                      className="rounded-md border border-slate-200 px-2 py-1 text-[10.5px] font-semibold text-slate-600 transition hover:border-emerald-300 hover:text-emerald-700"
                    >
                      View
                    </button>
                    <button
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation();
                        onDelete(check);
                      }}
                      hidden={!canDelete}
                      disabled={deleting}
                      title="Delete check"
                      aria-label={`Delete ${check.checkNo || check.name}`}
                      className="rounded-md p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 disabled:opacity-40"
                    >
                      <MoreVertical size={14} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    )}

    {view === "checks" && !loading && checks.length > 0 && (
      <TableFooter
        summary={`Showing ${(page - 1) * perPage + 1}–${Math.min(
          page * perPage,
          total
        )} of ${total.toLocaleString("en-IN")} checks · Page ${page} of ${pages}`}
        page={page}
        pages={pages}
        onPage={onPage}
        perPage={perPage}
        onPerPage={onPerPage}
      />
    )}

    {view === "clients" && !clientLoading && clients.length > 0 && (
      <TableFooter
        summary={`Showing ${(clientPage - 1) * perPage + 1}–${Math.min(
          clientPage * perPage,
          clientTotal
        )} of ${clientTotal.toLocaleString("en-IN")} clients · Page ${clientPage} of ${clientPages}`}
        page={clientPage}
        pages={clientPages}
        onPage={onClientPage}
        perPage={perPage}
        onPerPage={onPerPage}
      />
    )}
  </div>
);
