import { useEffect, useState } from "react";
import { Download, Calendar, Pencil, Trash2, TrendingUp, BarChart2, PieChart } from "lucide-react";
import { apiFetch, downloadCsv, formatCurrency, getCached } from "../../lib/api";
import { useToast } from "../../components/Toast";
import { Card, KpiStrip, PageHeader } from "../../components/UiPrimitives";
import DateFilterBar, {
  getInitialDateFilter,
  resolveDateRange,
} from "../../components/DateFilterBar";
import {
  CollapsibleAnalyticsCard,
  HourlyAreaChart,
  PlatformBarChart,
  ShareDistributionList,
} from "../../components/Charts";
import {
  InvoiceDeleteModal,
  type InvoiceDetailData,
  InvoiceEditModal,
  type InvoiceRecord,
  InvoiceViewModal,
} from "../../components/InvoiceModals";

interface MonthlyRevResponse {
  year: number;
  month: number;
  kpis: {
    total_invoices: number;
    total_amount: number;
    cash_amount: number;
    online_amount: number;
    pending_amount: number;
    discount_amount?: number;
  };
  byPlatform: { game_type: string; stations: number; revenue: number }[];
  hourly: { hour: number; value: number }[];
  transactions: InvoiceRecord[];
}

export default function MonthlyRevenuePage() {
  const { notify } = useToast();
  const [filter, setFilter] = useState(() => getInitialDateFilter("month"));
  const [data, setData] = useState<MonthlyRevResponse | null>(() => {
    const init = getInitialDateFilter("month");
    return getCached<MonthlyRevResponse>(
      `/api/reports/monthly-revenue?year=${init.year}&month=${init.month}`
    );
  });
  const [viewDetail, setViewDetail] = useState<InvoiceDetailData | null>(null);
  const [editInv, setEditInv] = useState<InvoiceRecord | null>(null);
  const [deleteInv, setDeleteInv] = useState<InvoiceRecord | null>(null);

  const load = async () => {
    const qs = new URLSearchParams();
    if (filter.mode === "range") {
      const { from, to } = resolveDateRange(filter);
      qs.set("from", from);
      qs.set("to", to);
    } else {
      qs.set("year", String(filter.year));
      qs.set("month", String(filter.month));
    }
    const res = await apiFetch<MonthlyRevResponse>(`/api/reports/monthly-revenue?${qs}`);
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

  return (
    <div className="space-y-4 max-w-7xl">
      <PageHeader
        title="Monthly Revenue Report"
        subtitle="Game type analytics, payment mode totals, and monthly transaction history"
        icon={<Calendar className="w-4 h-4" />}
      />

      <DateFilterBar
        value={filter}
        onChange={setFilter}
        showMonth={true}
        rightActions={
          <button
            type="button"
            onClick={() => data && downloadCsv("monthly-revenue.csv", data.transactions)}
            className="h-8 px-3 rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-700 text-[12px] font-medium inline-flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" /> Excel / CSV
          </button>
        }
      />

      {data && (
        <>
          <KpiStrip
            items={[
              {
                label: "Monthly Profits",
                value: formatCurrency(data.kpis.total_amount),
                sub: `Cash: ${formatCurrency(data.kpis.cash_amount)} · Online: ${formatCurrency(
                  data.kpis.online_amount
                )}`,
              },
              { label: "Invoices", value: data.kpis.total_invoices },
              {
                label: "Cash",
                value: formatCurrency(data.kpis.cash_amount),
                valueClass: "text-emerald-600 dark:text-emerald-400",
              },
              {
                label: "Online / UPI",
                value: formatCurrency(data.kpis.online_amount),
                valueClass: "text-blue-600 dark:text-blue-400",
              },
              {
                label: "Pending",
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

          <Card title="Transaction History">
            <div className="overflow-x-auto">
              <table className="w-full text-[13px]">
                <thead className="bg-gray-50/80 dark:bg-gray-900/50">
                  <tr className="text-left text-[11.5px] font-medium text-gray-500 border-b border-gray-200 dark:border-gray-700">
                    <th className="py-2.5 px-3">Invoice</th>
                    <th className="py-2.5 px-3">Customer</th>
                    <th className="py-2.5 px-3">Mode</th>
                    <th className="py-2.5 px-3">Total</th>
                    <th className="py-2.5 px-3">Date</th>
                    <th className="py-2.5 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-700/60">
                  {data.transactions.map((tx) => (
                    <tr key={tx.id}>
                      <td className="py-2.5 px-3 font-medium">
                        <button
                          type="button"
                          onClick={() => openInvoice(tx.id)}
                          className="text-blue-600 dark:text-blue-400 hover:underline font-semibold"
                        >
                          {tx.invoice_no}
                        </button>
                      </td>
                      <td className="py-2.5 px-3">{tx.customer_name || "Walk-in"}</td>
                      <td className="py-2.5 px-3">{tx.payment_mode}</td>
                      <td className="py-2.5 px-3 font-semibold tabular-nums">
                        {formatCurrency(tx.total_amount)}
                      </td>
                      <td className="py-2.5 px-3 text-[12px] text-gray-500">
                        {new Date(tx.created_at).toLocaleString()}
                      </td>
                      <td className="py-2.5 px-3 text-right space-x-1">
                        <button
                          type="button"
                          title="Edit Invoice"
                          onClick={() => setEditInv(tx)}
                          className="p-1.5 rounded hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-600 dark:text-gray-300"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          title="Delete Invoice"
                          onClick={() => setDeleteInv(tx)}
                          className="p-1.5 rounded hover:bg-rose-50 dark:hover:bg-rose-950/30 text-rose-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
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
