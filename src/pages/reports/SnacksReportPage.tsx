import { useEffect, useState } from "react";
import { Coffee } from "lucide-react";
import { apiFetch, formatCurrency } from "../../lib/api";
import { useToast } from "../../components/Toast";
import { Card, KpiStrip, PageHeader } from "../../components/UiPrimitives";
import DateFilterBar, {
  getInitialDateFilter,
  resolveDateRange,
} from "../../components/DateFilterBar";

interface SnacksReportResponse {
  kpis: {
    total_revenue: number;
    total_cost: number;
    net_profit: number;
    items_sold: number;
  };
  breakdown: {
    snack_name: string;
    qty_sold: number;
    revenue: number;
    cost: number;
    profit: number;
  }[];
  stock: {
    id: number;
    name: string;
    is_inventory: boolean;
    sale_price: number;
    purchase_price: number;
    stock_qty: number;
  }[];
  stockLogs: {
    id: number;
    snack_name: string;
    change_qty: number;
    reason: string;
    note: string;
    created_at: string;
  }[];
}

export default function SnacksReportPage() {
  const { notify } = useToast();
  const [tab, setTab] = useState<"sales" | "pnl" | "stock">("sales");
  const [filter, setFilter] = useState(() => getInitialDateFilter("date"));
  const [data, setData] = useState<SnacksReportResponse | null>(null);

  useEffect(() => {
    const { from, to } = resolveDateRange(filter);
    const qs = new URLSearchParams({ from, to });
    apiFetch<SnacksReportResponse>(`/api/reports/snacks?${qs}`)
      .then(setData)
      .catch((e) => notify(e.message, "error"));
  }, [filter]);

  return (
    <div className="space-y-4 max-w-7xl">
      <PageHeader
        title="Snacks Report"
        subtitle="Track snack sales, profit & loss, and inventory stock movements"
        icon={<Coffee className="w-4 h-4" />}
        actions={
          <div className="flex rounded-lg bg-gray-100 dark:bg-gray-900 p-1">
            {(["sales", "pnl", "stock"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTab(t)}
                className={`px-3 py-1 rounded-md text-[12px] font-medium ${
                  tab === t
                    ? "bg-white dark:bg-gray-700 text-blue-700 dark:text-white shadow-sm"
                    : "text-gray-600 dark:text-gray-300"
                }`}
              >
                {t === "sales" ? "Sales" : t === "pnl" ? "Profit & Loss" : "Stock"}
              </button>
            ))}
          </div>
        }
      />

      <DateFilterBar value={filter} onChange={setFilter} showMonth={true} />

      {data && (
        <>
          <KpiStrip
            items={[
              { label: "Total Revenue", value: formatCurrency(data.kpis.total_revenue) },
              { label: "Total Cost", value: formatCurrency(data.kpis.total_cost) },
              {
                label: "Net Profit",
                value: formatCurrency(data.kpis.net_profit),
                valueClass: "text-emerald-600 dark:text-emerald-400",
              },
              { label: "Items Sold", value: data.kpis.items_sold },
            ]}
          />

          {tab !== "stock" ? (
            <Card title={tab === "sales" ? "Sales Breakdown" : "Profit & Loss by Item"}>
              <div className="overflow-x-auto">
                <table className="w-full text-[13px]">
                  <thead className="bg-gray-50/80 dark:bg-gray-900/50">
                    <tr className="text-left text-[11.5px] font-medium text-gray-500 border-b border-gray-200 dark:border-gray-700">
                      <th className="py-2.5 px-3">Item</th>
                      <th className="py-2.5 px-3">Qty Sold</th>
                      <th className="py-2.5 px-3">Revenue</th>
                      {tab === "pnl" && (
                        <>
                          <th className="py-2.5 px-3">Cost</th>
                          <th className="py-2.5 px-3">Net Profit</th>
                        </>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-gray-700/60">
                    {data.breakdown.map((b) => (
                      <tr key={b.snack_name}>
                        <td className="py-2.5 px-3 font-medium">{b.snack_name}</td>
                        <td className="py-2.5 px-3">{b.qty_sold}</td>
                        <td className="py-2.5 px-3">{formatCurrency(b.revenue)}</td>
                        {tab === "pnl" && (
                          <>
                            <td className="py-2.5 px-3 text-gray-500">{formatCurrency(b.cost)}</td>
                            <td className="py-2.5 px-3 font-semibold text-emerald-600">
                              {formatCurrency(b.profit)}
                            </td>
                          </>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <Card title="Current Stock Levels">
                <div className="divide-y divide-gray-100 dark:divide-gray-700/60">
                  {data.stock.map((s) => (
                    <div key={s.id} className="py-2.5 flex justify-between text-[13px]">
                      <span>{s.name}</span>
                      <span className="font-medium">
                        {s.is_inventory ? `${s.stock_qty} units` : "Non-inventory"}
                      </span>
                    </div>
                  ))}
                </div>
              </Card>
              <Card title="Recent Stock Adjustments">
                <div className="divide-y divide-gray-100 dark:divide-gray-700/60">
                  {data.stockLogs.map((l) => (
                    <div key={l.id} className="py-2.5 flex justify-between text-[12px]">
                      <div>
                        <span className="font-medium">{l.snack_name}</span> · {l.reason}
                      </div>
                      <span className={l.change_qty >= 0 ? "text-emerald-600" : "text-rose-600"}>
                        {l.change_qty >= 0 ? `+${l.change_qty}` : l.change_qty}
                      </span>
                    </div>
                  ))}
                </div>
              </Card>
            </div>
          )}
        </>
      )}
    </div>
  );
}
