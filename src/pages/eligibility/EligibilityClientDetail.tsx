import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowUpRight,
  BadgeCheck,
  ClipboardList,
  Loader2,
  Mail,
  Phone,
  RefreshCw,
  Users,
  Wallet,
  XCircle,
} from "lucide-react";
import AdminLayout from "../../components/layout/AdminLayout";
import { useAuth } from "../../context/AuthContext";
import { getApiErrorMessage } from "../../utils/apiError";
import {
  formatRupees,
  getEligibilityChecks,
  type EligibilityCheck,
} from "../../api/eligibilityChecks";
import {
  BRAND,
  checkPath,
  clientKeyOf,
  count,
  dateTime,
  groupChecksByClient,
  initialsOf,
  percentOf,
} from "./eligibilityUtils";

/*
==========================================
Client eligibility profile — /eligibility-checks/client/:key

`/key` wahi client key hai jo list par group banati hai: mobile, warna email,
warna naam. Pehle ye ek modal tha; ab apna page hai, kyunki admin isi jagah se
ek insaan ke saare checks ek saath dekhta hai — kis product me eligible nikla,
kitna amount mila, aur aakhri baar kab check kiya.

Har row seedha us check ke detail page par jaati hai.
==========================================
*/

const Tile = ({
  label,
  value,
  hint,
  tone = "text-slate-900",
  icon: Icon,
  tint,
}: {
  label: string;
  value: string;
  hint: string;
  tone?: string;
  icon: typeof Users;
  tint: string;
}) => (
  <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3.5 shadow-sm">
    <div className="flex items-start justify-between gap-2">
      <div className="min-w-0">
        <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">{label}</p>
        <p className={`mt-1.5 text-xl font-bold leading-none tabular-nums ${tone}`}>{value}</p>
        <p className="mt-1.5 text-[10px] leading-snug text-slate-400">{hint}</p>
      </div>
      <span
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
        style={{ background: tint }}
      >
        <Icon size={15} className="text-slate-600" />
      </span>
    </div>
  </div>
);

const EligibilityClientDetail = () => {
  const { key = "" } = useParams<{ key: string }>();
  const { workspacePath } = useAuth();

  /* React Router param de-decode karta hai, par manual link bhi handle karo. */
  const rawKey = useMemo(() => {
    try {
      return decodeURIComponent(key).trim();
    } catch {
      return key.trim();
    }
  }, [key]);

  const [checks, setChecks] = useState<EligibilityCheck[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!rawKey) {
      setChecks([]);
      setLoading(false);
      return undefined;
    }

    let cancelled = false;
    setLoading(true);

    const matches = (check: EligibilityCheck) => {
      const mobile = check.mobile.trim();
      const email = check.email.trim().toLowerCase();
      const name = check.name.trim().toLowerCase();
      const needle = rawKey.toLowerCase();
      /* Group key = mobile || email || naam — isliye teeno par match karo. */
      return mobile === rawKey || email === needle || (!mobile && !email && name === needle);
    };

    getEligibilityChecks({ search: rawKey, limit: 100 })
      .then((list) => {
        if (cancelled) return;
        const found = list.checks.filter(matches);
        setChecks(found);
        setError(found.length === 0 ? "No eligibility checks found for this client." : "");
      })
      .catch((loadError: unknown) => {
        if (cancelled) return;
        setChecks([]);
        setError(getApiErrorMessage(loadError, "Could not load this client."));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [rawKey, reloadKey]);

  const listPath = `${workspacePath}/eligibility-checks`;
  const [client] = groupChecksByClient(checks);
  const eligible = checks.filter((check) => check.eligible).length;
  const rejected = checks.length - eligible;
  const bestOffer = checks.reduce<number | null>(
    (best, check) =>
      check.eligible && check.maxLoanAmount !== null
        ? Math.max(best ?? 0, check.maxLoanAmount)
        : best,
    null
  );
  const lastCheckAt = checks.reduce<string | null>(
    (latest, check) =>
      check.checkedAt && (!latest || new Date(check.checkedAt) > new Date(latest))
        ? check.checkedAt
        : latest,
    null
  );
  const latest = checks[0];

  const products = useMemo(() => {
    const map = new Map<string, { label: string; total: number; eligible: number }>();
    checks.forEach((check) => {
      const row = map.get(check.product) ?? {
        label: check.productLabel,
        total: 0,
        eligible: 0,
      };
      row.total += 1;
      if (check.eligible) row.eligible += 1;
      map.set(check.product, row);
    });
    return [...map.values()].sort((left, right) => right.total - left.total);
  }, [checks]);

  return (
    <AdminLayout>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Link
          to={listPath}
          className="inline-flex items-center gap-2 text-sm text-slate-500 transition hover:text-slate-800"
        >
          <ArrowLeft size={16} /> Eligibility checks
        </Link>
        <button
          type="button"
          onClick={() => setReloadKey((value) => value + 1)}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw size={14} className={loading ? "animate-spin" : ""} /> Refresh
        </button>
      </div>

      {loading && checks.length === 0 && (
        <div className="flex items-center justify-center gap-2 py-20 text-sm text-slate-400">
          <Loader2 size={17} className="animate-spin" /> Loading client…
        </div>
      )}

      {!loading && error && (
        <div className="rounded-2xl border border-slate-200 bg-white px-5 py-12 text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
            <Users size={22} />
          </span>
          <p className="mt-2 text-sm font-semibold text-slate-700">{error}</p>
          <p className="mt-1 text-xs text-slate-400">Client key: {rawKey || "—"}</p>
          <Link
            to={listPath}
            className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
          >
            <ArrowLeft size={12} /> Back to all checks
          </Link>
        </div>
      )}

      {client && (
        <div className="space-y-4">
          {/* Client header */}
          <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:flex-row lg:items-center">
            <div className="flex min-w-0 items-center gap-4">
              <span
                className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl text-lg font-extrabold text-white shadow-md"
                style={{ background: BRAND }}
                aria-hidden
              >
                {initialsOf(client.name)}
              </span>
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">
                  Eligibility client
                </p>
                <h1 className="truncate text-xl font-bold text-slate-900">
                  {client.name || "Unnamed"}
                </h1>
                <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                  {client.mobile && (
                    <a
                      href={`tel:${client.mobile}`}
                      className="inline-flex items-center gap-1 hover:text-[rgb(6,106,156)]"
                    >
                      <Phone size={11} className="text-slate-400" /> {client.mobile}
                    </a>
                  )}
                  {client.emails.map((email) => (
                    <a
                      key={email}
                      href={`mailto:${email}`}
                      className="inline-flex items-center gap-1 break-all hover:text-[rgb(6,106,156)]"
                    >
                      <Mail size={11} className="text-slate-400" /> {email}
                    </a>
                  ))}
                  {!client.mobile && client.emails.length === 0 && (
                    <span className="text-slate-400">No contact saved on these checks</span>
                  )}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-[11px] font-semibold text-slate-600">
                <ClipboardList size={12} /> {checks.length} check{checks.length === 1 ? "" : "s"}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200">
                <BadgeCheck size={12} /> {eligible} eligible
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-3 py-1 text-[11px] font-semibold text-rose-700 ring-1 ring-rose-200">
                <XCircle size={12} /> {rejected} not eligible
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Tile
              label="Total checks"
              value={count(checks.length)}
              hint="Website calculator se"
              icon={ClipboardList}
              tint="#e0f2fe"
            />
            <Tile
              label="Eligible rate"
              value={`${Math.round(percentOf(eligible, checks.length))}%`}
              hint={`${eligible} of ${checks.length} passed`}
              tone="text-emerald-700"
              icon={BadgeCheck}
              tint="#ecfdf5"
            />
            <Tile
              label="Best offer"
              value={bestOffer === null ? "—" : formatRupees(bestOffer)}
              hint="Highest eligible amount"
              tone="text-[rgb(6,106,156)]"
              icon={Wallet}
              tint="#e0f2fe"
            />
            <Tile
              label="Last check"
              value={lastCheckAt ? dateTime(lastCheckAt).split(",")[0] : "—"}
              hint={lastCheckAt ? dateTime(lastCheckAt) : "No activity"}
              icon={RefreshCw}
              tint="#f1f5f9"
            />
          </div>

          {/* Product coverage */}
          <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-800">Product coverage</h2>
              <span className="text-[11px] text-slate-400">
                {products.length} product{products.length === 1 ? "" : "s"} tried
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {products.map((product) => (
                <span
                  key={product.label}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold ${
                    product.eligible > 0
                      ? "border-emerald-200 bg-emerald-50/60 text-emerald-800"
                      : "border-slate-200 bg-slate-50 text-slate-600"
                  }`}
                >
                  {product.label}
                  <span className="rounded bg-white px-1 py-0.5 text-[10px] tabular-nums text-slate-500 ring-1 ring-slate-200">
                    {product.eligible}/{product.total}
                  </span>
                </span>
              ))}
            </div>
          </section>

          {/* All checks */}
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3.5">
              <div>
                <h2 className="text-sm font-semibold text-slate-800">All eligibility checks</h2>
                <p className="text-xs text-slate-500">
                  Latest first — kisi bhi row par click karke poora calculation dekho.
                </p>
              </div>
              <span className="text-[11px] text-slate-400">Same mobile / email</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[880px] text-sm">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/80 text-left text-[11px] font-bold uppercase tracking-wide text-slate-500">
                    <th className="px-5 py-2.5">Check</th>
                    <th className="px-4 py-2.5">Product</th>
                    <th className="px-4 py-2.5">Income / EMI</th>
                    <th className="px-4 py-2.5">Result</th>
                    <th className="px-4 py-2.5">Max loan</th>
                    <th className="px-4 py-2.5">Pricing</th>
                    <th className="px-5 py-2.5" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {checks.map((check) => (
                    <tr key={check.id} className="align-top transition hover:bg-slate-50/70">
                      <td className="px-5 py-3">
                        <span className="block font-mono text-[11px] text-slate-600">
                          {check.checkNo || check.id.slice(-6)}
                        </span>
                        <span className="block text-[10px] text-slate-400">
                          {dateTime(check.checkedAt)}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span className="inline-flex rounded-full bg-[rgba(6,106,156,0.08)] px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap text-[rgb(6,106,156)]">
                          {check.productLabel}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-[11px] text-slate-600">
                        <p className="font-semibold text-slate-700">
                          {formatRupees(check.monthlyIncome)}/mo
                        </p>
                        <p className="text-slate-400">
                          EMI {formatRupees(check.existingEmi)} · net {formatRupees(check.netIncome)}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        {check.eligible ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200">
                            <BadgeCheck size={12} /> Eligible
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700 ring-1 ring-rose-200">
                            <XCircle size={12} /> Not eligible
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <p className="font-semibold text-slate-800">
                          {check.eligible ? formatRupees(check.maxLoanAmount) : "—"}
                        </p>
                        {check.emi !== null && (
                          <p className="text-[11px] text-slate-400">
                            EMI {formatRupees(check.emi)}/mo
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3 text-[11px] whitespace-nowrap">
                        {check.roi === null ? (
                          <span className="text-amber-700">Rate on request</span>
                        ) : (
                          <>
                            <p className="font-semibold text-slate-700">{check.roi}% p.a.</p>
                            <p className="text-slate-400">
                              {check.tenureMonths ? `${check.tenureMonths} months` : "—"}
                            </p>
                          </>
                        )}
                      </td>
                      <td className="px-5 py-3 text-right">
                        <Link
                          to={checkPath(workspacePath, check.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-600 transition hover:border-[rgb(6,106,156)] hover:text-[rgb(6,106,156)]"
                        >
                          View <ArrowUpRight size={11} />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {latest && (
            <p className="text-[11px] text-slate-400">
              Latest check {latest.checkNo || latest.id.slice(-6)} · {dateTime(latest.checkedAt)} ·{" "}
              {latest.name || "Unnamed"} ({clientKeyOf(latest)})
            </p>
          )}
        </div>
      )}
    </AdminLayout>
  );
};

export default EligibilityClientDetail;
