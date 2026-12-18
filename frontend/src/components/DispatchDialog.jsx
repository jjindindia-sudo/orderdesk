import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { dispatchOrder } from "@/lib/api";
import { formatINR, formatNumber } from "@/lib/format";
import { toast } from "sonner";
import { Truck } from "lucide-react";

export default function DispatchDialog({ order, open, onOpenChange, onDispatched }) {
  const [overrides, setOverrides] = useState({});
  const [submitting, setSubmitting] = useState(false);

  if (!order) return null;

  const qtyFor = (it) =>
    overrides[it.id] !== undefined ? overrides[it.id] : String(it.pending_qty || 0);

  const updateQty = (itemId, value) =>
    setOverrides((prev) => ({ ...prev, [itemId]: value }));

  const totalDispatchValue = (order.items || []).reduce((acc, it) => {
    const q = parseFloat(qtyFor(it)) || 0;
    const unitTotal = it.quantity > 0 ? it.line_total / it.quantity : 0;
    return acc + q * unitTotal;
  }, 0);

  const submit = async (e) => {
    e.preventDefault();
    const payloadItems = [];
    for (const it of order.items) {
      const q = parseFloat(qtyFor(it));
      if (!q || q <= 0) continue;
      if (q > it.pending_qty + 1e-9) {
        return toast.error(`Item "${it.item}": dispatch (${q}) exceeds pending (${it.pending_qty})`);
      }
      payloadItems.push({ item_id: it.id, dispatch_qty: q });
    }
    if (payloadItems.length === 0) {
      return toast.error("Enter dispatch quantity for at least one item");
    }
    try {
      setSubmitting(true);
      const updated = await dispatchOrder(order.id, payloadItems);
      toast.success(
        updated.status === "Dispatched"
          ? `Order ${order.order_no} fully dispatched`
          : `Dispatched · ${formatINR(totalDispatchValue)} · ${updated.status}`
      );
      onDispatched?.(updated);
      setOverrides({});
      onOpenChange(false);
    } catch (err) {
      toast.error(err.response?.data?.detail || "Dispatch failed");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!v) setOverrides({});
        onOpenChange(v);
      }}
    >
      <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto" data-testid="dispatch-dialog">
        <DialogHeader>
          <DialogTitle className="font-heading flex items-center gap-2">
            <Truck className="w-5 h-5" /> Dispatch Order
          </DialogTitle>
          <DialogDescription>
            {order.order_no} · {order.client_name} · Enter dispatch quantity for each item.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={submit} className="space-y-4">
          <div className="border border-slate-200 rounded-lg overflow-hidden">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-3 py-2 text-left font-semibold">Item</th>
                  <th className="px-3 py-2 text-right font-semibold">Ordered</th>
                  <th className="px-3 py-2 text-right font-semibold">Dispatched</th>
                  <th className="px-3 py-2 text-right font-semibold">Pending</th>
                  <th className="px-3 py-2 text-right font-semibold w-32">Dispatch Now</th>
                </tr>
              </thead>
              <tbody>
                {(order.items || []).map((it) => (
                  <tr key={it.id} className="border-b border-slate-100" data-testid={`dispatch-item-row-${it.id}`}>
                    <td className="px-3 py-2 text-slate-900 font-medium">{it.item}</td>
                    <td className="px-3 py-2 text-right font-num text-slate-700">{formatNumber(it.quantity)}</td>
                    <td className="px-3 py-2 text-right font-num text-emerald-700">{formatNumber(it.dispatched_qty)}</td>
                    <td className="px-3 py-2 text-right font-num text-amber-700">{formatNumber(it.pending_qty)}</td>
                    <td className="px-3 py-2">
                      <Input
                        type="number"
                        min="0"
                        max={it.pending_qty}
                        step="any"
                        disabled={it.pending_qty <= 0}
                        value={qtyFor(it)}
                        onChange={(e) => updateQty(it.id, e.target.value)}
                        data-testid={`dispatch-qty-input-${it.id}`}
                        className="h-8 text-xs text-right font-num"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between bg-slate-50 border border-slate-200 rounded-lg px-4 py-3">
            <span className="text-xs uppercase tracking-[0.15em] text-slate-500 font-semibold">
              Dispatch Value
            </span>
            <span className="font-num text-lg font-semibold text-slate-900" data-testid="dispatch-value-preview">
              {formatINR(totalDispatchValue)}
            </span>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => { setOverrides({}); onOpenChange(false); }} data-testid="cancel-dispatch-btn">
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={submitting}
              data-testid="confirm-dispatch-btn"
              className="bg-emerald-600 hover:bg-emerald-700 text-white"
            >
              {submitting ? "Dispatching..." : "Confirm Dispatch"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
