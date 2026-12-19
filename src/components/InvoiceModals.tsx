import { useState } from "react";
import {
  X,
  Printer,
  Download,
  Settings,
  Save,
  Pencil,
  Trash2,
  AlertTriangle,
  RefreshCw,
} from "lucide-react";
import { apiFetch, formatCurrency, formatDuration } from "../lib/api";
import { InvoiceTicket } from "./InvoiceTicket";

export interface InvoiceRecord {
  id: number;
  invoice_no: string;
  customer_name: string;
  customer_phone?: string;
  payment_mode: string;
  discount_amount?: number;
  tax_amount?: number;
  total_amount: number;
  status: string;
  created_at: string;
}

export interface InvoiceDetailData {
  invoice: InvoiceRecord;
  sessions: {
    id: number;
    resource_name: string;
    game_type_name: string;
    players: number;
    duration_sec: number;
    gaming_cost: number;
    snacks_cost: number;
    accessories_cost: number;
  }[];
  snacks: {
    id: number;
    snack_name: string;
    qty: number;
    unit_sale_price: number;
    line_total: number;
  }[];
}

export function InvoiceViewModal({
  detail,
  onClose,
}: {
  detail: InvoiceDetailData | null;
  onClose: () => void;
}) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [paperWidth, setPaperWidth] = useState<"80mm" | "58mm">(
    () => (localStorage.getItem("pos_paper_width") as "80mm" | "58mm") || "80mm"
  );

  if (!detail) return null;
  const { invoice, sessions, snacks } = detail;

  const printThermal = () => {
    const win = window.open("", "_blank", "width=420,height=640");
    if (!win) {
      window.print();
      return;
    }
    const w = paperWidth;
    const rowsHtml = [
      ...sessions.map(
        (s) =>
          `<div class="row"><span>${s.resource_name} (${s.players}P · ${formatDuration(
            s.duration_sec
          )})</span><span>₹${(Number(s.gaming_cost) + Number(s.accessories_cost)).toFixed(
            2
          )}</span></div>`
      ),
      ...snacks.map(
        (sn) =>
          `<div class="row"><span>${sn.snack_name} × ${sn.qty}</span><span>₹${Number(
            sn.line_total
          ).toFixed(2)}</span></div>`
      ),
    ].join("");

    win.document.write(`<!doctype html><html><head><title>${invoice.invoice_no}</title>
      <style>
        @page { size: ${w} auto; margin: 4mm; }
        body { font-family: monospace; width: ${w}; margin: 0 auto; font-size: 12px; color: #111; }
        .center { text-align: center; }
        .bold { font-weight: bold; }
        .hr { border-top: 1px dashed #444; margin: 8px 0; }
        .row { display: flex; justify-content: space-between; margin: 3px 0; }
        .total { font-size: 15px; font-weight: bold; }
      </style></head><body>
      <div class="center bold" style="font-size:14px;">TURBO GAMING ZONE</div>
      <div class="center">BILL OF SUPPLY</div>
      <div class="hr"></div>
      <div>Inv: ${invoice.invoice_no}</div>
      <div>Date: ${new Date(invoice.created_at).toLocaleString()}</div>
      <div>Customer: ${invoice.customer_name || "Walk-in customer"}</div>
      <div class="hr"></div>
      ${rowsHtml || '<div class="row"><span>Counter Bill</span><span>₹' + Number(invoice.total_amount).toFixed(2) + "</span></div>"}
      <div class="hr"></div>
      ${
        Number(invoice.discount_amount || 0) > 0
          ? `<div class="row"><span>Discount</span><span>-₹${Number(
              invoice.discount_amount
            ).toFixed(2)}</span></div>`
          : ""
      }
      <div class="row total"><span>TOTAL (${invoice.status.toUpperCase()})</span><span>₹${Number(
      invoice.total_amount
    ).toFixed(2)}</span></div>
      <div class="center" style="margin-top:10px;">Thank you for playing!</div>
      <script>window.onload = () => { window.print(); }</script>
      </body></html>`);
    win.document.close();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-2 sm:p-4">
      <div className="max-w-[98vw] sm:max-w-[760px] w-full max-h-[95vh] rounded-xl shadow-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 flex flex-col overflow-hidden">
        {/* Header */}
        <div className="p-3 sm:p-4 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-lg sm:text-xl font-semibold text-gray-900 dark:text-white leading-tight">
              Invoice
            </h2>
            <p className="text-xs sm:text-sm font-light text-gray-500 dark:text-gray-400">
              Invoice details
            </p>
          </div>

          <div className="flex items-center gap-1.5 relative">
            <button
              type="button"
              title="Download PDF"
              onClick={() => window.print()}
              className="p-2 bg-blue-50 text-blue-600 border border-blue-200 rounded-md hover:bg-blue-100"
            >
              <Download className="w-4 h-4" />
            </button>
            <button
              type="button"
              title="Print POS Thermal Receipt"
              onClick={printThermal}
              className="p-2 bg-gray-50 text-gray-700 border border-gray-200 rounded-md hover:bg-gray-100"
            >
              <Printer className="w-4 h-4" />
            </button>
            <button
              type="button"
              title="Print settings"
              aria-label="Print settings"
              onClick={() => setSettingsOpen((o) => !o)}
              className="h-8 w-8 rounded-lg border border-gray-200 bg-gray-50 text-gray-500 hover:bg-gray-100 flex items-center justify-center"
            >
              <Settings className="w-4 h-4" />
            </button>
            <button
              type="button"
              aria-label="Close"
              onClick={onClose}
              className="h-8 w-8 rounded-lg text-gray-500 hover:text-red-500 hover:bg-red-50 flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>

            {/* Print Settings Popover */}
            {settingsOpen && (
              <div
                role="dialog"
                className="absolute right-0 top-10 z-20 w-64 rounded-xl border border-gray-200 bg-white p-3 shadow-xl text-gray-800 space-y-2.5"
              >
                <div className="text-[11px] uppercase tracking-wide text-gray-400 font-semibold">
                  Print settings · this device
                </div>
                <div className="text-xs font-medium text-gray-600">Paper width</div>
                <div className="grid grid-cols-2 gap-2" role="radiogroup">
                  {(["80mm", "58mm"] as const).map((w) => (
                    <button
                      key={w}
                      type="button"
                      onClick={() => {
                        setPaperWidth(w);
                        localStorage.setItem("pos_paper_width", w);
                      }}
                      className={`py-1.5 rounded-lg border text-xs font-medium ${
                        paperWidth === w
                          ? "border-blue-600 bg-blue-50 text-blue-700"
                          : "border-gray-200 bg-white text-gray-600"
                      }`}
                    >
                      {w === "80mm" ? "80 mm" : "58 mm"}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Scrollable Receipt Body */}
        <div className="flex-1 overflow-y-auto bg-slate-100 dark:bg-gray-900 p-3 sm:p-5">
          <InvoiceTicket
            invoiceNo={invoice.invoice_no}
            createdAt={invoice.created_at}
            customerName={invoice.customer_name}
            customerPhone={invoice.customer_phone}
            paymentMode={invoice.payment_mode}
            status={invoice.status}
            sessions={sessions}
            snacks={snacks}
            discountAmount={invoice.discount_amount}
            taxAmount={invoice.tax_amount}
            totalAmount={invoice.total_amount}
            showStamp={true}
          />
        </div>
      </div>
    </div>
  );
}

export function InvoiceEditModal({
  invoice,
  onClose,
  onSaved,
}: {
  invoice: InvoiceRecord | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const initialTotal = Number(invoice?.total_amount || 0);
  const initialDisc = Number(invoice?.discount_amount || 0);
  const [customerName, setCustomerName] = useState(invoice?.customer_name || "");
  const [customerPhone, setCustomerPhone] = useState(invoice?.customer_phone || "");
  const [paymentMode, setPaymentMode] = useState(invoice?.payment_mode || "Cash");
  const [status, setStatus] = useState(invoice?.status || "Paid");
  const [subtotal, setSubtotal] = useState(String((initialTotal + initialDisc).toFixed(2)));
  const [discountAmount, setDiscountAmount] = useState(String(initialDisc.toFixed(2)));
  const [netTotal, setNetTotal] = useState(String(initialTotal.toFixed(2)));

  if (!invoice) return null;

  const recalc = (subStr: string, discStr: string) => {
    const net = Math.max(0, Number(subStr || 0) - Number(discStr || 0));
    setNetTotal(net.toFixed(2));
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch(`/api/reports/invoices/${invoice.id}`, {
      method: "PUT",
      body: JSON.stringify({
        customer_name: customerName,
        customer_phone: customerPhone,
        payment_mode: paymentMode,
        status,
        discount_amount: Number(discountAmount || 0),
        total_amount: Number(netTotal || 0),
      }),
    });
    onSaved();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <form
        onSubmit={save}
        className="bg-white dark:bg-gray-800 rounded-xl shadow-2xl w-full max-w-lg max-h-[95vh] overflow-y-auto flex flex-col border border-gray-200 dark:border-gray-700"
      >
        {/* Header */}
        <div className="bg-gray-50 dark:bg-gray-900 border-b border-gray-200 dark:border-gray-700 px-4 py-3 sticky top-0 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-100 rounded-xl text-blue-600">
              <Pencil className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-medium text-gray-900 dark:text-white text-base leading-tight">
                Edit Invoice
              </h3>
              <div className="text-xs text-blue-500 font-medium font-mono">
                {invoice.invoice_no}
              </div>
            </div>
          </div>
          <button type="button" onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <div className="px-5 py-5 space-y-5 text-xs">
          <div>
            <label className="block font-medium text-gray-500 uppercase tracking-wider mb-2">
              CUSTOMER NAME(S)
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="text"
                placeholder="Customer name"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-[13px]"
              />
              <input
                type="text"
                placeholder="Phone number"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-[13px]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block font-medium text-gray-500 uppercase tracking-wider mb-1.5">
                PAYMENT STATUS
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-[13px]"
              >
                <option value="Paid">PAID</option>
                <option value="Pending">PENDING</option>
                <option value="Cancelled">CANCELLED</option>
              </select>
            </div>
            <div>
              <label className="block font-medium text-gray-500 uppercase tracking-wider mb-1.5">
                PAYMENT METHOD
              </label>
              <select
                value={paymentMode}
                onChange={(e) => setPaymentMode(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-[13px]"
              >
                <option value="Cash">Cash</option>
                <option value="Online">Online / UPI</option>
                <option value="Split">Split</option>
                <option value="Credit">Credit</option>
              </select>
            </div>
          </div>

          <div className="border-t border-dashed border-gray-200 dark:border-gray-700 pt-4 space-y-3">
            <div className="font-medium text-gray-500 uppercase tracking-wider">
              BILLING CORRECTION
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-gray-500 mb-1">Subtotal (₹)</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={subtotal}
                  onChange={(e) => {
                    setSubtotal(e.target.value);
                    recalc(e.target.value, discountAmount);
                  }}
                  className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-[13px] tabular-nums"
                />
              </div>
              <div>
                <label className="block text-gray-500 mb-1">Discount (₹)</label>
                <input
                  type="number"
                  step="0.01"
                  value={discountAmount}
                  onChange={(e) => {
                    setDiscountAmount(e.target.value);
                    recalc(subtotal, e.target.value);
                  }}
                  className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-[13px] tabular-nums"
                />
              </div>
              <div className="col-span-2">
                <label className="block text-gray-500 mb-1">Net Total (₹)</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={netTotal}
                  onChange={(e) => setNetTotal(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-blue-200 bg-blue-50 font-semibold text-blue-900 text-[14px] tabular-nums"
                />
              </div>
            </div>
            <div className="flex items-center gap-1.5 text-[11px] text-gray-400">
              <RefreshCw className="w-3 h-3" />
              <span>Net Total auto-recalculates when Subtotal or Discount changes.</span>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 pb-5 pt-4 border-t border-gray-100 dark:border-gray-700 flex gap-3">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 px-4 py-2.5 bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-200 hover:bg-gray-200 rounded-xl text-[13px] font-medium"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="flex-1 px-4 py-2.5 bg-blue-600 text-white hover:bg-blue-700 rounded-xl text-[13px] font-medium inline-flex items-center justify-center gap-1.5"
          >
            <Save className="w-3.5 h-3.5" /> Save Changes
          </button>
        </div>
      </form>
    </div>
  );
}

export function InvoiceDeleteModal({
  invoice,
  onClose,
  onConfirm,
}: {
  invoice: InvoiceRecord | null;
  onClose: () => void;
  onConfirm: () => Promise<void>;
}) {
  const [deleting, setDeleting] = useState(false);
  if (!invoice) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-2xl w-full max-w-md overflow-hidden border border-gray-200 dark:border-gray-700">
        {/* Header */}
        <div className="bg-red-50 dark:bg-red-950/40 border-b border-red-100 dark:border-red-900/50 px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-red-100 dark:bg-red-900/50 rounded-xl text-red-600">
              <AlertTriangle className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-medium text-gray-900 dark:text-white leading-tight">
                Delete Invoice
              </h3>
              <div className="text-xs text-red-500 font-medium">Permanent Action</div>
            </div>
          </div>
          <button type="button" onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="px-6 py-5">
          <div className="bg-gray-50 dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 p-4 mb-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[13px] font-semibold">{invoice.invoice_no}</span>
              <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-amber-50 text-amber-700 border border-amber-200">
                {invoice.status}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs pt-1">
              <div>
                <div className="text-gray-400">Customer</div>
                <div className="font-medium">{invoice.customer_name || "N/A"}</div>
              </div>
              <div>
                <div className="text-gray-400">Total</div>
                <div className="font-semibold tabular-nums">
                  {formatCurrency(invoice.total_amount)}
                </div>
              </div>
            </div>
          </div>

          <p className="text-[13px] text-gray-600 dark:text-gray-300 leading-relaxed">
            This will <span className="text-red-600 font-medium">permanently delete</span> this
            invoice from the database. Its snacks go back into stock and this action cannot be
            undone.
          </p>
        </div>

        {/* Footer */}
        <div className="px-6 pb-5 flex gap-3">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 px-4 py-2.5 bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-200 hover:bg-gray-200 rounded-xl text-[13px] font-medium"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={deleting}
            onClick={async () => {
              setDeleting(true);
              try {
                await onConfirm();
              } finally {
                setDeleting(false);
              }
            }}
            className="flex-1 px-4 py-2.5 bg-red-600 text-white hover:bg-red-700 rounded-xl text-[13px] font-medium shadow-md shadow-red-200 dark:shadow-none inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
          >
            <Trash2 className="w-3.5 h-3.5" /> Delete Permanently
          </button>
        </div>
      </div>
    </div>
  );
}
