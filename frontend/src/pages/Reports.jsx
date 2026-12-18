import { useEffect, useState, useCallback } from "react";
import {
  reportPendingByParty,
  reportPendingByValue,
  reportSummary,
  getCompanySettings,
} from "@/lib/api";
import { downloadCSV } from "@/lib/csv";
import { Button } from "@/components/ui/button";
import { formatINR, formatNumber, formatDate } from "@/lib/format";
import StatusBadge from "@/components/StatusBadge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { TrendingUp, Clock, CheckCircle2, ListOrdered, Download, MessageCircle, Mail } from "lucide-react";

const Stat = ({ icon: Icon, label, value, sub, accent }) => (
  <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
    <div className="flex items-start justify-between">
      <div>
        <div className="text-[11px] uppercase tracking-[0.15em] text-slate-500 font-semibold">{label}</div>
        <div className="font-num text-2xl font-semibold text-slate-900 mt-2">{value}</div>
        {sub && <div className="text-xs text-slate-500 mt-1">{sub}</div>}
      </div>
      <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${accent}`}>
        <Icon className="w-5 h-5" />
      </div>
    </div>
  </div>
);

export default function Reports() {
  const [summary, setSummary] = useState(null);
  const [byParty, setByParty] = useState([]);
  const [byValue, setByValue] = useState([]);
  const [company, setCompany] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const [s, p, v, c] = await Promise.all([
        reportSummary(),
        reportPendingByParty(),
        reportPendingByValue(),
        getCompanySettings(),
      ]);
      setSummary(s);
      setByParty(p);
      setByValue(v);
      setCompany(c);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const companyName = company?.name || "JJ Industries";

  const nudgeText = (r) =>
    `Dear ${r.client_name},\n\nGentle reminder from ${companyName}: you have ${r.order_count} pending sales order(s) with a pending value of ${formatINR(r.pending_value)}.\nKindly confirm the dispatch / delivery schedule.\n\nThank you,\n${companyName}`;

  const openWhatsApp = (r) => {
    let digits = (r.phone || "").replace(/\D/g, "");
    if (digits.length === 10) digits = "91" + digits;
    window.open(`https://wa.me/${digits}?text=${encodeURIComponent(nudgeText(r))}`, "_blank");
  };

  const openEmail = (r) => {
    const subject = `Pending Sales Orders — ${companyName}`;
    window.location.href = `mailto:${encodeURIComponent(r.email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(nudgeText(r))}`;
  };

  const exportPartyCSV = () =>
    downloadCSV(
      "pending-by-party.csv",
      ["Party", "Orders", "Pending Qty", "Pending Value (INR)"],
      byParty.map((r) => [r.client_name, r.order_count, r.pending_qty, r.pending_value])
    );

  const exportValueCSV = () =>
    downloadCSV(
      "pending-by-value.csv",
      ["Order #", "Party", "Date", "Status", "Pending Qty", "Pending Value (INR)"],
      byValue.map((o) => [
        o.order_no,
        o.client_name,
        o.order_date,
        o.status,
        (o.items || []).reduce((s, it) => s + (it.pending_qty || 0), 0),
        o.pending_value,
      ])
    );

  return (
    <div className="space-y-8">
      <div>
        <h2 className="font-heading text-2xl font-semibold text-slate-900">Reports & Insights</h2>
        <p className="text-sm text-slate-500 mt-1">
          Total sales order value, pending orders party-wise and value-wise.
        </p>
      </div>

      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <Stat
          icon={TrendingUp}
          label="Total SO Value"
          value={loading ? "—" : formatINR(summary?.total_value)}
          sub={`${summary?.total_orders ?? 0} orders`}
          accent="bg-slate-900 text-white"
        />
        <Stat
          icon={Clock}
          label="Pending Value"
          value={loading ? "—" : formatINR(summary?.pending_value)}
          sub={`${(summary?.pending_count ?? 0) + (summary?.partial_count ?? 0)} active`}
          accent="bg-amber-50 text-amber-700"
        />
        <Stat
          icon={CheckCircle2}
          label="Dispatched Value"
          value={loading ? "—" : formatINR(summary?.dispatched_value)}
          sub={`${summary?.dispatched_count ?? 0} completed`}
          accent="bg-emerald-50 text-emerald-700"
        />
        <Stat
          icon={ListOrdered}
          label="Pending / Partial Orders"
          value={loading ? "—" : formatNumber((summary?.pending_count ?? 0) + (summary?.partial_count ?? 0))}
          sub="To be dispatched"
          accent="bg-indigo-50 text-indigo-700"
        />
      </section>

      <Tabs defaultValue="party" className="w-full">
        <TabsList className="bg-slate-100">
          <TabsTrigger value="party" data-testid="tab-by-party">Pending by Party</TabsTrigger>
          <TabsTrigger value="value" data-testid="tab-by-value">Pending by Value</TabsTrigger>
        </TabsList>

        <TabsContent value="party" className="mt-4">
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
              <div>
                <h3 className="font-heading text-base font-semibold text-slate-900">Pending — Party-wise</h3>
                <p className="text-xs text-slate-500">Grouped by client, sorted by pending value</p>
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={exportPartyCSV}
                disabled={byParty.length === 0}
                data-testid="export-party-csv-btn"
                className="border-slate-200"
              >
                <Download className="w-3.5 h-3.5 mr-1.5" /> Export CSV
              </Button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-left">
                  <tr>
                    <th className="px-6 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">Party</th>
                    <th className="px-6 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider text-right">Orders</th>
                    <th className="px-6 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider text-right">Pending Qty</th>
                    <th className="px-6 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider text-right">Pending Value</th>
                    <th className="px-6 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider text-center">Nudge</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100" data-testid="party-tbody">
                  {byParty.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-6 py-10 text-center text-slate-500" data-testid="party-empty">
                        No pending orders.
                      </td>
                    </tr>
                  ) : (
                    byParty.map((r) => (
                      <tr key={r.client_id} className="hover:bg-slate-50/60" data-testid={`party-row-${r.client_id}`}>
                        <td className="px-6 py-3 font-medium text-slate-900">{r.client_name}</td>
                        <td className="px-6 py-3 text-right font-num text-slate-700">{r.order_count}</td>
                        <td className="px-6 py-3 text-right font-num text-slate-700">{formatNumber(r.pending_qty)}</td>
                        <td className="px-6 py-3 text-right font-num font-semibold text-amber-700">{formatINR(r.pending_value)}</td>
                        <td className="px-6 py-3 text-center">
                          <div className="inline-flex items-center gap-1">
                            <Button
                              size="sm"
                              variant="ghost"
                              disabled={!r.phone}
                              onClick={() => openWhatsApp(r)}
                              data-testid={`whatsapp-nudge-${r.client_id}`}
                              title={r.phone ? `WhatsApp ${r.phone}` : "No phone number on client"}
                              className="h-8 w-8 p-0 text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 disabled:opacity-30"
                            >
                              <MessageCircle className="w-4 h-4" />
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              disabled={!r.email}
                              onClick={() => openEmail(r)}
                              data-testid={`email-nudge-${r.client_id}`}
                              title={r.email ? `Email ${r.email}` : "No email on client"}
                              className="h-8 w-8 p-0 text-indigo-600 hover:text-indigo-700 hover:bg-indigo-50 disabled:opacity-30"
                            >
                              <Mail className="w-4 h-4" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="value" className="mt-4">
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
              <div>
                <h3 className="font-heading text-base font-semibold text-slate-900">Pending — Value-wise</h3>
                <p className="text-xs text-slate-500">Each pending order sorted by pending value (high to low)</p>
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={exportValueCSV}
                disabled={byValue.length === 0}
                data-testid="export-value-csv-btn"
                className="border-slate-200"
              >
                <Download className="w-3.5 h-3.5 mr-1.5" /> Export CSV
              </Button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-left">
                  <tr>
                    <th className="px-6 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">Order #</th>
                    <th className="px-6 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">Party</th>
                    <th className="px-6 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">Item</th>
                    <th className="px-6 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">Date</th>
                    <th className="px-6 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">Status</th>
                    <th className="px-6 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider text-right">Pending Qty</th>
                    <th className="px-6 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider text-right">Pending Value</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100" data-testid="value-tbody">
                  {byValue.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-6 py-10 text-center text-slate-500" data-testid="value-empty">
                        No pending orders.
                      </td>
                    </tr>
                  ) : (
                    byValue.map((o) => (
                      <tr key={o.id} className="hover:bg-slate-50/60" data-testid={`value-row-${o.order_no}`}>
                        <td className="px-6 py-3 font-mono text-xs text-slate-700">{o.order_no}</td>
                        <td className="px-6 py-3 font-medium text-slate-900">{o.client_name}</td>
                        <td className="px-6 py-3 text-slate-600">
                          {o.items?.[0]?.item || "—"}
                          {o.items?.length > 1 && (
                            <span className="ml-1 text-xs text-slate-400">+{o.items.length - 1}</span>
                          )}
                        </td>
                        <td className="px-6 py-3 text-slate-600">{formatDate(o.order_date)}</td>
                        <td className="px-6 py-3"><StatusBadge status={o.status} /></td>
                        <td className="px-6 py-3 text-right font-num text-slate-700">
                          {formatNumber((o.items || []).reduce((s, it) => s + (it.pending_qty || 0), 0))}
                        </td>
                        <td className="px-6 py-3 text-right font-num font-semibold text-amber-700">{formatINR(o.pending_value)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
