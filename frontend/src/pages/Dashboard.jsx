import { useEffect, useState, useCallback } from "react";
import { listOrders, reportSummary } from "@/lib/api";
import { formatINR, formatNumber, formatDate } from "@/lib/format";
import StatusBadge from "@/components/StatusBadge";
import AddOrderDialog from "@/components/AddOrderDialog";
import AddClientDialog from "@/components/AddClientDialog";
import {
  TrendingUp,
  Clock,
  CheckCircle2,
  Users,
  ArrowUpRight,
} from "lucide-react";
import { Link } from "react-router-dom";

const KpiCard = ({ icon: Icon, label, value, sub, accent, testid }) => (
  <div
    data-testid={testid}
    className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm hover:shadow-md transition-shadow"
  >
    <div className="flex items-start justify-between">
      <div>
        <div className="text-[11px] uppercase tracking-[0.15em] text-slate-500 font-semibold">
          {label}
        </div>
        <div className="font-num text-2xl font-semibold text-slate-900 mt-2">{value}</div>
        {sub && <div className="text-xs text-slate-500 mt-1">{sub}</div>}
      </div>
      <div
        className={`w-10 h-10 rounded-lg flex items-center justify-center ${accent}`}
      >
        <Icon className="w-5 h-5" strokeWidth={2} />
      </div>
    </div>
  </div>
);

export default function Dashboard() {
  const [summary, setSummary] = useState(null);
  const [recent, setRecent] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const [s, orders] = await Promise.all([reportSummary(), listOrders()]);
      setSummary(s);
      setRecent(orders.slice(0, 6));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-8">
      {/* Hero / Action bar */}
      <section className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-6 md:p-8">
        <div className="absolute inset-0 grid-bg opacity-60 pointer-events-none" />
        <div className="relative flex flex-col md:flex-row md:items-end md:justify-between gap-4">
          <div>
            <div className="text-[11px] uppercase tracking-[0.2em] text-slate-500 font-semibold">
              Welcome back
            </div>
            <h2 className="font-heading text-3xl sm:text-4xl font-bold text-slate-900 mt-1">
              Sales Order Control Room
            </h2>
            <p className="text-slate-600 mt-2 max-w-xl text-sm">
              Track every order, dispatch in parts, and know exactly which party owes
              how much — at a glance.
            </p>
          </div>
          <div className="flex gap-2 flex-wrap">
            <AddClientDialog onCreated={load} triggerVariant="outline" />
            <AddOrderDialog onCreated={load} />
          </div>
        </div>
      </section>

      {/* KPIs */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <KpiCard
          testid="kpi-total-value"
          icon={TrendingUp}
          label="Total Sales Order Value"
          value={loading ? "—" : formatINR(summary?.total_value)}
          sub={`${summary?.total_orders ?? 0} orders`}
          accent="bg-slate-900 text-white"
        />
        <KpiCard
          testid="kpi-pending-value"
          icon={Clock}
          label="Pending Value"
          value={loading ? "—" : formatINR(summary?.pending_value)}
          sub={`${(summary?.pending_count ?? 0) + (summary?.partial_count ?? 0)} active`}
          accent="bg-amber-50 text-amber-700"
        />
        <KpiCard
          testid="kpi-dispatched-value"
          icon={CheckCircle2}
          label="Dispatched Value"
          value={loading ? "—" : formatINR(summary?.dispatched_value)}
          sub={`${summary?.dispatched_count ?? 0} completed`}
          accent="bg-emerald-50 text-emerald-700"
        />
        <KpiCard
          testid="kpi-clients"
          icon={Users}
          label="Clients"
          value={loading ? "—" : formatNumber(summary?.client_count)}
          sub="Active parties"
          accent="bg-indigo-50 text-indigo-700"
        />
      </section>

      {/* Recent orders */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div>
            <h3 className="font-heading text-base font-semibold text-slate-900">
              Recent Sales Orders
            </h3>
            <p className="text-xs text-slate-500">Latest 6 orders</p>
          </div>
          <Link
            to="/orders"
            data-testid="view-all-orders-link"
            className="text-sm text-slate-700 hover:text-slate-900 inline-flex items-center gap-1 font-medium"
          >
            View all <ArrowUpRight className="w-4 h-4" />
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-left">
              <tr>
                <th className="px-6 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">Order #</th>
                <th className="px-6 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">Party</th>
                <th className="px-6 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">Item</th>
                <th className="px-6 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">Date</th>
                <th className="px-6 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider text-right">Total</th>
                <th className="px-6 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {recent.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-10 text-center text-slate-500" data-testid="recent-empty">
                    No orders yet. Click <span className="font-medium text-slate-700">New Sales Order</span> to create one.
                  </td>
                </tr>
              ) : (
                recent.map((o) => (
                  <tr key={o.id} className="hover:bg-slate-50/60" data-testid={`recent-order-row-${o.order_no}`}>
                    <td className="px-6 py-3 font-mono text-xs text-slate-700">{o.order_no}</td>
                    <td className="px-6 py-3 text-slate-900 font-medium">{o.client_name}</td>
                    <td className="px-6 py-3 text-slate-600">
                      {o.items?.[0]?.item || "—"}
                      {o.items?.length > 1 && (
                        <span className="ml-1 text-xs text-slate-400">+{o.items.length - 1} more</span>
                      )}
                    </td>
                    <td className="px-6 py-3 text-slate-600">{formatDate(o.order_date)}</td>
                    <td className="px-6 py-3 text-right font-num font-medium text-slate-900">{formatINR(o.total)}</td>
                    <td className="px-6 py-3"><StatusBadge status={o.status} /></td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
