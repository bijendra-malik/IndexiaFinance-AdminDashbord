import { Calendar, Hash, IndianRupee, LayoutList, Mail, MapPin, Phone, Send } from "lucide-react";
import type { PersonalLoan } from "../../../api/personalLoans";
import { initialsOf } from "../../../utils/auditFormat";
import { DT, INR, KpiTile, LOAN_ICON, STATUS_MAP, V } from "./ui";

/* Hero card: applicant summary aur KPI tiles. */
const ApplicationHero = ({ loan, loanType }: { loan: PersonalLoan; loanType: string }) => {
  const sCfg = STATUS_MAP[loan.status];
  const StatusIcon = sCfg?.icon ?? Send;
  const LoanIcon = LOAN_ICON[loanType] ?? LayoutList;

  return (
    <div className="rounded-3xl overflow-hidden shadow-lg"
      style={{ background: "linear-gradient(135deg,#03405e 0%,#055a84 45%,#0c8a7c 100%)" }}>
      <div className="relative px-8 py-8 overflow-hidden">
        <div className="absolute -top-16 -right-16 w-64 h-64 rounded-full bg-white/[0.04] pointer-events-none" />
        <div className="absolute top-4 right-48 w-32 h-32 rounded-full bg-white/[0.04] pointer-events-none" />
        <div className="absolute -bottom-12 left-1/3 w-48 h-48 rounded-full bg-white/[0.04] pointer-events-none" />

        <div className="relative z-10 flex items-center gap-6">
          <div className="relative shrink-0">
            <div className="w-20 h-20 rounded-2xl flex items-center justify-center text-3xl font-black text-white border-2 border-white/25 shadow-2xl"
              style={{ background: "rgba(255,255,255,0.12)", backdropFilter: "blur(16px)" }}>
              {initialsOf(loan.fullName)}
            </div>
            {sCfg && (
              <div className="absolute -bottom-2 -right-2 w-6 h-6 rounded-full border-[2.5px] border-white flex items-center justify-center shadow-lg"
                style={{ background: sCfg.glow }}>
                <StatusIcon size={10} className="text-white" />
              </div>
            )}
          </div>

          <div className="flex-1 min-w-0">
            <h2 className="text-white text-2xl font-extrabold leading-tight">{loan.fullName ?? "—"}</h2>
            <div className="flex flex-wrap gap-x-6 gap-y-1.5 mt-3">
              {loan.mobile && (
                <a href={`tel:${loan.mobile}`} className="flex items-center gap-1.5 text-white/65 text-[13px] hover:text-white transition">
                  <Phone size={11} className="shrink-0" />{loan.mobile}
                </a>
              )}
              {loan.email && (
                <a href={`mailto:${loan.email}`} className="flex items-center gap-1.5 text-white/65 text-[13px] hover:text-white transition">
                  <Mail size={11} className="shrink-0" />{loan.email}
                </a>
              )}
              {loan.panNumber && (
                <span className="flex items-center gap-1.5 text-white/50 text-[13px] font-mono">
                  <Hash size={11} className="shrink-0" />{loan.panNumber}
                </span>
              )}
            </div>
            <div className="flex flex-wrap gap-2 mt-3">
              {(loan.city || loan.state) && (
                <span className="flex items-center gap-1.5 bg-white/10 text-white/75 text-[11px] font-semibold px-3 py-1 rounded-full border border-white/10">
                  <MapPin size={9} />{[loan.city, loan.state, loan.pincode].filter(Boolean).join(", ")}
                </span>
              )}
              {loan.residenceStatus && (
                <span className="bg-white/10 text-white/75 text-[11px] font-semibold px-3 py-1 rounded-full border border-white/10">
                  {loan.residenceStatus}
                </span>
              )}
              {loan.dob && (
                <span className="flex items-center gap-1.5 bg-white/10 text-white/75 text-[11px] font-semibold px-3 py-1 rounded-full border border-white/10">
                  <Calendar size={9} />{DT(loan.dob)}
                </span>
              )}
            </div>
          </div>

          <div className="hidden xl:flex flex-col items-end gap-2 shrink-0 text-right">
            <div className="bg-white/10 border border-white/15 rounded-2xl px-4 py-3">
              <p className="text-white/40 text-[10px] font-bold uppercase tracking-widest">Applied</p>
              <p className="text-white font-bold text-sm mt-0.5">{DT(loan.createdAt) ?? "—"}</p>
            </div>
            <p className="text-white/30 text-[11px]">Updated {DT(loan.updatedAt) ?? "—"}</p>
          </div>
        </div>
      </div>

      {/* KPI row */}
      <div className="px-6 pb-6 grid grid-cols-2 sm:grid-cols-4 gap-3">
        <KpiTile label="Loan Amount" value={INR(loan.loanAmount) ?? "—"} icon={IndianRupee} color="#22d3ee" sub="Requested" />
        <KpiTile label="Tenure"      value={loan.loanTenure ? `${loan.loanTenure} mo` : "—"} icon={Calendar} color="#4ade80" sub="Months" />
        <KpiTile label="Loan Type"   value={V(loan.loanType) ?? "—"} icon={LoanIcon} color="#c084fc" sub="Category" />
        <KpiTile label="App. ID"     value={`#${loan._id.slice(-8).toUpperCase()}`} icon={Hash} color="#fbbf24" sub="Reference" />
      </div>
    </div>
  );
};

export default ApplicationHero;
