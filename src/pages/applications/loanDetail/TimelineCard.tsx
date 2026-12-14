import { Calendar, Hash, RefreshCw } from "lucide-react";
import type { PersonalLoan } from "../../../api/personalLoans";
import { DT, V, type IconComponent } from "./ui";

type Props = {
  loan: PersonalLoan;
  applicationNo: string;
  decidedAt: string | null;
  statusIcon: IconComponent;
};

/* Application timeline/metadata card. */
const TimelineCard = ({ loan, applicationNo, decidedAt, statusIcon: StatusIcon }: Props) => (
  <div id="timeline" className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden scroll-mt-28">
    <div className="px-6 py-4 border-b border-slate-100 bg-gradient-to-r from-slate-50 to-white">
      <p className="text-xs font-bold uppercase tracking-widest text-slate-400">Application Timeline</p>
    </div>
    <div className="grid grid-cols-2 md:grid-cols-4 divide-x divide-y md:divide-y-0 divide-slate-100">
      {[
        { icon: Hash,       label: "Application No", value: applicationNo,                    mono: true  },
        { icon: Hash,       label: "Application ID", value: loan._id,                  mono: true  },
        { icon: Calendar,   label: "Applied On",     value: DT(loan.createdAt) ?? "—", mono: false },
        ...(decidedAt ? [{ icon: StatusIcon, label: "Decision On", value: DT(decidedAt) ?? "—", mono: false }] : []),
        { icon: RefreshCw,  label: "Last Updated",   value: DT(loan.updatedAt) ?? "—", mono: false },
        { icon: StatusIcon, label: "Current Status", value: loan.status,               mono: false },
      ].map(({ icon: Icon, label: l, value: v, mono }) => (
        <div key={l} className="px-5 py-4 flex items-start gap-3">
          <div className="w-7 h-7 rounded-lg bg-slate-100 flex items-center justify-center shrink-0 mt-0.5">
            <Icon size={13} className="text-slate-400" />
          </div>
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-1">{l}</p>
            <p className={`text-xs font-semibold text-slate-700 break-all ${mono ? "font-mono" : ""}`}>{v}</p>
          </div>
        </div>
      ))}
    </div>
    {V(loan.adminNote) && (
      <div className="border-t border-slate-100 px-6 py-4">
        <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-1">
          {loan.status === "Rejected" ? "Rejection note" : "Review note"}
        </p>
        <p className="text-sm text-slate-700 leading-relaxed">{loan.adminNote}</p>
      </div>
    )}
  </div>
);

export default TimelineCard;
