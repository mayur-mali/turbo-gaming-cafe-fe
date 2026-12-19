import { useEffect, useState } from "react";
import { Download, Printer, IndianRupee, Pencil, Trash2, TrendingUp, BarChart2, PieChart } from "lucide-react";
import { apiFetch, downloadCsv, formatCurrency, getCached } from "../../lib/api";
import { useToast } from "../../components/Toast";
import { Card, KpiStrip, PageHeader } from "../../components/UiPrimitives";
import {
  CollapsibleAnalyticsCard,
  HourlyAreaChart,
  PlatformBarChart,
  ShareDistributionList,
} from "../../components/Charts";
import DateFilterBar, {
  getInitialDateFilter,
  resolveDateRange,
} from "../../components/DateFilterBar";
import {
  InvoiceDeleteModal,
  type InvoiceDetailData,
  InvoiceEditModal,
  type InvoiceRecord,
  InvoiceViewModal,
} from "../../components/InvoiceModals";

interface DailyRevResponse {
  kpis: {
    total_invoices: number;
    total_amount: number;
    cash_amount: number;
    online_amount: number;
    pending_amount: number;
    discount_amount: number;
  };
  invoices: InvoiceRecord[];
  byPlatform: { game_type: string; stations: number; revenue: number }[];
  hourly: { hour: number; value: number }[];
}

export default function DailyRevenuePage() {
  const { notify } = useToast();
  const [filter, setFilter] = useState(() => getInitialDateFilter("date"));
  const [search, setSearch] = useState("");
  const [data, setData] = useState<DailyRevResponse | null>(() => {
    const { from, to } = resolveDateRange(getInitialDateFilter("date"));
    return getCached<DailyRevResponse>(
      `/api/reports/daily-revenue?${new URLSearchParams({ from, to })}`
    );
  });
  const [viewDetail, setViewDetail] = useState<InvoiceDetailData | null>(null);
  const [editInv, setEditInv] = useState<InvoiceRecord | null>(null);
  const [deleteInv, setDeleteInv] = useState<InvoiceRecord | null>(null);

  const load = async () => {
    const { from, to } = resolveDateRange(filter);
    const qs = new URLSearchParams({ from, to });
    const res = await apiFetch<DailyRevResponse>(`/api/reports/daily-revenue?${qs}`);
    setData(res);
  };

  useEffect(() => {
    load().catch((e) => notify(e.message, "error"));
  }, [filter]);

  const openInvoice = async (id: number) => {
    const detail = await apiFetch<InvoiceDetailData>(`/api/reports/invoices/${id}`);
    setViewDetail(detail);
  };

  const confirmDelete = async () => {
    if (!deleteInv) return;
    await apiFetch(`/api/reports/invoices/${deleteInv.id}`, { method: "DELETE" });
    notify(`Deleted ${deleteInv.invoice_no}`);
    setDeleteInv(null);
    load();
  };

  const filtered = (data?.invoices || []).filter(
    (inv) =>
      inv.invoice_no.toLowerCase().includes(search.toLowerCase()) ||
      (inv.customer_name || "").toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-4 max-w-7xl">
      <PageHeader
        title="Daily Revenue Report"
        subtitle="Track profits, payment modes, discounts, and generated invoices"
        icon={<IndianRupee className="w-4 h-4" />}
      />

      <DateFilterBar
        value={filter}
        onChange={setFilter}
        showMonth={false}
        rightActions={
          <>
            <button
              type="button"
              onClick={() => data && downloadCsv("daily-revenue.csv", data.invoices)}
              className="h-8 px-3 rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-700 text-[12px] font-medium flex items-center gap-1.5 hover:bg-emerald-100"
            >
              <Download className="w-3.5 h-3.5" /> Excel / CSV
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="h-8 px-3 rounded-lg border border-gray-200 dark:border-gray-700 text-rose-700 dark:text-rose-400 text-[12px] font-medium flex items-center gap-1.5 hover:bg-rose-50 dark:hover:bg-rose-950/30"
            >
              <Printer className="w-3.5 h-3.5" /> Print / PDF
            </button>
          </>
        }
      />

      {data && (
        <>
          <KpiStrip
            items={[
              {
                label: "Total Profits",
                value: formatCurrency(data.kpis.total_amount),
                sub: `Cash: ${formatCurrency(data.kpis.cash_amount)} · Online: ${formatCurrency(
                  data.kpis.online_amount
                )}`,
              },
              { label: "Invoices", value: data.kpis.total_invoices },
              {
                label: "Bill Amount",
                value: formatCurrency(
                  Number(data.kpis.total_amount) + Number(data.kpis.discount_amount)
                ),
                sub: "Gross billed",
              },
              {
                label: "Discounts",
                value: formatCurrency(data.kpis.discount_amount),
              },
              {
                label: "Pending Payments",
                value: formatCurrency(data.kpis.pending_amount),
                valueClass: "text-rose-600 dark:text-rose-400",
              },
            ]}
          />

          {(() => {
            const totalPlatformRev = Math.max(
              1,
              (data.byPlatform || []).reduce((s, p) => s + p.revenue, 0)
            );
            const peakHour = (data.hourly || []).reduce(
              (a, b) => (b.value > a.value ? b : a),
              { hour: 0, value: 0 }
            );
            return (
              <CollapsibleAnalyticsCard
                title="Game Type Revenue Analytics"
                icon={<TrendingUp className="w-4 h-4" />}
              >
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <PlatformBarChart
                    title="Revenue By Platform"
                    icon={<BarChart2 className="w-3.5 h-3.5" />}
                    data={(data.byPlatform || []).map((p) => ({
                      label: p.game_type,
                      value: p.revenue,
                    }))}
                    formatVal={(v) => `₹${v}`}
                  />
                  <ShareDistributionList
                    title="Revenue Share Distribution"
                    icon={<PieChart className="w-3.5 h-3.5" />}
                    items={(data.byPlatform || []).map((p) => ({
                      label: p.game_type,
                      sub: `${p.stations} ${p.stations === 1 ? "station" : "stations"}`,
                      valueText: formatCurrency(p.revenue),
                      pct: (p.revenue / totalPlatformRev) * 100,
                    }))}
                  />
                </div>
                <HourlyAreaChart
                  title="Hourly Revenue Trend"
                  icon={<TrendingUp className="w-3.5 h-3.5" />}
                  peakBadge={
                    peakHour.value > 0
                      ? `PEAK: ${String(peakHour.hour).padStart(2, "0")}:00 (~${formatCurrency(
                          peakHour.value
                        )})`
                      : undefined
                  }
                  data={data.hourly || []}
                  formatVal={(v) => formatCurrency(v)}
                />
              </CollapsibleAnalyticsCard>
            );
          })()}

          <Card
            title="Invoices"
            actions={
              <input
                type="search"
                placeholder="Search invoice or customer..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="h-8 px-3 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-[12px]"
              />
            }
          >
            <div className="overflow-x-auto">
              <table className="w-full text-[13px]">
                <thead className="bg-gray-50/80 dark:bg-gray-900/50">
                  <tr className="text-left text-[11.5px] font-medium text-gray-500 border-b border-gray-200 dark:border-gray-700">
                    <th className="py-2.5 px-3">Invoice</th>
                    <th className="py-2.5 px-3">Customer</th>
                    <th className="py-2.5 px-3">Payment</th>
                    <th className="py-2.5 px-3">Total</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3">Date</th>
                    <th className="py-2.5 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-700/60">
                  {filtered.map((inv) => (
                    <tr key={inv.id} className="hover:bg-gray-50/60 dark:hover:bg-gray-700/30">
                      <td className="py-2.5 px-3 font-medium">
                        <button
                          type="button"
                          onClick={() => openInvoice(inv.id)}
                          className="text-blue-600 dark:text-blue-400 hover:underline font-semibold"
                        >
                          {inv.invoice_no}
                        </button>
                      </td>
                      <td className="py-2.5 px-3">
                        {inv.customer_name || "Walk-in"}{" "}
                        <span className="text-xs text-gray-400">{inv.customer_phone}</span>
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[11px] font-medium">
                          {inv.payment_mode}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 font-semibold tabular-nums">
                        {formatCurrency(inv.total_amount)}
                      </td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${
                            inv.status === "Paid"
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                              : "bg-amber-50 text-amber-700 border border-amber-200"
                          }`}
                        >
                          {inv.status}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-[12px] text-gray-500">
                        {new Date(inv.created_at).toLocaleString()}
                      </td>
                      <td className="py-2.5 px-3 text-right space-x-1">
                        <button
                          type="button"
                          title="Edit Invoice"
                          onClick={() => setEditInv(inv)}
                          className="p-1.5 rounded hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-600 dark:text-gray-300"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          title="Delete Invoice"
                          onClick={() => setDeleteInv(inv)}
                          className="p-1.5 rounded hover:bg-rose-50 dark:hover:bg-rose-950/30 text-rose-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <InvoiceDeleteModal
        invoice={deleteInv}
        onClose={() => setDeleteInv(null)}
        onConfirm={confirmDelete}
      />
    </div>
          </Card>
        </>
      )}

      <InvoiceViewModal detail={viewDetail} onClose={() => setViewDetail(null)} />
      {editInv && (
        <InvoiceEditModal
          invoice={editInv}
          onClose={() => setEditInv(null)}
          onSaved={() => {
            setEditInv(null);
            notify("Invoice updated");
            load();
          }}
        />
      )}
      <InvoiceDeleteModal
        invoice={deleteInv}
        onClose={() => setDeleteInv(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
