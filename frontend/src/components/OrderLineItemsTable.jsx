import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Plus, Trash2 } from "lucide-react";
import { formatINR } from "@/lib/format";

export const computeLine = (it) => {
  const q = parseFloat(it.quantity) || 0;
  const p = parseFloat(it.price) || 0;
  const d = parseFloat(it.discount_pct) || 0;
  const t = parseFloat(it.tax_pct) || 0;
  const subtotal = q * p;
  const discount = (subtotal * d) / 100;
  const taxable = subtotal - discount;
  const tax = (taxable * t) / 100;
  const line_total = taxable + tax;
  return { subtotal, discount, taxable, tax, line_total };
};

export default function OrderLineItemsTable({ items, onChangeItem, onAdd, onRemove }) {
  return (
    <div className="border border-slate-200 rounded-lg overflow-hidden">
      <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
        <div>
          <div className="font-heading text-sm font-semibold text-slate-900">Line Items</div>
          <div className="text-xs text-slate-500">{items.length} item(s) in this order</div>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onAdd}
          data-testid="add-item-row-btn"
          className="border-slate-200"
        >
          <Plus className="w-3.5 h-3.5 mr-1" /> Add Item
        </Button>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead className="bg-white border-b border-slate-200 text-slate-500">
            <tr>
              <th className="px-2 py-2 text-left font-semibold w-8">#</th>
              <th className="px-2 py-2 text-left font-semibold">Item *</th>
              <th className="px-2 py-2 text-right font-semibold w-24">Qty *</th>
              <th className="px-2 py-2 text-right font-semibold w-28">Price *</th>
              <th className="px-2 py-2 text-right font-semibold w-24">Discount %</th>
              <th className="px-2 py-2 text-right font-semibold w-24">Tax %</th>
              <th className="px-2 py-2 text-right font-semibold w-28">Line Total</th>
              <th className="px-2 py-2 w-10"></th>
            </tr>
          </thead>
          <tbody>
            {items.map((it, idx) => {
              const l = computeLine(it);
              return (
                <tr key={it.uid} className="border-b border-slate-100" data-testid={`order-item-row-${idx}`}>
                  <td className="px-2 py-2 text-slate-500 font-num text-center">{idx + 1}</td>
                  <td className="px-2 py-2">
                    <Input
                      value={it.item}
                      onChange={(e) => onChangeItem(idx, "item", e.target.value)}
                      placeholder="Steel Pipe 1 inch"
                      data-testid={`item-name-input-${idx}`}
                      className="h-8 text-xs"
                    />
                  </td>
                  <td className="px-2 py-2">
                    <Input
                      type="number"
                      min="0"
                      step="any"
                      value={it.quantity}
                      onChange={(e) => onChangeItem(idx, "quantity", e.target.value)}
                      data-testid={`item-qty-input-${idx}`}
                      className="h-8 text-xs text-right font-num"
                    />
                  </td>
                  <td className="px-2 py-2">
                    <Input
                      type="number"
                      min="0"
                      step="any"
                      value={it.price}
                      onChange={(e) => onChangeItem(idx, "price", e.target.value)}
                      data-testid={`item-price-input-${idx}`}
                      className="h-8 text-xs text-right font-num"
                    />
                  </td>
                  <td className="px-2 py-2">
                    <Input
                      type="number"
                      min="0"
                      max="100"
                      step="any"
                      value={it.discount_pct}
                      onChange={(e) => onChangeItem(idx, "discount_pct", e.target.value)}
                      data-testid={`item-discount-input-${idx}`}
                      className="h-8 text-xs text-right font-num"
                    />
                  </td>
                  <td className="px-2 py-2">
                    <Input
                      type="number"
                      min="0"
                      step="any"
                      value={it.tax_pct}
                      onChange={(e) => onChangeItem(idx, "tax_pct", e.target.value)}
                      data-testid={`item-tax-input-${idx}`}
                      className="h-8 text-xs text-right font-num"
                    />
                  </td>
                  <td
                    className="px-2 py-2 text-right font-num font-semibold text-slate-900"
                    data-testid={`item-line-total-${idx}`}
                  >
                    {formatINR(l.line_total)}
                  </td>
                  <td className="px-2 py-2">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => onRemove(idx)}
                      disabled={items.length === 1}
                      data-testid={`remove-item-${idx}`}
                      className="h-7 w-7 p-0 text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
