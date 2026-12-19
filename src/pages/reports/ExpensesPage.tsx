import { useEffect, useState } from "react";
import { Plus, Trash2, Wallet, X, TrendingUp, TrendingDown } from "lucide-react";
import { apiFetch, formatCurrency, getCached } from "../../lib/api";
import { useToast } from "../../components/Toast";
import { KpiStrip, PageHeader } from "../../components/UiPrimitives";
import DateFilterBar, { getInitialDateFilter } from "../../components/DateFilterBar";

interface ExpenseEntry {
  id: number;
  entry_type: "expense" | "income";
  category: string;
  description: string;
  amount: number;
  payment_type?: string;
  entry_date: string;
}

interface ExpensesResponse {
  year: number;
  month: number;
  kpis: {
    gross_revenue: number;
    other_income: number;
    expenses: number;
    net_profit: number;
    profit_margin_pct: number;
  };
  entries: ExpenseEntry[];
}

export default function ExpensesPage() {
  const { notify } = useToast();
  const [filter, setFilter] = useState(() => getInitialDateFilter("month"));
  const [data, setData] = useState<ExpensesResponse | null>(() => {
    const init = getInitialDateFilter("month");
    return getCached<ExpensesResponse>(
      `/api/reports/expenses?year=${init.year}&month=${init.month}`
    );
  });
  const [activeTab, setActiveTab] = useState<"expense" | "income">("expense");
  const [search, setSearch] = useState("");
  const [catFilter, setCatFilter] = useState("All");

  // Modal state
  const [modalVariant, setModalVariant] = useState<"expense" | "income" | null>(null);
  const [category, setCategory] = useState("Electricity");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [entryDate, setEntryDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [paymentType, setPaymentType] = useState<"Cash" | "Online" | "Split">("Cash");

  const load = async () => {
    const res = await apiFetch<ExpensesResponse>(
      `/api/reports/expenses?year=${filter.year}&month=${filter.month}`
    );
    setData(res);
  };

  useEffect(() => {
    load().catch((e) => notify(e.message, "error"));
  }, [filter.year, filter.month]);

  const addEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!amount || !modalVariant) return;
    await apiFetch("/api/reports/expenses", {
      method: "POST",
      body: JSON.stringify({
        entry_type: modalVariant,
        category,
        description,
        amount: Number(amount),
        payment_type: paymentType,
        entry_date: entryDate,
      }),
    });
    setModalVariant(null);
    setDescription("");
    setAmount("");
    notify(modalVariant === "expense" ? "Expense added" : "Other income added");
    load();
  };

  const remove = async (id: number) => {
    await apiFetch(`/api/reports/expenses/${id}`, { method: "DELETE" });
    notify("Entry deleted");
    load();
  };

  const entries = data?.entries || [];
  const expenseCount = entries.filter((e) => e.entry_type === "expense").length;
  const incomeCount = entries.filter((e) => e.entry_type === "income").length;
  const tabEntries = entries.filter((e) => e.entry_type === activeTab);
  const categories = ["All", ...Array.from(new Set(tabEntries.map((e) => e.category)))];
  const visible = tabEntries.filter(
    (e) =>
      (catFilter === "All" || e.category === catFilter) &&
      (e.category.toLowerCase().includes(search.toLowerCase()) ||
        e.description.toLowerCase().includes(search.toLowerCase()))
  );

  return (
    <div className="space-y-4 max-w-7xl">
      <PageHeader
        title="Expenses & Other Income"
        subtitle="Track monthly operating expenses, other income, net profit, and profit margin"
        icon={<Wallet className="w-4 h-4" />}
      />

      <DateFilterBar
        value={filter}
        onChange={setFilter}
        showMonth={true}
        rightActions={
          <>
            <button
              type="button"
              onClick={() => {
                setCategory("Accessories Sale");
                setModalVariant("income");
              }}
              className="h-8 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[12px] font-medium inline-flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" /> Add Income
            </button>
            <button
              type="button"
              onClick={() => {
                setCategory("Electricity");
                setModalVariant("expense");
              }}
              className="h-8 px-3 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[12px] font-medium inline-flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" /> Add Expense
            </button>
          </>
        }
      />

      {data && (
        <KpiStrip
          items={[
            { label: "Gross Revenue", value: formatCurrency(data.kpis.gross_revenue) },
            { label: "Other Income", value: formatCurrency(data.kpis.other_income) },
            {
              label: "Expenses",
              value: formatCurrency(data.kpis.expenses),
              valueClass: "text-rose-600 dark:text-rose-400",
            },
            {
              label: "Net Profit",
              value: formatCurrency(data.kpis.net_profit),
              valueClass: "text-emerald-600 dark:text-emerald-400",
            },
            { label: "Profit Margin", value: `${data.kpis.profit_margin_pct}%` },
          ]}
        />
      )}

      {/* Tabbed Entries Card */}
      <div className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 overflow-hidden">
        <div className="px-4 border-b border-gray-200 dark:border-gray-700 flex flex-wrap items-center justify-between gap-3">
          <div className="flex gap-4">
            <button
              type="button"
              onClick={() => {
                setActiveTab("expense");
                setCatFilter("All");
              }}
              className={`py-3 text-[13px] font-medium border-b-2 transition-colors ${
                activeTab === "expense"
                  ? "border-rose-600 text-rose-600"
                  : "border-transparent text-gray-500"
              }`}
            >
              Expense Entries ({expenseCount})
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab("income");
                setCatFilter("All");
              }}
              className={`py-3 text-[13px] font-medium border-b-2 transition-colors ${
                activeTab === "income"
                  ? "border-emerald-600 text-emerald-600"
                  : "border-transparent text-gray-500"
              }`}
            >
              Income Entries ({incomeCount})
            </button>
          </div>
          <input
            type="search"
            placeholder={activeTab === "expense" ? "Search expenses..." : "Search income..."}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-8 my-2 px-3 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-[12px]"
          />
        </div>

        {/* Category Filter Pills */}
        <div className="px-4 py-2.5 border-b border-gray-100 dark:border-gray-700/60 flex flex-wrap gap-1.5">
          {categories.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCatFilter(c)}
              className={`px-3 py-1 rounded-full text-[11.5px] font-medium ${
                catFilter === c
                  ? "bg-slate-900 dark:bg-white text-white dark:text-slate-900"
                  : "bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300"
              }`}
            >
              {c}
            </button>
          ))}
        </div>

        <div className="p-4 divide-y divide-gray-100 dark:divide-gray-700/60">
          {visible.length === 0 ? (
            <div className="py-8 text-center text-xs text-gray-400">
              No {activeTab} entries found for this month.
            </div>
          ) : (
            visible.map((entry) => (
              <div key={entry.id} className="py-2.5 flex items-center justify-between gap-3">
                <div>
                  <div className="text-[13px] font-medium">
                    {entry.category}{" "}
                    <span className="ml-1.5 px-2 py-0.5 rounded bg-gray-100 dark:bg-gray-700 text-[11px]">
                      {entry.payment_type || "Cash"}
                    </span>
                  </div>
                  <div className="text-[12px] text-gray-500">
                    {entry.description || "—"} · {new Date(entry.entry_date).toLocaleDateString()}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span
                    className={`text-[13px] font-semibold tabular-nums ${
                      entry.entry_type === "income" ? "text-emerald-600" : "text-rose-600"
                    }`}
                  >
                    {entry.entry_type === "income" ? "+" : "-"}
                    {formatCurrency(entry.amount)}
                  </span>
                  <button type="button" onClick={() => remove(entry.id)} className="p-1 text-rose-600">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Add Expense / Add Income Modal */}
      {modalVariant && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={addEntry}
            className="w-full max-w-md rounded-xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-3.5 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div
                  className={`p-2 rounded-lg ${
                    modalVariant === "income"
                      ? "bg-emerald-50 text-emerald-600"
                      : "bg-rose-50 text-rose-600"
                  }`}
                >
                  {modalVariant === "income" ? (
                    <TrendingUp className="w-4 h-4" />
                  ) : (
                    <TrendingDown className="w-4 h-4" />
                  )}
                </div>
                <h3 className="text-sm font-semibold">
                  {modalVariant === "income" ? "Add Other Income" : "Add Expense"}
                </h3>
              </div>
              <button type="button" onClick={() => setModalVariant(null)}>
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              <div>
                <label className="block font-medium text-gray-500 mb-1">Category *</label>
                <input
                  type="text"
                  required
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-[13px]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-gray-500 mb-1">Amount (₹) *</label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-[13px]"
                  />
                </div>
                <div>
                  <label className="block font-medium text-gray-500 mb-1">Date *</label>
                  <input
                    type="date"
                    required
                    value={entryDate}
                    onChange={(e) => setEntryDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-[13px]"
                  />
                </div>
              </div>
              <div>
                <label className="block font-medium text-gray-500 uppercase mb-1.5">
                  PAYMENT TYPE
                </label>
                <div className="grid grid-cols-3 bg-gray-100 dark:bg-gray-900 p-1 rounded-lg">
                  {(["Cash", "Online", "Split"] as const).map((pt) => (
                    <button
                      key={pt}
                      type="button"
                      onClick={() => setPaymentType(pt)}
                      className={`py-1.5 rounded-md text-xs font-medium ${
                        paymentType === pt
                          ? "bg-white dark:bg-gray-700 text-blue-600 dark:text-white shadow-sm"
                          : "text-gray-500"
                      }`}
                    >
                      {pt}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block font-medium text-gray-500 mb-1">Notes (optional)</label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-[13px]"
                />
              </div>
            </div>

            <div className="px-5 pb-5 flex gap-3">
              <button
                type="button"
                onClick={() => setModalVariant(null)}
                className="flex-1 py-2 rounded-lg bg-gray-100 dark:bg-gray-700 text-xs font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                className={`flex-1 py-2 rounded-lg text-white text-xs font-medium ${
                  modalVariant === "income"
                    ? "bg-emerald-600 hover:bg-emerald-700"
                    : "bg-rose-600 hover:bg-rose-700"
                }`}
              >
                {modalVariant === "income" ? "Save Income" : "Save Expense"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
