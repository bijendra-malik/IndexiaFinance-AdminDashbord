import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  ArrowLeft, Check, Copy, Mail, Phone, RefreshCw, Send, ShieldAlert, Trash2, XCircle,
} from "lucide-react";
import AdminLayout from "../../components/layout/AdminLayout";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { getLoanTypeLabel, loanSlugFromRouteParam } from "../../constants/loanTypes";
import {
  addLoanUpdateBySlug,
  deleteLoanBySlug,
  getLoanBySlug,
  getApiErrorMessage,
  MINIMUM_CREDIT_SCORE,
  updateLoanStatusBySlug,
  type LoanStatus,
  type PersonalLoan,
} from "../../api/personalLoans";
import { fetchReviews, type ReviewRecord } from "../../api/adminReviews";
import type { AdminActivityUpdate } from "../../api/adminActivity";
import AdminUpdatesCard from "./loanDetail/AdminUpdatesCard";
import ApplicationHero from "./loanDetail/ApplicationHero";
import StatusPanel from "./loanDetail/StatusPanel";
import TimelineCard from "./loanDetail/TimelineCard";
import DecisionDialogs from "./loanDetail/DecisionDialogs";
import { buildDisplayedFields, buildNavItems } from "./loanDetail/fields";
import { ApplicantSections } from "./loanDetail/sections/ApplicantSections";
import { EmploymentSections, ProfessionalSections } from "./loanDetail/sections/EmploymentSections";
import { BusinessSections, BusinessLoanSections } from "./loanDetail/sections/BusinessSections";
import { PropertySections } from "./loanDetail/sections/PropertySections";
import { LiabilitiesSection } from "./loanDetail/sections/LiabilitiesSection";
import { AdditionalDetails } from "./loanDetail/sections/AdditionalDetails";
import type { SectionProps } from "./loanDetail/sections/shared";
import { DT, STATUS_MAP, V, flattenDetail, toLabel, useActiveSection } from "./loanDetail/ui";

// ── Page ──────────────────────────────────────────────────────────────────────
const LoanApplicationDetail = () => {
  const { loanType: loanRouteSegment, id } = useParams<{ loanType: string; id: string }>();
  /* URL product ka naam bhejta hai (personalloan), API slug maangti hai. */
  const loanType = loanSlugFromRouteParam(loanRouteSegment) ?? loanRouteSegment ?? "";
  const navigate = useNavigate();
  const { showToast } = useToast();
  const label    = getLoanTypeLabel(loanType ?? "");
  const { admin, canAccessLoan, isSuperAdmin, isSubAdmin, can, dashboardPath } = useAuth();
  const allowed  = canAccessLoan(loanType);
  /*
  Status finalise karna sirf super admin ka kaam nahi — sub admin isi liye banta
  hai. `loans.decide` permission wala sub admin bhi decision le sakta hai.
  Normal admin apne assigned product par status update kar sakta hai (backend
  guard bhi wahi rule lagata hai); uske status change par sub admin aur super
  admin ko notification jaata hai.
  */
  const canDecide = isSuperAdmin || can("loans.decide");
  const canUpdateStatus = canDecide || !isSubAdmin;
  /*
  `/reviews` sirf `updates.view` wale reviewer ke liye khula hai. Normal admin
  (jaise franchise admin) review queue nahi chalata, isliye uska request 403 hi
  laata tha — uske apne updates ka feedback notifications me aata hai.
  */
  const canReadReviews = isSuperAdmin || (isSubAdmin && can("updates.view"));

  const [loan,  setLoan]  = useState<PersonalLoan | null>(null);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [pendingDelete, setPendingDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [pendingStatus, setPendingStatus] = useState<LoanStatus | null>(null);
  const [statusNote, setStatusNote] = useState("");
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const [updateText, setUpdateText] = useState("");
  const [isAddingUpdate, setIsAddingUpdate] = useState(false);
  const [updateSuggestedStatus, setUpdateSuggestedStatus] = useState<LoanStatus | "">("");
  const [reviews, setReviews] = useState<Record<string, ReviewRecord>>({});
  /*
  Sub admin / super admin ka review action isi page se — wahi dialog jo Review
  Queue me hai, isliye kaam dekhne ke liye page badalna nahi padta.
  */
  const [reviewing, setReviewing] = useState<AdminActivityUpdate | null>(null);

  const load = async () => {
    if (!id || !loanType || !allowed) return;
    setError("");
    try {
      const [loanData, reviewData] = await Promise.all([
        getLoanBySlug(loanType, id),
        canReadReviews ? fetchReviews().catch(() => ({})) : Promise.resolve({} as Record<string, ReviewRecord>)
      ]);
      setLoan(loanData);
      setReviews(reviewData);
    }
    catch (err) { setError(getApiErrorMessage(err, "Unable to load.")); }
  };
  useEffect(() => { load(); }, [id, loanType]); // eslint-disable-line

  /*
  Score snapshot stored ON THIS APPLICATION at submit time. Not the customer's
  current account score: a re-check for a later loan updates the account and
  must never rewrite this application's score.
  */
  const creditScore = loan?.creditScore ?? null;
  const creditScoreText = creditScore == null ? "Not recorded for this application" : `${creditScore} / 900`;
  const isCreditEligible = creditScore != null &&
    Boolean(loan?.creditEligible ?? creditScore >= MINIMUM_CREDIT_SCORE);
  const creditEligibilityText = creditScore == null
    ? "Not recorded for this application"
    : isCreditEligible
      ? `Eligible (minimum ${MINIMUM_CREDIT_SCORE})`
      : `Not eligible (below ${MINIMUM_CREDIT_SCORE})`;

  /*
  Backend runs a 24-hour eligibility window from the score check
  (`creditEligibilityExpiresAt` on the snapshot). Ineligible scores and very
  old snapshots have no window, so fall back to an explicit text.
  */
  const creditExpiryText = creditScore == null
    ? "Not recorded for this application"
    : loan?.creditEligibilityExpiresAt
      ? DT(loan.creditEligibilityExpiresAt)
      : isCreditEligible
        ? "Not recorded for this application"
        : `Not applicable — below ${MINIMUM_CREDIT_SCORE}`;

  /* Source channel: franchise sale (FRN code) vs direct customer. */
  const channelText = loan?.franchiseCode
    ? `Franchise — ${loan.franchiseCode}`
    : loan?.franchise
      ? "Franchise"
      : "Direct customer";

  /* Decision stamp — approvedAt for approvals, rejectedAt for rejections. */
  const decidedAt = loan?.approvedAt ?? loan?.rejectedAt ?? null;
  const applicationNo = loan
    ? (loan.applicationNo ?? `#${loan._id.slice(-8).toUpperCase()}`)
    : "";

  /* Newest first so the history reads correctly even for older records. */
  const adminUpdates = [...(loan?.adminUpdates ?? [])].sort(
    (a, b) => new Date(b.addedAt || 0).getTime() - new Date(a.addedAt || 0).getTime()
  );

  const copyId = async () => {
    if (!loan) return;
    try {
      await navigator.clipboard.writeText(loan._id);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch { /* clipboard unavailable */ }
  };

  // ── Delete application ────────────────────────────────────────────────────
  const handleDelete = async () => {
    if (!loan || !loanType) return;
    setIsDeleting(true);
    try {
      await deleteLoanBySlug(loanType, loan._id);
      showToast(`${label} application deleted`, "success");
      navigate(`/applications/${loanType}`, { replace: true });
    } catch (err) {
      showToast(getApiErrorMessage(err, "Unable to delete this application."), "error");
      setIsDeleting(false);
      setPendingDelete(false);
    }
  };

  const handleStatusUpdate = async () => {
    if (!loan || !loanType || !pendingStatus) return;
    setIsUpdatingStatus(true);
    try {
      const updatedLoan = await updateLoanStatusBySlug(
        loanType,
        loan._id,
        pendingStatus,
        statusNote.trim()
      );
      setLoan(updatedLoan);
      showToast(`Application marked ${pendingStatus.toLowerCase()}.`, "success");
      setPendingStatus(null);
      setStatusNote("");
    } catch (err) {
      showToast(getApiErrorMessage(err, "Unable to update this application's status."), "error");
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const handleAddUpdate = async () => {
    if (!loan || !loanType || (!updateText.trim() && !updateSuggestedStatus)) return;
    setIsAddingUpdate(true);
    try {
      const updatedLoan = await addLoanUpdateBySlug(
        loanType,
        loan._id,
        updateText.trim(),
        updateSuggestedStatus
      );
      setLoan(updatedLoan);
      setUpdateText("");
      setUpdateSuggestedStatus("");
      showToast("Update added successfully.", "success");
    } catch (err) {
      showToast(getApiErrorMessage(err, "Unable to add update."), "error");
    } finally {
      setIsAddingUpdate(false);
    }
  };

  const nextStatuses: LoanStatus[] =
    loan?.status === "Submitted"
      ? ["Pending", "Approved", "Rejected"]
      : loan?.status === "Pending"
        ? ["Approved", "Rejected"]
        : [];

  const isBiz   = loanType === "business-loan";
  const sCfg    = loan ? (STATUS_MAP[loan.status] ?? STATUS_MAP.Submitted) : null;
  const StatusIcon = sCfg?.icon ?? Send;

  const existingBanks = loan ? [...(loan.existingBanks ?? []), ...(loan.otherBankList ?? [])].filter(Boolean) : [];
  const existingLoans = loan ? [...(loan.existingLoanTypes ?? []), ...(loan.otherLoanList ?? [])].filter(Boolean) : [];

  const transactionBankValue = loan?.transactionBankName;
  const transactionBanks: string[] = Array.isArray(transactionBankValue)
    ? transactionBankValue.filter((bank): bank is string => typeof bank === "string" && Boolean(bank.trim()))
    : typeof transactionBankValue === "object" && transactionBankValue !== null
      ? transactionBankValue.banks?.filter((bank) => Boolean(bank?.trim())) ?? loan?.transactionBanks ?? []
      : loan?.transactionBanks ??
        (typeof transactionBankValue === "string" && transactionBankValue !== "Other"
          ? transactionBankValue.split(",").map((bank) => bank.trim()).filter(Boolean)
          : []);
  const transactionBankDisplayName =
    typeof transactionBankValue === "object" && transactionBankValue !== null && !Array.isArray(transactionBankValue)
      ? transactionBankValue.displayName ?? loan?.transactionBankDisplayName ?? transactionBanks.join(", ")
      : typeof transactionBankValue === "string"
        ? transactionBankValue === "Other"
          ? V(loan?.transactionBankOther) ?? loan?.transactionBankDisplayName ?? "Other"
          : loan?.transactionBankDisplayName ?? transactionBankValue
        : loan?.transactionBankDisplayName ?? (transactionBanks.length > 1 ? "Multiple Transaction Banks" : transactionBanks[0] ?? null);

  // ── Section flags + fields already displayed in curated sections ──────────
  const sectionFlags = {
    salaried: loan?.employmentType === "Salaried",
    business: !isBiz && loan?.employmentType === "Self Employed - Business",
    professional: !isBiz && loan?.employmentType === "Self Employed - Professional",
    lease: Boolean(loan?.monthlyLeaseIncome || loan?.leasePropertyMarketValue),
    buyingProperty: Boolean(loan?.buyingPropertyType || loan?.buyingPropertyMarketValue),
    isBiz,
    liabilities: Boolean(
      loan &&
        (loan.existingEMI != null ||
          loan.existingLoanAmount != null ||
          existingBanks.length > 0 ||
          existingLoans.length > 0)
    ),
    /* Co-applicant section sirf tab dikhta hai jab data aawe. Product support
       backend config par hai — frontend ko product list rakhne ki zaroorat nahi. */
    coApplicant: Boolean(
      loan &&
        (loan.coApplicantFullName ||
          loan.coApplicantMobile ||
          loan.coApplicantEmail ||
          loan.coApplicantDob ||
          loan.coApplicantPan ||
          loan.coApplicantIncome ||
          loan.coApplicantEmi)
    ),
  };

  const displayedFields = buildDisplayedFields(loan, sectionFlags);

  const extraFields = loan
    ? Object.entries(loan)
        .filter(([key, value]) => !displayedFields.has(key) && value !== "" && value !== null && value !== undefined)
        .flatMap(([key, value]) => flattenDetail(toLabel(key), value))
    : [];

  const flags = { ...sectionFlags, extra: extraFields.length > 0 };
  const navItems = buildNavItems(flags);

  /* Section components ko ek hi set of values chahiye. */
  const sectionProps: SectionProps = {
    loan: loan!,
    flags,
    transactionBanks,
    transactionBankDisplayName,
    existingBanks,
    existingLoans,
    creditScoreText,
    creditEligibilityText,
    creditExpiryText,
    channelText,
    applicationNo,
  };

  const activeSection = useActiveSection(navItems.map((n) => n.id));

  const jumpTo = (sectionId: string) => {
    document.getElementById(sectionId)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  // ── Not assigned to this admin ───────────────────────────────────────────
  if (!allowed) return (
    <AdminLayout>
      <div className="mx-auto mt-10 max-w-lg rounded-2xl border border-amber-200 bg-white p-8 text-center shadow-sm">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-500">
          <ShieldAlert size={22} />
        </div>
        <h2 className="mt-3 text-base font-semibold text-slate-800">No access to {label}</h2>
        <p className="mt-1 text-sm text-slate-500">
          This application belongs to a product your super admin has not assigned to you.
        </p>
        <button onClick={() => navigate(dashboardPath)}
          className="mt-4 inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:brightness-110"
          style={{ background: "linear-gradient(135deg,rgb(6,106,156),rgb(38,174,144))" }}>
          Back to dashboard
        </button>
      </div>
    </AdminLayout>
  );

  // ── Loading ───────────────────────────────────────────────────────────────
  if (!loan && !error) return (
    <AdminLayout>
      <div className="animate-pulse space-y-5">
        <div className="flex items-center gap-3"><div className="w-9 h-9 rounded-xl bg-slate-100" /><div className="h-8 w-52 rounded-xl bg-slate-100" /></div>
        <div className="h-52 rounded-3xl bg-slate-100" />
        <div className="grid grid-cols-4 gap-4">{Array.from({length:4}).map((_,i)=><div key={i} className="h-24 rounded-2xl bg-slate-100"/>)}</div>
        <div className="h-48 rounded-2xl bg-slate-100" />
        <div className="h-44 rounded-2xl bg-slate-100" />
      </div>
    </AdminLayout>
  );

  // ── Error ─────────────────────────────────────────────────────────────────
  if (error) return (
    <AdminLayout>
      <div className="flex flex-col items-center py-32 gap-5 text-center">
        <div className="w-20 h-20 rounded-3xl bg-red-50 flex items-center justify-center shadow-sm">
          <XCircle size={32} className="text-red-400" />
        </div>
        <div>
          <p className="text-lg font-bold text-slate-700">Unable to load application</p>
          <p className="text-sm text-slate-400 mt-1 max-w-xs">{error}</p>
        </div>
        <button onClick={load}
          className="flex items-center gap-2 px-6 py-3 text-sm font-bold rounded-xl bg-white border border-slate-200 shadow hover:shadow-md transition">
          <RefreshCw size={14} /> Try again
        </button>
      </div>
    </AdminLayout>
  );

  return (
    <AdminLayout>

      {/* ── Nav bar ── */}
      <div className="flex items-center gap-3 mb-6">
        <button onClick={() => navigate(-1)}
          className="w-9 h-9 flex items-center justify-center rounded-xl bg-white border border-slate-200 shadow-sm hover:bg-slate-50 transition shrink-0">
          <ArrowLeft size={15} className="text-slate-500" />
        </button>
        <div className="flex-1 min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-widest text-slate-400">Loan Application</p>
          <h1 className="text-xl font-extrabold text-slate-900 leading-tight">{label}</h1>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-1.5">
          {loan!.mobile && (
            <a href={`tel:${loan!.mobile}`}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-slate-200 shadow-sm text-xs font-semibold text-slate-600 hover:text-[#066a9c] transition">
              <Phone size={13} /> Call
            </a>
          )}
          {loan!.email && (
            <a href={`mailto:${loan!.email}`}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-slate-200 shadow-sm text-xs font-semibold text-slate-600 hover:text-[#066a9c] transition">
              <Mail size={13} /> Email
            </a>
          )}
          <button onClick={copyId}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-slate-200 shadow-sm text-xs font-semibold text-slate-600 hover:text-[#066a9c] transition">
            {copied ? <Check size={13} /> : <Copy size={13} />}
            {copied ? "Copied" : "Copy ID"}
          </button>
        </div>
        {sCfg && (
          <div className="flex items-center gap-2 px-4 py-2 rounded-full text-sm font-bold shadow-sm"
            style={{ background: sCfg.bg, color: sCfg.text, boxShadow: `0 0 0 1.5px ${sCfg.ring}` }}>
            <StatusIcon size={14} />
            {loan!.status}
          </div>
        )}
      </div>

      <div className="space-y-5">

        <StatusPanel
          loan={loan!}
          decidedAt={decidedAt}
          canDecide={canDecide}
          canUpdateStatus={canUpdateStatus}
          nextStatuses={nextStatuses}
          onPickStatus={setPendingStatus}
        />

        {/*
        Admin updates. Super admin reviews the full history only — adding
        follow-ups is the assigned admin's job. The card stays hidden for a
        super admin when no admin has touched the application yet.
        */}
        {(!isSuperAdmin || adminUpdates.length > 0) && (
          <AdminUpdatesCard
            loan={loan!}
            loanType={loanType}
            updates={adminUpdates}
            reviews={reviews}
            isSuperAdmin={isSuperAdmin}
            viewerName={admin?.name}
            can={can}
            updateText={updateText}
            onUpdateTextChange={setUpdateText}
            suggestedStatus={updateSuggestedStatus}
            onSuggestedStatusChange={setUpdateSuggestedStatus}
            isAdding={isAddingUpdate}
            onAdd={() => void handleAddUpdate()}
            onReview={setReviewing}
          />
        )}

        <ApplicationHero loan={loan!} loanType={loanType} />

        {/* ── Section navigation (sticky) ── */}
        <nav className="sticky top-0 z-20">
          <div className="scrollbar-hidden flex items-center gap-1.5 overflow-x-auto rounded-2xl border border-slate-200/90 bg-white/95 px-2.5 py-2 shadow-[0_8px_24px_rgba(15,23,42,0.08)] backdrop-blur-md">
            <span className="shrink-0 border-r border-slate-200 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-[0.14em] text-slate-400">
              Sections
            </span>
            {navItems.map((item, index) => (
              <button
                key={item.id}
                onClick={() => jumpTo(item.id)}
                aria-current={activeSection === item.id ? "location" : undefined}
                className={`group inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-xs font-bold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 focus-visible:ring-offset-2 ${
                  activeSection === item.id
                    ? "text-white shadow-md shadow-sky-900/15"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
                style={activeSection === item.id
                  ? { background: "linear-gradient(135deg,#066a9c,#26ae90)" }
                  : undefined}
              >
                <span className={`font-mono text-[10px] tabular-nums ${
                  activeSection === item.id ? "text-white/70" : "text-slate-400 group-hover:text-slate-500"
                }`}>
                  {String(index + 1).padStart(2, "0")}
                </span>
                {item.label}
              </button>
            ))}
          </div>
        </nav>

        <ApplicantSections {...sectionProps} />
        <EmploymentSections {...sectionProps} />
        <BusinessSections {...sectionProps} />
        <ProfessionalSections {...sectionProps} />
        <PropertySections {...sectionProps} />
        <BusinessLoanSections {...sectionProps} />

        <AdditionalDetails label={label} fields={extraFields} />
        <LiabilitiesSection {...sectionProps} />

        <TimelineCard
          loan={loan!}
          applicationNo={applicationNo}
          decidedAt={decidedAt}
          statusIcon={StatusIcon}
        />

        {/* ════════════ DANGER ZONE ═════════════════════════════════════════ */}
        {isSuperAdmin && (
          <div className="bg-white rounded-2xl border border-red-200 p-5 shadow-sm">
            <h3 className="text-sm font-semibold text-red-700 mb-1">Danger Zone</h3>
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <p className="text-sm text-slate-500">
                Permanently delete this application and all of its saved details. This cannot be undone.
              </p>
              <button
                onClick={() => setPendingDelete(true)}
                className="flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-red-600 border border-red-200 hover:bg-red-50 rounded-xl transition"
              >
                <Trash2 size={15} />
                Delete Application
              </button>
            </div>
          </div>
        )}

      </div>

      <DecisionDialogs
        loan={loan}
        label={label}
        pendingDelete={pendingDelete}
        isDeleting={isDeleting}
        onConfirmDelete={() => void handleDelete()}
        onCancelDelete={() => setPendingDelete(false)}
        reviewing={reviewing}
        reviews={reviews}
        onCloseReview={() => setReviewing(null)}
        onReviewsSaved={(records) => {
          setReviews(records);
          setReviewing(null);
          /* Decision ke baad status/timeline server se refresh. */
          void load();
        }}
        pendingStatus={pendingStatus}
        isUpdatingStatus={isUpdatingStatus}
        statusNote={statusNote}
        onStatusNoteChange={setStatusNote}
        onConfirmStatus={() => void handleStatusUpdate()}
        onCancelStatus={() => {
          /* Note sirf reject dialog clear karta hai — pehle bhi wahi hota tha. */
          if (pendingStatus === "Rejected") setStatusNote("");
          setPendingStatus(null);
        }}
      />
    </AdminLayout>
  );
};

export default LoanApplicationDetail;
