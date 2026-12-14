import { ShieldAlert } from "lucide-react";
import { DT, V } from "./ui";

/* Page ke top par rejection ki wajah — taaki admin ko turant dikhe. */
const RejectionBanner = ({ note, decidedAt }: { note?: string; decidedAt?: string | null }) => (
  <section aria-label="Rejection reason" className="rounded-2xl border-l-[6px] border-rose-500 bg-rose-50 px-5 py-4 ring-1 ring-rose-200 shadow-sm">
    <div className="flex items-start gap-3">
      <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-600">
        <ShieldAlert size={18} />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-[0.12em] text-white">
            Rejected
          </span>
          <span className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-rose-700">
            Reason
          </span>
          {decidedAt && (
            <span className="ml-auto text-[11px] font-semibold text-rose-700/60">
              {DT(decidedAt)}
            </span>
          )}
        </div>
        <p className="mt-2 rounded-xl border border-rose-200 bg-white px-3 py-2 text-sm font-bold leading-relaxed text-rose-900 break-words">
          {V(note) ?? "No rejection reason was saved for this application."}
        </p>
      </div>
    </div>
  </section>
);

export default RejectionBanner;
