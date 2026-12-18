import { formatINR } from "@/lib/format";

export default function OrderSummaryPanel({ subtotal, discount, tax, total }) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
      <div className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
        <div className="text-[10px] uppercase tracking-[0.1em] text-slate-500 font-semibold">Subtotal</div>
        <div className="font-num text-sm font-semibold text-slate-900" data-testid="order-subtotal">
          {formatINR(subtotal)}
        </div>
      </div>
      <div className="bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
        <div className="text-[10px] uppercase tracking-[0.1em] text-rose-700 font-semibold">Discount</div>
        <div className="font-num text-sm font-semibold text-rose-700" data-testid="order-discount">
          - {formatINR(discount)}
        </div>
      </div>
      <div className="bg-indigo-50 border border-indigo-200 rounded-lg px-3 py-2">
        <div className="text-[10px] uppercase tracking-[0.1em] text-indigo-700 font-semibold">Tax</div>
        <div className="font-num text-sm font-semibold text-indigo-700" data-testid="order-tax">
          + {formatINR(tax)}
        </div>
      </div>
      <div className="bg-slate-900 text-white rounded-lg px-3 py-2">
        <div className="text-[10px] uppercase tracking-[0.1em] text-slate-300 font-semibold">Total</div>
        <div className="font-num text-base font-bold" data-testid="order-total-preview">
          {formatINR(total)}
        </div>
      </div>
    </div>
  );
}
