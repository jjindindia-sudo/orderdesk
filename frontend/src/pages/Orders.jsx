import { useEffect, useMemo, useState, useCallback } from "react";
import { deleteOrder, listOrders, invoiceUrl } from "@/lib/api";
import { formatINR, formatNumber, formatDate } from "@/lib/format";
import StatusBadge from "@/components/StatusBadge";
import AddOrderDialog from "@/components/AddOrderDialog";
import DispatchDialog from "@/components/DispatchDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Truck, Search, Trash2, ChevronDown, ChevronRight, Pencil, FileText } from "lucide-react";
import { toast } from "sonner";

// Total columns in the orders table (used by the detail row colSpan).
// = 12 visible columns minus the leading expand-chevron cell.
const ORDER_DETAIL_COLSPAN = 11;
const ORDERS_TABLE_COLSPAN = 12;

export default function Orders() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [dispatchTarget, setDispatchTarget] = useState(null);
  const [dispatchOpen, setDispatchOpen] = useState(false);
  const [editTarget, setEditTarget] = useState(null);
  const [editOpen, setEditOpen] = useState(false);
  const [expanded, setExpanded] = useState({});

  const load = useCallback(async () => {
    try {
      const data = await listOrders();
      setOrders(data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    let rows = orders;
    if (statusFilter !== "all") rows = rows.filter((o) => o.status === statusFilter);
    if (q.trim()) {
      const needle = q.toLowerCase();
      rows = rows.filter(
        (o) =>
          o.order_no.toLowerCase().includes(needle) ||
          o.client_name.toLowerCase().includes(needle) ||
          (o.items || []).some((it) => it.item.toLowerCase().includes(needle))
      );
    }
    return rows;
  }, [orders, q, statusFilter]);

  const toggleExpand = (id) => setExpanded((p) => ({ ...p, [id]: !p[id] }));

  const openDispatch = (order) => {
    setDispatchTarget(order);
    setDispatchOpen(true);
  };

  const handleDelete = async (order) => {
    if (!window.confirm(`Delete order ${order.order_no}?`)) return;
    try {
      await deleteOrder(order.id);
      toast.success("Order deleted");
      load();
    } catch (err) {
      toast.error(err.response?.data?.detail || "Failed to delete");
    }
  };

  const renderOrderRows = () => {
    if (loading) {
      return (
        <tr>
          <td colSpan={ORDERS_TABLE_COLSPAN} className="px-6 py-10 text-center text-slate-500">
            Loading...
          </td>
        </tr>
      );
    }
    if (filtered.length === 0) {
      return (
        <tr>
          <td colSpan={ORDERS_TABLE_COLSPAN} className="px-6 py-10 text-center text-slate-500" data-testid="orders-empty">
            No orders match. Create one to get started.
          </td>
        </tr>
      );
    }
    return filtered.flatMap((o) => {
      const rows = [
        <tr key={o.id} className="hover:bg-slate-50/60" data-testid={`order-row-${o.order_no}`}>
          <td className="px-3 py-3">
            <button
              type="button"
              onClick={() => toggleExpand(o.id)}
              data-testid={`toggle-row-${o.order_no}`}
              className="p-1 rounded hover:bg-slate-100 text-slate-500"
              aria-label="Expand items"
            >
              {expanded[o.id] ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
            </button>
          </td>
          <td className="px-5 py-3 font-mono text-xs text-slate-700">{o.order_no}</td>
          <td className="px-5 py-3 text-slate-600">{formatDate(o.order_date)}</td>
          <td className="px-5 py-3 text-slate-900 font-medium">{o.client_name}</td>
          <td className="px-5 py-3 text-right font-num text-slate-700">{o.items?.length || 0}</td>
          <td className="px-5 py-3 text-right font-num text-slate-700">{formatINR(o.subtotal)}</td>
          <td className="px-5 py-3 text-right font-num text-rose-700">- {formatINR(o.discount_total)}</td>
          <td className="px-5 py-3 text-right font-num text-indigo-700">+ {formatINR(o.tax_total)}</td>
          <td className="px-5 py-3 text-right font-num font-semibold text-slate-900">{formatINR(o.total)}</td>
          <td className="px-5 py-3 text-right font-num text-amber-700">{formatINR(o.pending_value)}</td>
          <td className="px-5 py-3"><StatusBadge status={o.status} /></td>
          <td className="px-5 py-3 text-right">
            <div className="inline-flex items-center gap-1">
              <Button
                size="sm"
                variant="outline"
                disabled={o.status === "Dispatched"}
                onClick={() => openDispatch(o)}
                data-testid={`dispatch-btn-${o.order_no}`}
                className="h-8 border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 disabled:opacity-50"
              >
                <Truck className="w-3.5 h-3.5 mr-1" /> Dispatch
              </Button>
              <Button
                size="sm"
                variant="ghost"
                disabled={o.status !== "Pending"}
                onClick={() => {
                  setEditTarget(o);
                  setEditOpen(true);
                }}
                data-testid={`edit-btn-${o.order_no}`}
                title={o.status !== "Pending" ? "Cannot edit after dispatch has started" : "Edit order"}
                className="h-8 text-slate-500 hover:text-indigo-600 disabled:opacity-40"
              >
                <Pencil className="w-3.5 h-3.5" />
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => window.open(invoiceUrl(o.id), "_blank")}
                data-testid={`invoice-btn-${o.order_no}`}
                title="Download Tax Invoice PDF"
                className="h-8 text-slate-500 hover:text-slate-900"
              >
                <FileText className="w-3.5 h-3.5" />
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => handleDelete(o)}
                data-testid={`delete-btn-${o.order_no}`}
                className="h-8 text-slate-500 hover:text-rose-600"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </Button>
            </div>
          </td>
        </tr>,
      ];
      if (expanded[o.id]) {
        rows.push(
          <tr key={`${o.id}-detail`} className="bg-slate-50/60" data-testid={`order-detail-${o.order_no}`}>
            <td></td>
            <td colSpan={ORDER_DETAIL_COLSPAN} className="px-5 py-4">
              <div className="border border-slate-200 rounded-lg overflow-hidden bg-white">
                <table className="w-full text-xs">
                  <thead className="bg-slate-100 text-slate-500">
                    <tr>
                      <th className="px-3 py-2 text-left font-semibold">#</th>
                      <th className="px-3 py-2 text-left font-semibold">Item</th>
                      <th className="px-3 py-2 text-right font-semibold">Qty</th>
                      <th className="px-3 py-2 text-right font-semibold">Price</th>
                      <th className="px-3 py-2 text-right font-semibold">Disc %</th>
                      <th className="px-3 py-2 text-right font-semibold">Tax %</th>
                      <th className="px-3 py-2 text-right font-semibold">Line Total</th>
                      <th className="px-3 py-2 text-right font-semibold">Dispatched</th>
                      <th className="px-3 py-2 text-right font-semibold">Pending</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(o.items || []).map((it, i) => (
                      <tr key={it.id} className="border-b border-slate-100 last:border-0">
                        <td className="px-3 py-2 text-slate-500 font-num">{i + 1}</td>
                        <td className="px-3 py-2 text-slate-900 font-medium">{it.item}</td>
                        <td className="px-3 py-2 text-right font-num text-slate-700">{formatNumber(it.quantity)}</td>
                        <td className="px-3 py-2 text-right font-num text-slate-700">{formatINR(it.price)}</td>
                        <td className="px-3 py-2 text-right font-num text-rose-700">{formatNumber(it.discount_pct)}%</td>
                        <td className="px-3 py-2 text-right font-num text-indigo-700">{formatNumber(it.tax_pct)}%</td>
                        <td className="px-3 py-2 text-right font-num font-semibold text-slate-900">{formatINR(it.line_total)}</td>
                        <td className="px-3 py-2 text-right font-num text-emerald-700">{formatNumber(it.dispatched_qty)}</td>
                        <td className="px-3 py-2 text-right font-num text-amber-700">{formatNumber(it.pending_qty)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </td>
          </tr>
        );
      }
      return rows;
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div>
          <h2 className="font-heading text-2xl font-semibold text-slate-900">All Sales Orders</h2>
          <p className="text-sm text-slate-500 mt-1">
            Multi-item orders with discount % and tax % per line. Dispatch quantity per item.
          </p>
        </div>
        <AddOrderDialog onCreated={load} />
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <Input
            data-testid="orders-search"
            placeholder="Search by order #, client or item..."
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="sm:w-48" data-testid="status-filter">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            <SelectItem value="Pending">Pending</SelectItem>
            <SelectItem value="Partial">Partial</SelectItem>
            <SelectItem value="Dispatched">Dispatched</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-left">
              <tr>
                <th className="px-3 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider w-8"></th>
                <th className="px-5 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">Order #</th>
                <th className="px-5 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">Date</th>
                <th className="px-5 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">Party</th>
                <th className="px-5 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider text-right">Items</th>
                <th className="px-5 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider text-right">Subtotal</th>
                <th className="px-5 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider text-right">Discount</th>
                <th className="px-5 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider text-right">Tax</th>
                <th className="px-5 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider text-right">Total</th>
                <th className="px-5 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider text-right">Pending</th>
                <th className="px-5 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">Status</th>
                <th className="px-5 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100" data-testid="orders-tbody">
              {renderOrderRows()}
            </tbody>
          </table>
        </div>
      </div>

      <DispatchDialog
        order={dispatchTarget}
        open={dispatchOpen}
        onOpenChange={setDispatchOpen}
        onDispatched={load}
      />

      <AddOrderDialog
        order={editTarget}
        open={editOpen}
        onOpenChange={setEditOpen}
        onCreated={load}
      />
    </div>
  );
}
