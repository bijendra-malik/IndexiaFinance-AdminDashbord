import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { RefreshCw, X } from "lucide-react";
import AdminLayout from "../../components/layout/AdminLayout";
import { useAuth } from "../../context/AuthContext";
import { getApiErrorMessage } from "../../utils/apiError";
import {
  deleteEligibilityCheck,
  getEligibilityCheckStats,
  getEligibilityChecks,
  type EligibilityCheck,
  type EligibilityCheckList,
  type EligibilityCheckStats,
  type EligibleFilter,
} from "../../api/eligibilityChecks";
import { checkPath, clientPath, groupChecksByClient } from "./eligibilityUtils";
import { saveEligibilityCsv } from "./eligibilityCsv";
import { KpiStrip } from "./components/EligibilityMetrics";
import { EligibilityInsights } from "./components/EligibilityInsights";
import { EligibilityToolbar } from "./components/EligibilityToolbar";
import { EligibilityTable } from "./components/EligibilityTable";
import { BulkDeleteDialog, DeleteCheckDialog } from "./components/EligibilityDialogs";

/*
==========================================
Eligibility checks — /eligibility-checks (Eligibility module)

Every check that comes from the website's /eligibility-calculator lands here:
who ran it (name, mobile), for which product, when, and whether they were
eligible at that time. The numbers are a snapshot of that check (if the rate
card changes later, the old record stays as it was).

Clicking a row no longer opens a popup — the full record opens on its own page
(`/eligibility-checks/:id`), and the client row goes to that person's page with
all their checks. This makes links shareable and browser back works too.

This file keeps the page's state and data flow; the blocks below it live in
./components (KPI strip, insights, toolbar, table, delete dialogs).
==========================================
*/

const EMPTY_STATS: EligibilityCheckStats = {
  total: 0,
  eligible: 0,
  notEligible: 0,
  today: 0,
  todayEligible: 0,
  eligibleRate: 0,
  avgNetIncome: 0,
  byProduct: [],
};

const EligibilityChecks = () => {
  const navigate = useNavigate();
  const { workspacePath, isSuperAdmin } = useAuth();

  const [search, setSearch] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [product, setProduct] = useState("all");
  const [eligible, setEligible] = useState<EligibleFilter>("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(20);
  const [reloadKey, setReloadKey] = useState(0);

  /*
  One customer row is the default: the same phone (or email) is one profile,
  with all of that person's product checks inside. The All Checks tab still
  lists each calculator run on its own.
  */
  const [view, setView] = useState<"checks" | "clients">("clients");
  const [clientChecks, setClientChecks] = useState<EligibilityCheck[]>([]);
  const [clientChecksLoading, setClientChecksLoading] = useState(false);
  const [clientPage, setClientPage] = useState(1);

  const [data, setData] = useState<EligibilityCheckList | null>(null);
  const [stats, setStats] = useState<EligibilityCheckStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [notice, setNotice] = useState("");
  /* Delete confirm modal — closed when null. */
  const [pendingDelete, setPendingDelete] = useState<EligibilityCheck | null>(null);
  /* Bulk selection for delete */
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [showBulkDeleteConfirm, setShowBulkDeleteConfirm] = useState(false);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);

    const request = async () => {
      try {
        const [list, statResult] = await Promise.all([
          getEligibilityChecks({ search, product, eligible, from, to, page, limit: perPage }),
          getEligibilityCheckStats(),
        ]);
        if (cancelled) return;
        setData(list);
        setStats(statResult);
        setError("");
      } catch (loadError) {
        if (cancelled) return;
        setError(getApiErrorMessage(loadError, "Could not load eligibility checks."));
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void request();
    return () => {
      cancelled = true;
    };
  }, [search, product, eligible, from, to, page, perPage, reloadKey]);

  /*
  All matching checks for the Clients view (max 10 pages × 100). Grouping has
  to span server-side pagination, otherwise the same client gets split across
  two pages. The view only loads when the user opens Clients.
  */
  useEffect(() => {
    if (view !== "clients") return undefined;

    let cancelled = false;
    setClientChecksLoading(true);

    const loadAll = async () => {
      const collected: EligibilityCheck[] = [];
      let nextPage = 1;
      let pages = 1;

      do {
        const list = await getEligibilityChecks({
          search,
          product,
          eligible,
          from,
          to,
          page: nextPage,
          limit: 100,
        });
        if (cancelled) return;
        collected.push(...list.checks);
        pages = list.pages;
        nextPage += 1;
      } while (nextPage <= pages && nextPage <= 10);

      if (!cancelled) setClientChecks(collected);
    };

    loadAll()
      .catch(() => {
        if (!cancelled) setClientChecks([]);
      })
      .finally(() => {
        if (!cancelled) setClientChecksLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [view, search, product, eligible, from, to, reloadKey]);

  const checks = data?.checks ?? [];
  const totalCount = data?.total ?? 0;
  const currentPage = data?.page ?? 1;
  const totalPages = data?.pages ?? 1;
  const summary = stats ?? EMPTY_STATS;

  /* Grouping is not free on 1000 rows — keep it off the typing path. */
  const clients = useMemo(() => groupChecksByClient(clientChecks), [clientChecks]);
  const clientTotalPages = Math.max(1, Math.ceil(clients.length / perPage));
  const currentClientPage = Math.min(clientPage, clientTotalPages);
  const visibleClients = clients.slice(
    (currentClientPage - 1) * perPage,
    currentClientPage * perPage
  );

  const resetPage = () => {
    setPage(1);
    setClientPage(1);
  };

  const submitSearch = (event: FormEvent) => {
    event.preventDefault();
    resetPage();
    setSearch(searchInput.trim());
  };

  const refresh = () => setReloadKey((current) => current + 1);

  /* Row click = the full record on its own page. */
  const openCheck = (check: EligibilityCheck) => navigate(checkPath(workspacePath, check.id));
  const openClient = (key: string) => navigate(clientPath(workspacePath, key));

  const requestDelete = (check: EligibilityCheck) => setPendingDelete(check);

  const cancelDelete = () => {
    if (!deleting) setPendingDelete(null);
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;

    const check = pendingDelete;
    const label = check.checkNo || check.name || "this check";

    setDeleting(true);
    setError("");
    try {
      await deleteEligibilityCheck(check.id);
      setPendingDelete(null);
      setNotice(`${label} deleted.`);

      /* If the page's last row was deleted, move back one page. */
      if (checks.length === 1 && page > 1) setPage((current) => current - 1);
      else refresh();
    } catch (deleteError) {
      setError(getApiErrorMessage(deleteError, "Could not delete this check."));
    } finally {
      setDeleting(false);
    }
  };

  /* Bulk selection handlers */
  const toggleSelectAll = () => {
    if (selectedIds.size === checks.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(checks.map((check) => check.id)));
    }
  };

  const toggleSelect = (id: string) => {
    const next = new Set(selectedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedIds(next);
  };

  const handleBulkDelete = async () => {
    if (selectedIds.size === 0) return;

    setDeleting(true);
    setError("");

    try {
      await Promise.all(Array.from(selectedIds).map((id) => deleteEligibilityCheck(id)));

      setShowBulkDeleteConfirm(false);
      setSelectedIds(new Set());
      setNotice(
        `${selectedIds.size} check${selectedIds.size > 1 ? "s" : ""} deleted successfully.`
      );

      /* If all rows on page deleted, go back one page */
      if (selectedIds.size === checks.length && page > 1) {
        setPage((current) => current - 1);
      } else {
        refresh();
      }
    } catch (deleteError) {
      setError(getApiErrorMessage(deleteError, "Could not delete selected checks."));
    } finally {
      setDeleting(false);
    }
  };

  const pickProduct = (nextProduct: string) => {
    resetPage();
    setProduct(nextProduct);
  };

  const clearFilters = () => {
    setSearch("");
    setSearchInput("");
    setProduct("all");
    setEligible("all");
    setFrom("");
    setTo("");
    resetPage();
  };

  /*
  Export CSV — the whole filtered set, not just the visible page, so the file
  matches the counts in the header. Capped at 20 pages like the Clients view.
  */
  const downloadCsv = async () => {
    if (exporting) return;
    setExporting(true);
    setError("");

    try {
      const rows: EligibilityCheck[] = [];
      let nextPage = 1;
      let pages = 1;

      do {
        const list = await getEligibilityChecks({
          search,
          product,
          eligible,
          from,
          to,
          page: nextPage,
          limit: 100,
        });
        rows.push(...list.checks);
        pages = list.pages;
        nextPage += 1;
      } while (nextPage <= pages && nextPage <= 20);

      saveEligibilityCsv(rows);

      setNotice(`${rows.length} check${rows.length === 1 ? "" : "s"} exported to CSV.`);
    } catch (exportError) {
      setError(getApiErrorMessage(exportError, "Could not export these checks."));
    } finally {
      setExporting(false);
    }
  };

  /* Bulk toolbar: export only the ticked rows on this page. */
  const exportSelectedCsv = () => {
    const rows = checks.filter((check) => selectedIds.has(check.id));
    if (rows.length === 0) return;
    saveEligibilityCsv(rows);
    setNotice(`${rows.length} selected check${rows.length === 1 ? "" : "s"} exported to CSV.`);
  };

  const hasFilters =
    Boolean(search || from || to) || product !== "all" || eligible !== "all";

  return (
    <AdminLayout>
      {/* Page title */}
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-[24px] font-bold tracking-tight text-slate-900">
            Eligibility Checks
          </h1>
          <p className="mt-1 text-[13px] text-slate-500">
            Checks from the website calculator — who ran them, for which product, and whether they
            were eligible.
          </p>
        </div>
        <button
          type="button"
          onClick={refresh}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-[12.5px] font-semibold text-white shadow-sm transition hover:bg-emerald-600 disabled:opacity-60"
        >
          <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
          Refresh
        </button>
      </div>

      {notice && (
        <p
          role="status"
          className="mb-4 flex items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-700"
        >
          {notice}
          <button
            type="button"
            onClick={() => setNotice("")}
            className="text-emerald-600 hover:text-emerald-800"
            aria-label="Dismiss"
          >
            <X size={14} />
          </button>
        </p>
      )}

      {error && (
        <p
          role="alert"
          className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-700"
        >
          {error}
        </p>
      )}

      <KpiStrip stats={summary} loading={loading} />

      <EligibilityInsights stats={summary} product={product} onPickProduct={pickProduct} />

      <EligibilityToolbar
        view={view}
        eligible={eligible}
        product={product}
        from={from}
        to={to}
        products={summary.byProduct}
        counts={{
          total: summary.total,
          eligible: summary.eligible,
          notEligible: summary.notEligible,
          clients: clientChecks.length ? clients.length : null,
        }}
        searchInput={searchInput}
        hasFilters={hasFilters}
        exporting={exporting}
        onTab={(nextView, filter) => {
          resetPage();
          setView(nextView);
          setEligible(filter);
        }}
        onProduct={pickProduct}
        onFrom={(value) => {
          resetPage();
          setFrom(value);
        }}
        onTo={(value) => {
          resetPage();
          setTo(value);
        }}
        onClearDates={() => {
          resetPage();
          setFrom("");
          setTo("");
        }}
        onSearchInput={setSearchInput}
        onSearch={submitSearch}
        onEligible={(filter) => {
          resetPage();
          setEligible(filter);
        }}
        onClearFilters={clearFilters}
        onExport={() => void downloadCsv()}
      />

      <EligibilityTable
        view={view}
        checks={checks}
        clients={visibleClients}
        loading={loading}
        clientLoading={clientChecksLoading}
        selectedIds={selectedIds}
        deleting={deleting}
        canDelete={isSuperAdmin}
        onToggleAll={toggleSelectAll}
        onToggle={toggleSelect}
        onOpenCheck={openCheck}
        onOpenClient={openClient}
        onDelete={requestDelete}
        onBulkDelete={() => setShowBulkDeleteConfirm(true)}
        onExportSelected={exportSelectedCsv}
        onRefresh={refresh}
        page={currentPage}
        pages={totalPages}
        total={totalCount}
        clientPage={currentClientPage}
        clientPages={clientTotalPages}
        clientTotal={clients.length}
        perPage={perPage}
        onPage={setPage}
        onClientPage={setClientPage}
        onPerPage={(size) => {
          setPerPage(size);
          resetPage();
        }}
      />

      <DeleteCheckDialog
        check={pendingDelete}
        deleting={deleting}
        onCancel={cancelDelete}
        onConfirm={() => void confirmDelete()}
      />

      <BulkDeleteDialog
        open={showBulkDeleteConfirm}
        count={selectedIds.size}
        deleting={deleting}
        onCancel={() => setShowBulkDeleteConfirm(false)}
        onConfirm={() => void handleBulkDelete()}
      />
    </AdminLayout>
  );
};

export default EligibilityChecks;
