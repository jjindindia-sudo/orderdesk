import { useEffect, useMemo, useState, useCallback } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Plus } from "lucide-react";
import { createOrder, updateOrder, listClients } from "@/lib/api";
import { formatINR } from "@/lib/format";
import { toast } from "sonner";
import OrderLineItemsTable, { computeLine } from "@/components/OrderLineItemsTable";
import OrderSummaryPanel from "@/components/OrderSummaryPanel";

const todayISO = () => new Date().toISOString().slice(0, 10);

let __nextRowUid = 0;
const blankItem = () => ({
  uid: `row-${++__nextRowUid}`,
  item: "",
  description: "",
  quantity: "",
  price: "",
  discount_pct: "0",
  tax_pct: "0",
});

const validateItem = (it, idx) => {
  if (!it.item.trim()) return `Item #${idx + 1}: name is required`;
  const q = parseFloat(it.quantity);
  const p = parseFloat(it.price);
  const d = parseFloat(it.discount_pct) || 0;
  const t = parseFloat(it.tax_pct) || 0;
  if (!q || q <= 0) return `Item #${idx + 1}: quantity must be > 0`;
  if (isNaN(p) || p < 0) return `Item #${idx + 1}: price must be ≥ 0`;
  if (d < 0 || d > 100) return `Item #${idx + 1}: discount % must be 0–100`;
  if (t < 0) return `Item #${idx + 1}: tax % cannot be negative`;
  return null;
};

const toPayload = (it) => ({
  item: it.item.trim(),
  description: it.description || "",
  quantity: parseFloat(it.quantity),
  price: parseFloat(it.price),
  discount_pct: parseFloat(it.discount_pct) || 0,
  tax_pct: parseFloat(it.tax_pct) || 0,
});

export default function AddOrderDialog({ onCreated, order = null, open: openProp, onOpenChange }) {
  const isEdit = !!order;
  const [internalOpen, setInternalOpen] = useState(false);
  const open = isEdit ? !!openProp : internalOpen;
  const setOpen = isEdit ? onOpenChange : setInternalOpen;
  const [clients, setClients] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [clientId, setClientId] = useState("");
  const [orderDate, setOrderDate] = useState(todayISO());
  const [items, setItems] = useState([blankItem()]);

  const loadClients = useCallback(async () => {
    try {
      const list = await listClients();
      setClients(list);
    } catch {
      toast.error("Could not load clients. Please refresh.");
    }
  }, []);

  useEffect(() => {
    loadClients();
  }, [loadClients]);

  useEffect(() => {
    if (order) {
      setClientId(order.client_id);
      setOrderDate(order.order_date);
      setItems(
        (order.items || []).map((it) => ({
          uid: `row-${++__nextRowUid}`,
          item: it.item,
          description: it.description || "",
          quantity: String(it.quantity),
          price: String(it.price),
          discount_pct: String(it.discount_pct ?? 0),
          tax_pct: String(it.tax_pct ?? 0),
        }))
      );
    }
  }, [order]);

  const totals = useMemo(() => {
    let subtotal = 0;
    let discount = 0;
    let tax = 0;
    let total = 0;
    for (const it of items) {
      const l = computeLine(it);
      subtotal += l.subtotal;
      discount += l.discount;
      tax += l.tax;
      total += l.line_total;
    }
    return { subtotal, discount, tax, total };
  }, [items]);

  const reset = () => {
    setClientId("");
    setOrderDate(todayISO());
    setItems([blankItem()]);
  };

  const updateItem = (idx, field, value) =>
    setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, [field]: value } : it)));

  const addItem = () => setItems((prev) => [...prev, blankItem()]);

  const removeItem = (idx) =>
    setItems((prev) => (prev.length === 1 ? prev : prev.filter((_, i) => i !== idx)));

  const submit = async (e) => {
    e.preventDefault();
    if (!clientId) return toast.error("Please choose a client");

    for (let i = 0; i < items.length; i++) {
      const err = validateItem(items[i], i);
      if (err) return toast.error(err);
    }

    try {
      setSubmitting(true);
      const payload = {
        client_id: clientId,
        order_date: orderDate,
        items: items.map(toPayload),
      };
      const saved = isEdit
        ? await updateOrder(order.id, payload)
        : await createOrder(payload);
      toast.success(
        `Order ${saved.order_no} ${isEdit ? "updated" : "created"} · ${formatINR(saved.total)}`
      );
      if (!isEdit) reset();
      setOpen(false);
      onCreated?.(saved);
    } catch (err) {
      toast.error(err.response?.data?.detail || (isEdit ? "Failed to update order" : "Failed to create order"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        setOpen(v);
        if (v) loadClients();
      }}
    >
      {!isEdit && (
        <DialogTrigger asChild>
          <Button data-testid="open-add-order-dialog" className="bg-slate-900 hover:bg-slate-800 text-white">
            <Plus className="w-4 h-4 mr-1.5" /> New Sales Order
          </Button>
        </DialogTrigger>
      )}
      <DialogContent
        className="sm:max-w-4xl max-h-[90vh] overflow-y-auto"
        data-testid="add-order-dialog"
      >
        <DialogHeader>
          <DialogTitle className="font-heading">Create Sales Order</DialogTitle>
          <DialogDescription>
            Add multiple items with discount % and tax % per line. Totals are computed automatically.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={submit} className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label>Client *</Label>
              <Select value={clientId} onValueChange={setClientId}>
                <SelectTrigger data-testid="order-client-select">
                  <SelectValue placeholder={clients.length ? "Select client" : "Add a client first"} />
                </SelectTrigger>
                <SelectContent>
                  {clients.map((c) => (
                    <SelectItem key={c.id} value={c.id} data-testid={`client-option-${c.id}`}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="o-date">Order Date *</Label>
              <Input
                id="o-date"
                type="date"
                data-testid="order-date-input"
                value={orderDate}
                onChange={(e) => setOrderDate(e.target.value)}
                required
              />
            </div>
          </div>

          <OrderLineItemsTable
            items={items}
            onChangeItem={updateItem}
            onAdd={addItem}
            onRemove={removeItem}
          />

          <OrderSummaryPanel {...totals} />

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)} data-testid="cancel-order-btn">
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={submitting}
              data-testid="submit-order-btn"
              className="bg-slate-900 hover:bg-slate-800 text-white"
            >
              {submitting ? "Saving..." : isEdit ? "Update Order" : "Create Order"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
