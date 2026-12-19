import { formatCurrency, formatDuration } from "../lib/api";

export interface TicketSessionItem {
  id: number;
  resource_name: string;
  game_type_name?: string;
  players: number;
  duration_sec: number;
  gaming_cost: number;
  snacks_cost?: number;
  accessories_cost?: number;
  interval_min?: number;
}

export interface TicketSnackItem {
  id?: number;
  snack_name: string;
  qty: number;
  line_total: number;
}

export function InvoiceTicket({
  shopName = "Turbo Gaming Zone",
  invoiceNo,
  createdAt,
  customerName,
  customerPhone,
  paymentMode,
  status,
  sessions = [],
  snacks = [],
  discountAmount = 0,
  taxAmount = 0,
  totalAmount,
  showStamp = false,
}: {
  shopName?: string;
  invoiceNo: string;
  createdAt: string | Date;
  customerName?: string;
  customerPhone?: string;
  paymentMode?: string;
  status?: string;
  sessions?: TicketSessionItem[];
  snacks?: TicketSnackItem[];
  discountAmount?: number;
  taxAmount?: number;
  totalAmount: number;
  showStamp?: boolean;
}) {
  const dt = new Date(createdAt);
  const initial = (shopName || "T").trim().charAt(0).toUpperCase();

  return (
    <div className="max-w-[680px] mx-auto bg-white dark:bg-slate-800/95 text-gray-900 dark:text-gray-100 rounded-2xl border border-gray-200 dark:border-slate-700 shadow-sm overflow-hidden">
      <div className="p-5 sm:p-6 space-y-5">
        {/* Shop Identity Row */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-indigo-600 text-white font-bold text-base flex items-center justify-center shrink-0">
              {initial}
            </div>
            <div>
              <h1 className="text-base font-bold leading-tight">{shopName}</h1>
              <p className="text-xs text-gray-500 dark:text-slate-400">Gaming Cafe &amp; Lounge</p>
            </div>
          </div>
          <span className="px-3 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950/80 text-indigo-700 dark:text-indigo-300 text-[10px] font-bold tracking-[0.16em] uppercase">
            BILL OF SUPPLY
          </span>
        </div>

        {/* Meta 2x2 Grid */}
        <div className="grid grid-cols-2 gap-y-1.5 text-xs">
          <div className="font-mono font-semibold">{invoiceNo}</div>
          <div className="text-right text-gray-500 dark:text-slate-400">
            {dt.toLocaleDateString("en-IN")}
          </div>
          <div className="text-gray-600 dark:text-slate-300">
            Billed to:{" "}
            <span className="font-semibold text-gray-900 dark:text-white">
              {customerName || "Walk-in customer"}
              {customerPhone ? ` (${customerPhone})` : ""}
            </span>
          </div>
          <div className="text-right text-gray-500 dark:text-slate-400">
            Time: {dt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
          </div>
        </div>

        {/* Perforation Divider */}
        <div className="relative -mx-5 sm:-mx-6 flex items-center">
          <span className="w-3.5 h-7 rounded-r-full bg-slate-100 dark:bg-gray-900 border-y border-r border-gray-200 dark:border-slate-700 shrink-0" />
          <div className="flex-1 border-t border-dashed border-gray-300 dark:border-slate-600" />
          <span className="w-3.5 h-7 rounded-l-full bg-slate-100 dark:bg-gray-900 border-y border-l border-gray-200 dark:border-slate-700 shrink-0" />
        </div>

        {/* Line Items Table */}
        <div className="space-y-2.5 text-xs">
          <div className="flex justify-between pb-1.5 border-b border-gray-200 dark:border-slate-700 text-[11px] font-semibold uppercase tracking-wider text-gray-400">
            <span>Description</span>
            <span>Amount</span>
          </div>

          {sessions.map((s) => {
            const intervalMin = Math.max(1, Number(s.interval_min || 60));
            const units = Math.max(1, Math.ceil(s.duration_sec / 60 / intervalMin));
            return (
              <div
                key={s.id}
                className="py-1.5 border-b border-gray-100 dark:border-slate-700/60 space-y-1"
              >
                <div className="font-semibold text-[13px]">{s.resource_name}</div>
                {s.game_type_name && (
                  <div className="text-[11px] text-gray-500 dark:text-slate-400">
                    {s.game_type_name} · {formatDuration(s.duration_sec)} played
                  </div>
                )}
                <div className="flex justify-between text-gray-700 dark:text-slate-300">
                  <span>
                    Base ({s.players}P) × {units} {units === 1 ? "unit" : "units"} ({intervalMin} min)
                  </span>
                  <span className="font-semibold tabular-nums">
                    {formatCurrency(Number(s.gaming_cost) + Number(s.accessories_cost || 0))}
                  </span>
                </div>
              </div>
            );
          })}

          {snacks.map((sn, idx) => (
            <div
              key={sn.id ?? idx}
              className="py-1.5 border-b border-gray-100 dark:border-slate-700/60 flex justify-between"
            >
              <span>
                {sn.snack_name} × {sn.qty}
              </span>
              <span className="font-semibold tabular-nums">{formatCurrency(sn.line_total)}</span>
            </div>
          ))}

          {sessions.length === 0 && snacks.length === 0 && (
            <div className="py-1.5 border-b border-gray-100 dark:border-slate-700/60 flex justify-between">
              <span>Counter Bill {paymentMode ? `(${paymentMode})` : ""}</span>
              <span className="font-semibold tabular-nums">{formatCurrency(totalAmount)}</span>
            </div>
          )}
        </div>

        {/* Second Perforation Divider */}
        <div className="relative -mx-5 sm:-mx-6 flex items-center">
          <span className="w-3.5 h-7 rounded-r-full bg-slate-100 dark:bg-gray-900 border-y border-r border-gray-200 dark:border-slate-700 shrink-0" />
          <div className="flex-1 border-t border-dashed border-gray-300 dark:border-slate-600" />
          <span className="w-3.5 h-7 rounded-l-full bg-slate-100 dark:bg-gray-900 border-y border-l border-gray-200 dark:border-slate-700 shrink-0" />
        </div>

        {/* Total Row */}
        <div className="flex items-center justify-between pt-1">
          <div>
            {showStamp && status ? (
              <span
                className={`inline-block px-3 py-1 rounded-md border-2 font-extrabold text-xs tracking-widest -rotate-6 ${
                  status === "Paid"
                    ? "border-emerald-600 text-emerald-600"
                    : "border-amber-600 text-amber-600"
                }`}
              >
                {status.toUpperCase()}
              </span>
            ) : (
              <span className="text-xs tracking-wider uppercase text-gray-400 font-semibold">
                TOTAL:
              </span>
            )}
          </div>
          <div className="text-right">
            {Number(discountAmount) > 0 && (
              <div className="text-[11px] text-gray-500 dark:text-slate-400">
                Discount: -{formatCurrency(discountAmount)}
              </div>
            )}
            {Number(taxAmount) > 0 && (
              <div className="text-[11px] text-gray-500 dark:text-slate-400">
                GST: {formatCurrency(taxAmount)}
              </div>
            )}
            <div className="text-2xl font-bold tabular-nums">{formatCurrency(totalAmount)}</div>
          </div>
        </div>
      </div>

      {/* Footer Strip */}
      <div className="bg-gray-50 dark:bg-slate-900/70 border-t border-gray-200 dark:border-slate-700 py-2.5 text-center text-[10px] tracking-widest uppercase text-gray-400 font-semibold">
        POWERED BY <span className="text-indigo-600 dark:text-indigo-400">TURBO GAMING POS</span>
      </div>
    </div>
  );
}
