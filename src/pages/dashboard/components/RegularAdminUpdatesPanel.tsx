import type { AdminActivityUpdate } from "../../../api/dashboard";
import AdminUpdateRow from "./AdminUpdateRow";
import { Panel } from "./DashboardCards";

const RegularAdminUpdatesPanel = ({ updates }: { updates: AdminActivityUpdate[] }) => {
  if (updates.length === 0) return null;

  return (
    <Panel
      className="mb-4"
      title="Admin updates"
      subtitle="Latest notes and recommendations on the products assigned to you"
    >
      <ul className="divide-y divide-slate-100">
        {updates.slice(0, 4).map((update) => (
          <AdminUpdateRow key={update._id} update={update} />
        ))}
      </ul>
      {updates.length > 4 && (
        <p className="border-t border-slate-100 px-5 py-2.5 text-[11px] text-slate-400">
          Showing the 5 most recent of {updates.length} updates.
        </p>
      )}
    </Panel>
  );
};

export default RegularAdminUpdatesPanel;
