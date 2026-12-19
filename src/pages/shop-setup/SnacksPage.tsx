import { useEffect, useState } from "react";
import { Plus, Trash2, PackagePlus } from "lucide-react";
import { apiFetch, formatCurrency } from "../../lib/api";
import { useToast } from "../../components/Toast";
import { Card, PageHeader } from "../../components/UiPrimitives";

interface Snack {
  id: number;
  name: string;
  is_inventory: boolean;
  sale_price: number;
  purchase_price: number;
  stock_qty: number;
}

export default function SnacksPage() {
  const { notify } = useToast();
  const [snacks, setSnacks] = useState<Snack[]>([]);
  const [tab, setTab] = useState<"inventory" | "non_inventory">("inventory");
  const [name, setName] = useState("");
  const [isInventory, setIsInventory] = useState(true);
  const [salePrice, setSalePrice] = useState("");
  const [purchasePrice, setPurchasePrice] = useState("");
  const [stockQty, setStockQty] = useState("10");

  const load = async () => {
    const data = await apiFetch<Snack[]>("/api/shop-setup/snacks");
    setSnacks(data);
  };

  useEffect(() => {
    load().catch((e) => notify(e.message, "error"));
  }, []);

  const addSnack = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !salePrice) return;
    try {
      await apiFetch("/api/shop-setup/snacks", {
        method: "POST",
        body: JSON.stringify({
          name: name.trim(),
          is_inventory: isInventory,
          sale_price: Number(salePrice),
          purchase_price: Number(purchasePrice || 0),
          stock_qty: isInventory ? Number(stockQty || 0) : 0,
        }),
      });
      setName("");
      setSalePrice("");
      setPurchasePrice("");
      notify("Snack item added");
      load();
    } catch (err: unknown) {
      notify((err as Error).message, "error");
    }
  };

  const adjustStock = async (id: number, delta: number) => {
    await apiFetch(`/api/shop-setup/snacks/${id}/stock`, {
      method: "POST",
      body: JSON.stringify({
        change_qty: delta,
        reason: delta > 0 ? "restock" : "write_off",
      }),
    });
    notify(delta > 0 ? `Added ${delta} to stock` : `Removed ${Math.abs(delta)} from stock`);
    load();
  };

  const remove = async (id: number) => {
    await apiFetch(`/api/shop-setup/snacks/${id}`, { method: "DELETE" });
    notify("Item deleted");
    load();
  };

  const filtered = snacks.filter((s) => (tab === "inventory" ? s.is_inventory : !s.is_inventory));

  return (
    <div className="space-y-6 max-w-5xl">
      <PageHeader
        title="Manage Snacks"
        subtitle="Configure kitchen & snacks menu, purchase prices for P&L, and inventory stock."
        actions={
          <div className="flex rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-1">
            <button
              type="button"
              onClick={() => setTab("inventory")}
              className={`px-3 py-1.5 rounded-md text-xs font-medium ${
                tab === "inventory" ? "bg-indigo-600 text-white" : "text-slate-600 dark:text-slate-300"
              }`}
            >
              Inventory (Stock Tracked)
            </button>
            <button
              type="button"
              onClick={() => setTab("non_inventory")}
              className={`px-3 py-1.5 rounded-md text-xs font-medium ${
                tab === "non_inventory"
                  ? "bg-indigo-600 text-white"
                  : "text-slate-600 dark:text-slate-300"
              }`}
            >
              Non-Inventory
            </button>
          </div>
        }
      />

      <Card title="Add Snack Item">
        <form onSubmit={addSnack} className="grid grid-cols-1 sm:grid-cols-6 gap-3">
          <input
            type="text"
            placeholder="Item Name *"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="sm:col-span-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
          />
          <select
            value={isInventory ? "inv" : "non"}
            onChange={(e) => setIsInventory(e.target.value === "inv")}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
          >
            <option value="inv">Inventory</option>
            <option value="non">Non-Inventory</option>
          </select>
          <input
            type="number"
            placeholder="Sale Price (₹) *"
            value={salePrice}
            onChange={(e) => setSalePrice(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
          />
          <input
            type="number"
            placeholder="Cost Price (₹)"
            value={purchasePrice}
            onChange={(e) => setPurchasePrice(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
          />
          {isInventory ? (
            <input
              type="number"
              placeholder="Initial Stock"
              value={stockQty}
              onChange={(e) => setStockQty(e.target.value)}
              className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
            />
          ) : (
            <div />
          )}
          <div className="sm:col-span-6">
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium"
            >
              <Plus className="w-4 h-4" /> Add Item
            </button>
          </div>
        </form>
      </Card>

      <Card title={tab === "inventory" ? "Inventory Items" : "Non-Inventory Items"}>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-slate-500 border-b border-slate-200 dark:border-slate-800">
                <th className="py-2">Item</th>
                <th className="py-2">Sale Price</th>
                <th className="py-2">Purchase Cost</th>
                {tab === "inventory" && <th className="py-2">Stock</th>}
                <th className="py-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {filtered.map((s) => (
                <tr key={s.id}>
                  <td className="py-3 font-medium">{s.name}</td>
                  <td className="py-3">{formatCurrency(s.sale_price)}</td>
                  <td className="py-3 text-slate-500">{formatCurrency(s.purchase_price)}</td>
                  {tab === "inventory" && (
                    <td className="py-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                          s.stock_qty > 5
                            ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                            : "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300"
                        }`}
                      >
                        {s.stock_qty} units
                      </span>
                    </td>
                  )}
                  <td className="py-3 text-right space-x-2">
                    {tab === "inventory" && (
                      <>
                        <button
                          type="button"
                          onClick={() => adjustStock(s.id, 10)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 text-xs"
                        >
                          <PackagePlus className="w-3 h-3" /> +10
                        </button>
                        <button
                          type="button"
                          onClick={() => adjustStock(s.id, -1)}
                          className="px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-xs"
                        >
                          -1
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => remove(s.id)}
                      className="p-1 text-rose-600"
                    >
                      <Trash2 className="w-4 h-4 inline" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
