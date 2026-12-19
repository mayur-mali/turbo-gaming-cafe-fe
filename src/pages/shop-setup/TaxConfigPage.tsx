import { useEffect, useState } from "react";
import { Save, Receipt } from "lucide-react";
import { apiFetch } from "../../lib/api";
import { useToast } from "../../components/Toast";
import { Card, PageHeader, ToggleSwitch } from "../../components/UiPrimitives";

interface TaxConfig {
  registered_name: string;
  business_email: string;
  business_phone: string;
  address: string;
  gst_enabled: boolean;
  gstin: string;
  gaming_tax_pct: number;
  food_tax_pct: number;
  composition_dealer: boolean;
}

export default function TaxConfigPage() {
  const { notify } = useToast();
  const [form, setForm] = useState<TaxConfig>({
    registered_name: "",
    business_email: "",
    business_phone: "",
    address: "",
    gst_enabled: false,
    gstin: "",
    gaming_tax_pct: 18,
    food_tax_pct: 5,
    composition_dealer: false,
  });

  useEffect(() => {
    apiFetch<TaxConfig>("/api/shop-setup/tax")
      .then(setForm)
      .catch((e) => notify(e.message, "error"));
  }, []);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch("/api/shop-setup/tax", {
        method: "PUT",
        body: JSON.stringify(form),
      });
      notify("Tax & GST configuration saved");
    } catch (err: unknown) {
      notify((err as Error).message, "error");
    }
  };

  return (
    <form onSubmit={save} className="space-y-6 max-w-4xl">
      <PageHeader
        title="Tax & GST Settings"
        subtitle="Configure registered business identity and category-wise tax rates for invoices."
        icon={<Receipt className="w-4 h-4" />}
        actions={
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium"
          >
            <Save className="w-4 h-4" /> Save Settings
          </button>
        }
      />

      <Card title="Business Identity">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">
              Registered Business Name
            </label>
            <input
              type="text"
              value={form.registered_name}
              onChange={(e) => setForm({ ...form, registered_name: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Business Email</label>
            <input
              type="email"
              value={form.business_email}
              onChange={(e) => setForm({ ...form, business_email: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Business Phone</label>
            <input
              type="text"
              value={form.business_phone}
              onChange={(e) => setForm({ ...form, business_phone: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">
              Detailed Address
            </label>
            <input
              type="text"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
            />
          </div>
        </div>
      </Card>

      <Card title="GST Configuration">
        <div className="space-y-4">
          <div className="flex flex-wrap gap-6">
            <ToggleSwitch
              checked={form.gst_enabled}
              onChange={(v) => setForm({ ...form, gst_enabled: v })}
              label={form.gst_enabled ? "GST Enabled" : "GST Disabled"}
            />
            <ToggleSwitch
              checked={form.composition_dealer}
              onChange={(v) => setForm({ ...form, composition_dealer: v })}
              label="Composition Dealer"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">GSTIN</label>
              <input
                type="text"
                placeholder="e.g., 33FSDPS0632E1Z1"
                value={form.gstin}
                onChange={(e) => setForm({ ...form, gstin: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm uppercase"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">
                Gaming Tax (%)
              </label>
              <input
                type="number"
                step="0.5"
                value={form.gaming_tax_pct}
                onChange={(e) => setForm({ ...form, gaming_tax_pct: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">
                Food & Beverages Tax (%)
              </label>
              <input
                type="number"
                step="0.5"
                value={form.food_tax_pct}
                onChange={(e) => setForm({ ...form, food_tax_pct: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
              />
            </div>
          </div>
        </div>
      </Card>
    </form>
  );
}
