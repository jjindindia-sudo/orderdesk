export default function StatusBadge({ status }) {
  const styles = {
    Pending: { wrap: "bg-amber-50 text-amber-700 border-amber-200", dot: "bg-amber-500" },
    Partial: { wrap: "bg-indigo-50 text-indigo-700 border-indigo-200", dot: "bg-indigo-500" },
    Dispatched: { wrap: "bg-emerald-50 text-emerald-700 border-emerald-200", dot: "bg-emerald-500" },
  };
  const s = styles[status] || { wrap: "bg-slate-50 text-slate-700 border-slate-200", dot: "bg-slate-400" };

  return (
    <span
      data-testid={`status-badge-${status?.toLowerCase()}`}
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${s.wrap}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full mr-1.5 ${s.dot}`} />
      {status}
    </span>
  );
}
