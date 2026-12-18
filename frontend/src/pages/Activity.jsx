import { useEffect, useState } from "react";
import { listActivity } from "@/lib/api";
import { History } from "lucide-react";

const ACTION_STYLES = {
  created: "bg-emerald-50 text-emerald-700 border-emerald-200",
  updated: "bg-indigo-50 text-indigo-700 border-indigo-200",
  dispatched: "bg-amber-50 text-amber-700 border-amber-200",
  deleted: "bg-rose-50 text-rose-700 border-rose-200",
  settings_updated: "bg-slate-100 text-slate-700 border-slate-200",
  logged_in: "bg-slate-100 text-slate-600 border-slate-200",
  password_changed: "bg-slate-100 text-slate-700 border-slate-200",
};

const ACTION_LABELS = {
  created: "Created",
  updated: "Edited",
  dispatched: "Dispatched",
  deleted: "Deleted",
  settings_updated: "Settings",
  logged_in: "Login",
  password_changed: "Password",
};

const formatDateTime = (iso) => {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
};

export default function Activity() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    listActivity(150)
      .then(setLogs)
      .finally(() => setLoading(false));
  }, []);

  const renderRows = () => {
    if (loading) {
      return (
        <tr>
          <td colSpan={4} className="px-6 py-10 text-center text-slate-500">Loading...</td>
        </tr>
      );
    }
    if (logs.length === 0) {
      return (
        <tr>
          <td colSpan={4} className="px-6 py-10 text-center text-slate-500" data-testid="activity-empty">
            No activity yet. Actions like creating orders and dispatching will appear here.
          </td>
        </tr>
      );
    }
    return logs.map((l) => (
      <tr key={l.id} className="hover:bg-slate-50/60" data-testid={`activity-row-${l.id}`}>
        <td className="px-6 py-3 text-xs text-slate-500 whitespace-nowrap">{formatDateTime(l.created_at)}</td>
        <td className="px-6 py-3 text-sm text-slate-700">{l.user_name || l.user_email}</td>
        <td className="px-6 py-3">
          <span
            className={`inline-flex items-center px-2 py-0.5 rounded-full border text-[11px] font-semibold ${
              ACTION_STYLES[l.action] || "bg-slate-100 text-slate-700 border-slate-200"
            }`}
          >
            {ACTION_LABELS[l.action] || l.action}
          </span>
        </td>
        <td className="px-6 py-3 text-sm text-slate-900">{l.description}</td>
      </tr>
    ));
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-lg bg-slate-900 flex items-center justify-center">
          <History className="w-5 h-5 text-white" />
        </div>
        <div>
          <h2 className="font-heading text-2xl font-semibold text-slate-900">Activity Log</h2>
          <p className="text-sm text-slate-500">Who did what and when — orders, clients, dispatches & settings.</p>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-left">
              <tr>
                <th className="px-6 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">When</th>
                <th className="px-6 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">User</th>
                <th className="px-6 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">Action</th>
                <th className="px-6 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100" data-testid="activity-tbody">
              {renderRows()}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
