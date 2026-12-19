import { useEffect, useState } from "react";
import { Save } from "lucide-react";
import { apiFetch } from "../../lib/api";
import { useToast } from "../../components/Toast";
import { Card, PageHeader } from "../../components/UiPrimitives";

interface ShopDetails {
  shop_name: string;
  contact_number: string;
  business_type: string;
  country: string;
  timezone: string;
  state: string;
  language: string;
  email: string;
  upi_id: string;
  gstin: string;
  whatsapp_message: string;
  shop_day_start_hour: number;
}

export default function ShopDetailsPage() {
  const { notify } = useToast();
  const [form, setForm] = useState<ShopDetails>({
    shop_name: "Turbo Gaming Zone",
    contact_number: "",
    business_type: "Gaming Cafe",
    country: "India",
    timezone: "Asia/Kolkata",
    state: "",
    language: "English",
    email: "",
    upi_id: "",
    gstin: "",
    whatsapp_message: "",
    shop_day_start_hour: 0,
  });

  useEffect(() => {
    apiFetch<ShopDetails>("/api/shop-setup/details")
      .then(setForm)
      .catch((e) => notify(e.message, "error"));
  }, []);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch("/api/shop-setup/details", {
        method: "PUT",
        body: JSON.stringify(form),
      });
      notify("Shop details saved");
    } catch (err: unknown) {
      notify((err as Error).message, "error");
    }
  };

  return (
    <form onSubmit={save} className="space-y-6 max-w-4xl">
      <PageHeader
        title="Shop Details"
        subtitle="Configure shop profile, UPI payment ID, shop operating day cutoff, and WhatsApp receipt template."
        actions={
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium"
          >
            <Save className="w-4 h-4" /> Save Changes
          </button>
        }
      />

      <Card title="Basic Information">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Shop Name *</label>
            <input
              type="text"
              required
              value={form.shop_name}
              onChange={(e) => setForm({ ...form, shop_name: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Contact Number</label>
            <input
              type="text"
              value={form.contact_number}
              onChange={(e) => setForm({ ...form, contact_number: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Business Type</label>
            <select
              value={form.business_type}
              onChange={(e) => setForm({ ...form, business_type: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
            >
              <option value="Gaming Cafe">Gaming Cafe</option>
              <option value="Esports Center">Esports Center</option>
              <option value="PS5 Lounge">PS5 Lounge</option>
              <option value="Snooker & Billiards">Snooker & Billiards</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">State (GST)</label>
            <input
              type="text"
              value={form.state}
              onChange={(e) => setForm({ ...form, state: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Timezone</label>
            <input
              type="text"
              value={form.timezone}
              onChange={(e) => setForm({ ...form, timezone: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">
              Shop Day Start Hour (0–23)
            </label>
            <input
              type="number"
              min="0"
              max="23"
              value={form.shop_day_start_hour}
              onChange={(e) =>
                setForm({ ...form, shop_day_start_hour: Number(e.target.value) })
              }
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
            />
          </div>
        </div>
      </Card>

      <Card title="Digital Presence & WhatsApp Receipts">
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Email</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">
                UPI ID (for WhatsApp Payment Links)
              </label>
              <input
                type="text"
                placeholder="e.g., turbozone@upi"
                value={form.upi_id}
                onChange={(e) => setForm({ ...form, upi_id: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
              />
            </div>
          </div>
          <div>
            <div className="flex justify-between mb-1">
              <label className="text-xs font-medium text-slate-500">
                Custom WhatsApp Message
              </label>
              <span className="text-[11px] text-slate-400">
                {form.whatsapp_message.length}/3000
              </span>
            </div>
            <textarea
              rows={3}
              maxLength={3000}
              value={form.whatsapp_message}
              onChange={(e) => setForm({ ...form, whatsapp_message: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
            />
          </div>
        </div>
      </Card>
    </form>
  );
}
