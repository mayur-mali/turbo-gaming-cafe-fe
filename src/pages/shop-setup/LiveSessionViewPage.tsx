import { useEffect, useState } from "react";
import { QrCode, ExternalLink, Copy, ChevronDown, ChevronRight } from "lucide-react";
import { apiFetch } from "../../lib/api";
import { useToast } from "../../components/Toast";
import { Card, PageHeader } from "../../components/UiPrimitives";

interface Resource {
  id: number;
  name: string;
  game_type_name: string;
  live_view_enabled: boolean;
}

export default function LiveSessionViewPage() {
  const { notify } = useToast();
  const [resources, setResources] = useState<Resource[]>([]);
  const [howOpen, setHowOpen] = useState(false);

  const load = async () => {
    const data = await apiFetch<Resource[]>("/api/shop-setup/resources");
    setResources(data);
  };

  useEffect(() => {
    load().catch((e) => notify(e.message, "error"));
  }, []);

  const toggle = async (r: Resource) => {
    await apiFetch(`/api/shop-setup/resources/${r.id}`, {
      method: "PUT",
      body: JSON.stringify({ live_view_enabled: !r.live_view_enabled }),
    });
    notify(`${r.name} live view ${!r.live_view_enabled ? "enabled" : "disabled"}`);
    load();
  };

  return (
    <div className="space-y-5 max-w-6xl">
      <PageHeader
        title="Live Session View"
        subtitle="Per-station QR codes so customers can scan and monitor their live timer and bill."
      />

      {/* Collapsible How It Works */}
      <div className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-4">
        <button
          type="button"
          onClick={() => setHowOpen((o) => !o)}
          className="w-full flex items-center justify-between text-[13px] font-semibold"
        >
          <span>How it works · See how the QR codes work in 4 steps</span>
          {howOpen ? (
            <ChevronDown className="w-4 h-4 text-gray-400" />
          ) : (
            <ChevronRight className="w-4 h-4 text-gray-400" />
          )}
        </button>
        {howOpen && (
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-[12px] mt-3 pt-3 border-t border-gray-200 dark:border-gray-700">
            {[
              "1. Print or display each station's QR code at the seat.",
              "2. Player scans the QR code with their phone camera.",
              "3. They see live elapsed time, rate, and current bill.",
              "4. Disable Customer Access anytime per station below.",
            ].map((step) => (
              <div
                key={step}
                className="p-3 rounded-lg bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700"
              >
                {step}
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {resources.map((r) => {
          const url = `${window.location.origin}/live/${r.id}`;
          const qrSrc = `https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(
            url
          )}`;
          return (
            <Card
              key={r.id}
              title={r.name}
              subtitle={r.game_type_name}
              actions={
                <label className="inline-flex items-center gap-1.5 text-[12px] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={r.live_view_enabled}
                    onChange={() => toggle(r)}
                  />
                  <span>{r.live_view_enabled ? "Active" : "Off"}</span>
                </label>
              }
            >
              <div className="flex flex-col items-center gap-3">
                <div className="p-3 rounded-xl bg-white border border-gray-200">
                  {r.live_view_enabled ? (
                    <img src={qrSrc} alt={`${r.name} QR`} className="w-36 h-36" />
                  ) : (
                    <div className="w-36 h-36 flex items-center justify-center text-gray-400">
                      <QrCode className="w-12 h-12" />
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-2 w-full">
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(url);
                      notify("Copied live link");
                    }}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 h-8 px-3 rounded-lg border border-gray-200 dark:border-gray-700 text-[12px] font-medium hover:bg-gray-50 dark:hover:bg-gray-700"
                  >
                    <Copy className="w-3.5 h-3.5" /> Copy Link
                  </button>
                  <a
                    href={qrSrc}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 h-8 px-3 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[12px] font-medium"
                  >
                    <ExternalLink className="w-3.5 h-3.5" /> Open
                  </a>
                </div>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
