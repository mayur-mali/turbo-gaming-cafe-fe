import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { Gamepad2, Clock } from "lucide-react";
import { apiFetch, formatCurrency } from "../lib/api";

interface PublicLiveResponse {
  shopName: string;
  station: {
    id: number;
    name: string;
    game_type_name: string;
    base_rate_per_hr: number;
    live_view_enabled: boolean;
    status: string;
  } | null;
  session: {
    id: number;
    resource_id: number;
    players: number;
    started_at: string;
    paused_at: string | null;
    accumulated_paused_sec: number;
    status: string;
    snacks_used_json: { name: string; qty: number; sale_price: number }[];
  } | null;
}

export default function PublicLiveStationPage() {
  const { id } = useParams();
  const resourceId = Number(id);
  const [data, setData] = useState<PublicLiveResponse | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const load = () =>
    apiFetch<PublicLiveResponse>(`/api/public/live/${resourceId}`)
      .then(setData)
      .catch(() => {});

  useEffect(() => {
    load();
    const tick = setInterval(() => setNowMs(Date.now()), 1000);
    const poll = setInterval(load, 5000);
    return () => {
      clearInterval(tick);
      clearInterval(poll);
    };
  }, [resourceId]);

  if (!data) {
    return (
      <div className="min-h-screen bg-[#0b1020] text-white flex items-center justify-center p-4 text-sm">
        Loading station...
      </div>
    );
  }

  const { station, session, shopName } = data;

  if (!station || !station.live_view_enabled) {
    return (
      <div className="min-h-screen bg-[#0b1020] text-slate-300 flex items-center justify-center p-6 text-center text-sm">
        Live session view is disabled or unavailable for this station.
      </div>
    );
  }

  let elapsed = 0;
  if (session) {
    const startMs = new Date(session.started_at).getTime();
    const paused = Number(session.accumulated_paused_sec || 0);
    elapsed =
      session.status === "Paused" && session.paused_at
        ? Math.max(0, Math.floor((new Date(session.paused_at).getTime() - startMs) / 1000) - paused)
        : Math.max(0, Math.floor((nowMs - startMs) / 1000) - paused);
  }
  const h = String(Math.floor(elapsed / 3600)).padStart(2, "0");
  const m = String(Math.floor((elapsed % 3600) / 60)).padStart(2, "0");
  const s = String(elapsed % 60).padStart(2, "0");

  const units = session ? Math.max(1, Math.ceil(elapsed / 3600)) : 0;
  const snacksCost = (session?.snacks_used_json || []).reduce(
    (sum, x) => sum + Number(x.sale_price) * Number(x.qty),
    0
  );
  const estCost = units * Number(station.base_rate_per_hr) + snacksCost;

  return (
    <div className="min-h-screen bg-[#0b1020] text-white flex items-center justify-center p-4">
      <div className="w-full max-w-sm rounded-2xl bg-gray-800 border border-gray-700 p-6 space-y-5 text-center shadow-2xl">
        <div className="flex items-center justify-center gap-2 text-indigo-400 text-xs font-semibold uppercase tracking-wider">
          <Gamepad2 className="w-4 h-4" />
          <span>{shopName || "Turbo Gaming Zone"}</span>
        </div>

        <div>
          <h1 className="text-xl font-bold">{station.name}</h1>
          <p className="text-xs text-gray-400 mt-0.5">
            {station.game_type_name} · ₹{Number(station.base_rate_per_hr).toFixed(2)}/hr
          </p>
        </div>

        <div className="rounded-xl bg-gray-900 border border-gray-700 p-4">
          <div className="flex items-center justify-center gap-1.5 text-xs text-gray-400 mb-1">
            <Clock className="w-3.5 h-3.5" />
            <span>{session ? session.status : "Idle — Ready to Play"}</span>
          </div>
          <div className="text-4xl font-bold tabular-nums tracking-tight">
            {h}:{m}:{s}
          </div>
        </div>

        <div className="flex items-center justify-between pt-3 border-t border-gray-700 text-sm">
          <span className="text-gray-400">Current Estimate</span>
          <span className="text-xl font-bold text-emerald-400 tabular-nums">
            {formatCurrency(estCost)}
          </span>
        </div>
      </div>
    </div>
  );
}
