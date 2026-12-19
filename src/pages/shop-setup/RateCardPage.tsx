import { useEffect, useState } from "react";
import {
  Plus,
  Trash2,
  Save,
  Copy,
  Clock,
  Tag,
  Sparkles,
  Gift,
  Hourglass,
  ChevronDown,
  ChevronRight,
  UserPlus,
  UserMinus,
  Search,
} from "lucide-react";
import { apiFetch, getCached } from "../../lib/api";
import { useToast } from "../../components/Toast";
import { PageHeader } from "../../components/UiPrimitives";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;
const PRESETS = [
  "Badminton Court",
  "Billiards Table",
  "Carrom",
  "Chess",
  "Cricket Court",
  "Kids Fun & Play Zone",
  "Nintendo Switch",
  "PC/System Game",
  "Pickle Ball Court",
  "PlayStation (PS2)",
  "PlayStation (PS4)",
  "PlayStation (PS5)",
  "Sleeping Pods",
  "Snooker",
  "Steering Wheel",
  "Table Tennis",
  "VR Gaming",
  "Xbox",
];

interface AccessoryItem {
  name: string;
  billing: "fixed" | "time_based";
  price: number;
}

interface BonusTier {
  played_min: number;
  bonus_min: number;
}

interface DayPricingConfig {
  players: number;
  levels: number[]; // e.g. [60, 120]
  // fixed[day][playerIndex] = rate
  fixed: Record<string, number[]>;
  // custom[playerIndex][day][levelIndex] = rate
  custom: Record<number, Record<string, number[]>>;
}

interface HappyHoursConfig {
  enabled: boolean;
  from: string;
  to: string;
  days: string[];
  fixed: Record<string, number[]>;
  custom: Record<number, Record<string, number[]>>;
}

interface BonusTimeConfig {
  enabled: boolean;
  tiers: Record<string, BonusTier[]>;
}

interface GameType {
  id: number;
  name: string;
  pricing_mode: "fixed" | "custom";
  billing_interval_min: number;
  base_rate_per_hr: number;
  day_pricing_json: Partial<DayPricingConfig> | Record<string, unknown>;
  accessories_json: AccessoryItem[];
  grace_period_min: number;
  happy_hours_json: Partial<HappyHoursConfig> | unknown[];
  bonus_time_json: Partial<BonusTimeConfig> | unknown[];
}

function makeDefaultDayPricing(baseRate: number, interval = 60): DayPricingConfig {
  const fixed: Record<string, number[]> = {};
  const p1Custom: Record<string, number[]> = {};
  for (const d of DAYS) {
    fixed[d] = [baseRate];
    p1Custom[d] = [baseRate, baseRate * 2];
  }
  return {
    players: 1,
    levels: [interval, interval * 2],
    fixed,
    custom: { 0: p1Custom },
  };
}

function normalizeDayPricing(gt: GameType): DayPricingConfig {
  const raw = gt.day_pricing_json || {};
  const base = Number(gt.base_rate_per_hr || 80);
  const interval = Number(gt.billing_interval_min || 60);
  if (typeof raw.players === "number" && raw.fixed && raw.custom && Array.isArray(raw.levels)) {
    return raw as DayPricingConfig;
  }
  const def = makeDefaultDayPricing(base, interval);
  const legacy = raw as Record<string, unknown>;
  for (const d of DAYS) {
    if (typeof legacy[d] === "number") {
      def.fixed[d] = [Number(legacy[d])];
    }
  }
  return def;
}

function normalizeHappyHours(gt: GameType, dp: DayPricingConfig): HappyHoursConfig {
  const raw = Array.isArray(gt.happy_hours_json) ? {} : gt.happy_hours_json || {};
  return {
    enabled: Boolean(raw.enabled),
    from: raw.from || "10:00",
    to: raw.to || "16:00",
    days: Array.isArray(raw.days) ? raw.days : ["Mon", "Tue", "Wed", "Thu", "Fri"],
    fixed: raw.fixed || structuredClone(dp.fixed),
    custom: raw.custom || structuredClone(dp.custom),
  };
}

function normalizeBonusTime(gt: GameType): BonusTimeConfig {
  const raw = Array.isArray(gt.bonus_time_json) ? {} : gt.bonus_time_json || {};
  const tiers: Record<string, BonusTier[]> = {};
  for (const d of DAYS) {
    tiers[d] = Array.isArray(raw.tiers?.[d]) ? raw.tiers[d] : [];
  }
  return { enabled: Boolean(raw.enabled), tiers };
}

export default function RateCardPage() {
  const { notify } = useToast();
  const [gameTypes, setGameTypes] = useState<GameType[]>(
    () => getCached<GameType[]>("/api/shop-setup/rate-card") || []
  );
  const [search, setSearch] = useState("");
  const [expanded, setExpanded] = useState<Record<number, boolean>>({});
  const [activeTab, setActiveTab] = useState<Record<number, string>>({});
  const [loading, setLoading] = useState(
    () => !getCached<GameType[]>("/api/shop-setup/rate-card")
  );

  const load = async () => {
    try {
      const data = await apiFetch<GameType[]>("/api/shop-setup/rate-card");
      setGameTypes(data);
      if (data.length && Object.keys(expanded).length === 0) {
        setExpanded({ [data[0].id]: true });
      }
    } catch (e: unknown) {
      notify((e as Error).message, "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const addGameType = async (name: string, rate = 80) => {
    if (!name.trim()) return;
    try {
      const created = await apiFetch<GameType>("/api/shop-setup/rate-card", {
        method: "POST",
        body: JSON.stringify({
          name: name.trim(),
          base_rate_per_hr: Number(rate),
          day_pricing_json: makeDefaultDayPricing(rate, 60),
        }),
      });
      setExpanded((prev) => ({ ...prev, [created.id]: true }));
      notify(`Added "${name.trim()}"`);
      load();
    } catch (e: unknown) {
      notify((e as Error).message, "error");
    }
  };

  const updateLocal = (id: number, patch: Partial<GameType>) => {
    setGameTypes((prev) => prev.map((g) => (g.id === id ? { ...g, ...patch } : g)));
  };

  const saveGameType = async (gt: GameType) => {
    const dp = normalizeDayPricing(gt);
    const baseRate = dp.fixed.Mon?.[0] ?? gt.base_rate_per_hr;
    try {
      await apiFetch(`/api/shop-setup/rate-card/${gt.id}`, {
        method: "PUT",
        body: JSON.stringify({ ...gt, base_rate_per_hr: baseRate }),
      });
      notify(`Saved ${gt.name}`);
    } catch (e: unknown) {
      notify((e as Error).message, "error");
    }
  };

  const removeGameType = async (gt: GameType) => {
    try {
      await apiFetch(`/api/shop-setup/rate-card/${gt.id}`, { method: "DELETE" });
      notify(`Removed ${gt.name}`);
      load();
    } catch (e: unknown) {
      notify((e as Error).message, "error");
    }
  };

  const addedNames = new Set(gameTypes.map((g) => g.name.toLowerCase()));
  const filteredPresets = PRESETS.filter((p) =>
    p.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-5 max-w-6xl">
      <PageHeader
        title="Rate Card Setup"
        subtitle="Configure hourly pricing, billing intervals, accessories, happy hours, and bonus time"
        icon={<Tag className="w-4 h-4" />}
      />

      {/* Available Game Types */}
      <div className="rounded-xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 p-4 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[240px] max-w-md flex items-center">
            <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3" />
            <input
              type="text"
              placeholder="Search 18 game type presets..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 pl-8 pr-3 py-1.5 text-[13px]"
            />
          </div>
          <button
            type="button"
            onClick={() => addGameType(`Custom Game ${gameTypes.length + 1}`, 80)}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[13px] font-semibold"
          >
            <Plus className="w-4 h-4" /> Create New Game Type
          </button>
        </div>
        <div className="flex flex-wrap gap-2">
          {filteredPresets.map((p) => {
            const exists = addedNames.has(p.toLowerCase());
            return (
              <button
                key={p}
                type="button"
                disabled={exists}
                onClick={() => addGameType(p, 80)}
                className={`px-2.5 py-1 rounded-full text-[12px] font-medium border transition-colors ${
                  exists
                    ? "bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border-blue-400 dark:border-blue-700 cursor-not-allowed"
                    : "bg-gray-50 dark:bg-gray-900 text-gray-600 dark:text-gray-300 border-gray-200 dark:border-gray-700 hover:border-blue-400"
                }`}
              >
                {exists ? `✓ ${p}` : `+ ${p}`}
              </button>
            );
          })}
        </div>
      </div>

      {/* Added Game Types */}
      {loading ? (
        <div className="text-xs text-gray-500">Loading rate cards...</div>
      ) : (
        <div className="space-y-4">
          {gameTypes.map((gt) => {
            const dp = normalizeDayPricing(gt);
            const hh = normalizeHappyHours(gt, dp);
            const bt = normalizeBonusTime(gt);
            const accs: AccessoryItem[] = Array.isArray(gt.accessories_json)
              ? gt.accessories_json.map((a) => ({
                  name: a.name || "",
                  billing: a.billing || "fixed",
                  price: Number(a.price || 0),
                }))
              : [];
            const isOpen = Boolean(expanded[gt.id]);
            const tab = activeTab[gt.id] || "day";

            const setDp = (next: DayPricingConfig) =>
              updateLocal(gt.id, { day_pricing_json: next });

            const changePlayerCount = (delta: 1 | -1) => {
              const nextPlayers = Math.max(1, dp.players + delta);
              const nextFixed = { ...dp.fixed };
              const nextCustom = { ...dp.custom };
              if (delta === 1) {
                for (const d of DAYS) {
                  const arr = [...(nextFixed[d] || [80])];
                  arr.push(arr[arr.length - 1] ?? 80);
                  nextFixed[d] = arr;
                }
                const pIdx = nextPlayers - 1;
                const pMap: Record<string, number[]> = {};
                for (const d of DAYS) {
                  pMap[d] = dp.levels.map((_, li) => (nextCustom[0]?.[d]?.[li] ?? 80) * nextPlayers);
                }
                nextCustom[pIdx] = pMap;
              } else {
                for (const d of DAYS) {
                  nextFixed[d] = (nextFixed[d] || []).slice(0, nextPlayers);
                }
                delete nextCustom[nextPlayers];
              }
              setDp({ ...dp, players: nextPlayers, fixed: nextFixed, custom: nextCustom });
            };

            const changeLevelCount = (delta: 1 | -1) => {
              if (delta === -1 && dp.levels.length <= 2) return;
              const interval = Number(gt.billing_interval_min || 60);
              const nextLevels =
                delta === 1
                  ? [...dp.levels, (dp.levels[dp.levels.length - 1] || interval) + interval]
                  : dp.levels.slice(0, -1);
              const nextCustom = { ...dp.custom };
              for (let p = 0; p < dp.players; p++) {
                const pMap = { ...(nextCustom[p] || {}) };
                for (const d of DAYS) {
                  const row = [...(pMap[d] || [])];
                  if (delta === 1) row.push((row[row.length - 1] || 80) + 60);
                  else row.pop();
                  pMap[d] = row;
                }
                nextCustom[p] = pMap;
              }
              setDp({ ...dp, levels: nextLevels, custom: nextCustom });
            };

            return (
              <div
                key={gt.id}
                className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-4 space-y-3"
              >
                {/* Card Top Row */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-3 flex-1">
                    <div>
                      <label className="block text-[11px] font-medium text-gray-500 mb-0.5">
                        Game Type Name
                      </label>
                      <input
                        type="text"
                        value={gt.name}
                        onChange={(e) => updateLocal(gt.id, { name: e.target.value })}
                        className="px-3 py-1.5 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-[13px] font-semibold w-56"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-gray-500 mb-0.5">
                        Billing Interval (Min)
                      </label>
                      <input
                        type="number"
                        min="1"
                        value={gt.billing_interval_min}
                        onChange={(e) =>
                          updateLocal(gt.id, { billing_interval_min: Number(e.target.value) })
                        }
                        className="px-3 py-1.5 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-[13px] w-28"
                      />
                    </div>
                  </div>

                  {/* Fixed vs Custom Radio Pill + Save/Delete */}
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="inline-flex rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 p-0.5">
                      {(["fixed", "custom"] as const).map((mode) => (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => updateLocal(gt.id, { pricing_mode: mode })}
                          className={`px-2.5 py-1 rounded-md text-[12px] font-medium capitalize ${
                            gt.pricing_mode === mode
                              ? "bg-blue-600 text-white"
                              : "text-gray-600 dark:text-gray-300"
                          }`}
                        >
                          {mode} Pricing
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => saveGameType(gt)}
                      className="inline-flex items-center gap-1 h-8 px-3 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[12.5px] font-medium"
                    >
                      <Save className="w-3.5 h-3.5" /> Save
                    </button>
                    <button
                      type="button"
                      onClick={() => removeGameType(gt)}
                      className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                      title="Remove Game Type"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Collapsible Accordion */}
                <button
                  type="button"
                  onClick={() =>
                    setExpanded((prev) => ({ ...prev, [gt.id]: !isOpen }))
                  }
                  className="w-full flex items-center justify-between px-3 py-2 rounded-lg bg-gray-50 dark:bg-gray-900/70 border border-gray-200 dark:border-gray-700 text-[12.5px] font-medium"
                >
                  <span>
                    {gt.pricing_mode === "fixed" ? "Fixed Pricing" : "Custom Pricing"} · prices &
                    settings ({dp.players} {dp.players === 1 ? "Player" : "Players"})
                  </span>
                  {isOpen ? (
                    <ChevronDown className="w-4 h-4 text-gray-400" />
                  ) : (
                    <ChevronRight className="w-4 h-4 text-gray-400" />
                  )}
                </button>

                {isOpen && (
                  <div className="pt-2 space-y-4">
                    {/* 5 Tabs */}
                    <div className="flex flex-wrap gap-1.5 border-b border-gray-200 dark:border-gray-700 pb-2">
                      {[
                        { id: "day", label: "Day Pricing", icon: <Clock className="w-3.5 h-3.5" /> },
                        { id: "acc", label: "Accessories", icon: <Tag className="w-3.5 h-3.5" /> },
                        { id: "grace", label: "Grace Period", icon: <Hourglass className="w-3.5 h-3.5" /> },
                        { id: "happy", label: "Happy Hours", icon: <Sparkles className="w-3.5 h-3.5" /> },
                        { id: "bonus", label: "Bonus Time", icon: <Gift className="w-3.5 h-3.5" /> },
                      ].map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setActiveTab((prev) => ({ ...prev, [gt.id]: t.id }))}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-medium ${
                            tab === t.id
                              ? "bg-blue-600 text-white"
                              : "bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300"
                          }`}
                        >
                          {t.icon} {t.label}
                        </button>
                      ))}
                    </div>

                    {/* TAB 1: DAY PRICING */}
                    {tab === "day" && (
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => changePlayerCount(1)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 text-[12px] font-medium border border-indigo-200 dark:border-indigo-800"
                            >
                              <UserPlus className="w-3.5 h-3.5" /> Add Player
                            </button>
                            {dp.players > 1 && (
                              <button
                                type="button"
                                onClick={() => changePlayerCount(-1)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-gray-200 dark:border-gray-700 text-[12px] font-medium"
                              >
                                <UserMinus className="w-3.5 h-3.5" /> Remove
                              </button>
                            )}
                            {gt.pricing_mode === "custom" && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => changeLevelCount(1)}
                                  className="px-2.5 py-1 rounded-md bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-[12px] font-medium border border-emerald-200 dark:border-emerald-800"
                                >
                                  + Add Level
                                </button>
                                <button
                                  type="button"
                                  disabled={dp.levels.length <= 2}
                                  onClick={() => changeLevelCount(-1)}
                                  className="px-2.5 py-1 rounded-md border border-gray-200 dark:border-gray-700 text-[12px] disabled:opacity-40"
                                >
                                  - Remove Level
                                </button>
                              </>
                            )}
                          </div>
                          {gt.pricing_mode === "fixed" && (
                            <div className="flex items-center gap-3">
                              <button
                                type="button"
                                onClick={() => {
                                  const monRow = [...(dp.fixed.Mon || [80])];
                                  const nextFixed: Record<string, number[]> = {};
                                  DAYS.forEach((d) => (nextFixed[d] = [...monRow]));
                                  setDp({ ...dp, fixed: nextFixed });
                                }}
                                className="inline-flex items-center gap-1 text-[12px] text-blue-600 dark:text-blue-400 hover:underline"
                              >
                                <Copy className="w-3 h-3" /> Copy Mon → All
                              </button>
                              {dp.players > 1 && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    const nextFixed: Record<string, number[]> = {};
                                    DAYS.forEach((d) => {
                                      const p1 = dp.fixed[d]?.[0] ?? 80;
                                      nextFixed[d] = Array.from({ length: dp.players }, () => p1);
                                    });
                                    setDp({ ...dp, fixed: nextFixed });
                                  }}
                                  className="text-[12px] text-blue-600 dark:text-blue-400 hover:underline"
                                >
                                  Copy 1P → All
                                </button>
                              )}
                            </div>
                          )}
                        </div>

                        {gt.pricing_mode === "fixed" ? (
                          <div className="overflow-x-auto">
                            <table className="w-full text-[12.5px]">
                              <thead>
                                <tr className="text-left text-gray-500 border-b border-gray-200 dark:border-gray-700">
                                  <th className="py-2 pr-3">Day</th>
                                  {Array.from({ length: dp.players }, (_, p) => (
                                    <th key={p} className="py-2 px-2">
                                      {p + 1} {p === 0 ? "Player" : "Players"} (₹)
                                    </th>
                                  ))}
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-gray-100 dark:divide-gray-700/60">
                                {DAYS.map((d) => (
                                  <tr key={d}>
                                    <td className="py-2 pr-3 font-medium">{d}</td>
                                    {Array.from({ length: dp.players }, (_, p) => (
                                      <td key={p} className="py-1.5 px-2">
                                        <input
                                          type="number"
                                          value={dp.fixed[d]?.[p] ?? 80}
                                          onChange={(e) => {
                                            const nextFixed = { ...dp.fixed };
                                            const row = [...(nextFixed[d] || [])];
                                            row[p] = Number(e.target.value);
                                            nextFixed[d] = row;
                                            setDp({ ...dp, fixed: nextFixed });
                                          }}
                                          className="w-24 px-2.5 py-1 rounded-md border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900"
                                        />
                                      </td>
                                    ))}
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        ) : (
                          <div className="space-y-4">
                            {Array.from({ length: dp.players }, (_, p) => (
                              <div
                                key={p}
                                className="rounded-lg border border-gray-200 dark:border-gray-700 p-3 space-y-2"
                              >
                                <div className="flex items-center justify-between">
                                  <span className="text-[12.5px] font-semibold">
                                    {p + 1} {p === 0 ? "Player" : "Players"} Pricing
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const nextCustom = { ...dp.custom };
                                      const mon = [...(nextCustom[p]?.Mon || [])];
                                      const pMap: Record<string, number[]> = {};
                                      DAYS.forEach((d) => (pMap[d] = [...mon]));
                                      nextCustom[p] = pMap;
                                      setDp({ ...dp, custom: nextCustom });
                                    }}
                                    className="text-[11.5px] text-blue-600 dark:text-blue-400 hover:underline"
                                  >
                                    Copy first row to all days
                                  </button>
                                </div>
                                <div className="overflow-x-auto">
                                  <table className="w-full text-[12px]">
                                    <thead>
                                      <tr className="text-left text-gray-500 border-b border-gray-200 dark:border-gray-700">
                                        <th className="py-1.5 pr-3">Day</th>
                                        {dp.levels.map((lvl, li) => (
                                          <th key={li} className="py-1.5 px-2">
                                            {lvl} Min Price (₹)
                                          </th>
                                        ))}
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-100 dark:divide-gray-700/60">
                                      {DAYS.map((d) => (
                                        <tr key={d}>
                                          <td className="py-1.5 pr-3 font-medium">{d}</td>
                                          {dp.levels.map((_, li) => (
                                            <td key={li} className="py-1 px-2">
                                              <input
                                                type="number"
                                                value={dp.custom[p]?.[d]?.[li] ?? 80}
                                                onChange={(e) => {
                                                  const nextCustom = { ...dp.custom };
                                                  const pMap = { ...(nextCustom[p] || {}) };
                                                  const row = [...(pMap[d] || [])];
                                                  row[li] = Number(e.target.value);
                                                  pMap[d] = row;
                                                  nextCustom[p] = pMap;
                                                  setDp({ ...dp, custom: nextCustom });
                                                }}
                                                className="w-24 px-2 py-1 rounded border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900"
                                              />
                                            </td>
                                          ))}
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {/* TAB 2: ACCESSORIES */}
                    {tab === "acc" && (
                      <div className="space-y-2.5">
                        {accs.map((acc, idx) => (
                          <div key={idx} className="flex flex-wrap items-center gap-2">
                            <input
                              type="text"
                              value={acc.name}
                              placeholder="Accessory Name (e.g., Extra Controller)"
                              onChange={(e) => {
                                const next = [...accs];
                                next[idx] = { ...next[idx], name: e.target.value };
                                updateLocal(gt.id, { accessories_json: next });
                              }}
                              className="flex-1 min-w-[180px] px-3 py-1.5 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-[12.5px]"
                            />
                            <select
                              value={acc.billing}
                              onChange={(e) => {
                                const next = [...accs];
                                next[idx] = {
                                  ...next[idx],
                                  billing: e.target.value as "fixed" | "time_based",
                                };
                                updateLocal(gt.id, { accessories_json: next });
                              }}
                              className="px-3 py-1.5 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-[12.5px]"
                            >
                              <option value="fixed">Fixed Price</option>
                              <option value="time_based">Time Based</option>
                            </select>
                            <input
                              type="number"
                              value={acc.price}
                              onChange={(e) => {
                                const next = [...accs];
                                next[idx] = { ...next[idx], price: Number(e.target.value) };
                                updateLocal(gt.id, { accessories_json: next });
                              }}
                              className="w-24 px-3 py-1.5 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-[12.5px]"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                updateLocal(gt.id, {
                                  accessories_json: accs.filter((_, i) => i !== idx),
                                })
                              }
                              className="p-1.5 text-rose-500 rounded-lg"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        ))}
                        <button
                          type="button"
                          onClick={() =>
                            updateLocal(gt.id, {
                              accessories_json: [
                                ...accs,
                                { name: "", billing: "fixed", price: 30 },
                              ],
                            })
                          }
                          className="inline-flex items-center gap-1 text-[12px] font-medium text-blue-600 dark:text-blue-400 hover:underline"
                        >
                          <Plus className="w-3.5 h-3.5" /> Add Accessory
                        </button>
                      </div>
                    )}

                    {/* TAB 3: GRACE PERIOD */}
                    {tab === "grace" && (
                      <div className="space-y-3">
                        <label className="inline-flex items-center gap-2 text-[13px] font-medium cursor-pointer">
                          <input
                            type="checkbox"
                            checked={gt.grace_period_min > 0}
                            onChange={(e) =>
                              updateLocal(gt.id, {
                                grace_period_min: e.target.checked ? 5 : 0,
                              })
                            }
                          />
                          Billing grace period
                        </label>
                        {gt.grace_period_min > 0 && (
                          <div className="flex items-center gap-2">
                            <input
                              type="number"
                              min="1"
                              value={gt.grace_period_min}
                              onChange={(e) =>
                                updateLocal(gt.id, {
                                  grace_period_min: Number(e.target.value),
                                })
                              }
                              className="w-24 px-3 py-1.5 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-[13px]"
                            />
                            <span className="text-[12.5px] text-gray-500">
                              minutes (free extra time before charging the next interval)
                            </span>
                          </div>
                        )}
                      </div>
                    )}

                    {/* TAB 4: HAPPY HOURS */}
                    {tab === "happy" && (
                      <div className="space-y-3">
                        <label className="inline-flex items-center gap-2 text-[13px] font-medium cursor-pointer">
                          <input
                            type="checkbox"
                            checked={hh.enabled}
                            onChange={(e) =>
                              updateLocal(gt.id, {
                                happy_hours_json: { ...hh, enabled: e.target.checked },
                              })
                            }
                          />
                          Enable Happy Hours
                        </label>
                        {hh.enabled && (
                          <div className="space-y-3 pt-1">
                            <div className="flex flex-wrap items-center gap-3">
                              <div className="flex items-center gap-2 text-[12px]">
                                <span className="text-gray-500">From</span>
                                <input
                                  type="time"
                                  value={hh.from}
                                  onChange={(e) =>
                                    updateLocal(gt.id, {
                                      happy_hours_json: { ...hh, from: e.target.value },
                                    })
                                  }
                                  className="px-2.5 py-1 rounded border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900"
                                />
                                <span className="text-gray-500">To</span>
                                <input
                                  type="time"
                                  value={hh.to}
                                  onChange={(e) =>
                                    updateLocal(gt.id, {
                                      happy_hours_json: { ...hh, to: e.target.value },
                                    })
                                  }
                                  className="px-2.5 py-1 rounded border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900"
                                />
                              </div>
                              <div className="flex flex-wrap gap-1">
                                {DAYS.map((d) => {
                                  const active = hh.days.includes(d);
                                  return (
                                    <button
                                      key={d}
                                      type="button"
                                      onClick={() =>
                                        updateLocal(gt.id, {
                                          happy_hours_json: {
                                            ...hh,
                                            days: active
                                              ? hh.days.filter((x) => x !== d)
                                              : [...hh.days, d],
                                          },
                                        })
                                      }
                                      className={`px-2.5 py-1 rounded text-[11.5px] font-medium ${
                                        active
                                          ? "bg-blue-600 text-white"
                                          : "bg-gray-100 dark:bg-gray-700 text-gray-500"
                                      }`}
                                    >
                                      {d}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                            <div className="overflow-x-auto">
                              <table className="w-full text-[12px]">
                                <thead>
                                  <tr className="text-left text-gray-500 border-b border-gray-200 dark:border-gray-700">
                                    <th className="py-1.5 pr-3">Day</th>
                                    {Array.from({ length: dp.players }, (_, p) => (
                                      <th key={p} className="py-1.5 px-2">
                                        {p + 1}P Happy Hour (₹)
                                      </th>
                                    ))}
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100 dark:divide-gray-700/60">
                                  {hh.days.map((d) => (
                                    <tr key={d}>
                                      <td className="py-1.5 pr-3 font-medium">{d}</td>
                                      {Array.from({ length: dp.players }, (_, p) => (
                                        <td key={p} className="py-1 px-2">
                                          <input
                                            type="number"
                                            value={hh.fixed[d]?.[p] ?? 60}
                                            onChange={(e) => {
                                              const nextFixed = { ...hh.fixed };
                                              const row = [...(nextFixed[d] || [])];
                                              row[p] = Number(e.target.value);
                                              nextFixed[d] = row;
                                              updateLocal(gt.id, {
                                                happy_hours_json: { ...hh, fixed: nextFixed },
                                              });
                                            }}
                                            className="w-24 px-2 py-1 rounded border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900"
                                          />
                                        </td>
                                      ))}
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {/* TAB 5: BONUS TIME */}
                    {tab === "bonus" && (
                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <label className="inline-flex items-center gap-2 text-[13px] font-medium cursor-pointer">
                            <input
                              type="checkbox"
                              checked={bt.enabled}
                              onChange={(e) =>
                                updateLocal(gt.id, {
                                  bonus_time_json: { ...bt, enabled: e.target.checked },
                                })
                              }
                            />
                            Day-wise bonus time
                          </label>
                          {bt.enabled && (
                            <button
                              type="button"
                              onClick={() => {
                                const monTiers = bt.tiers.Mon || [];
                                const nextTiers: Record<string, BonusTier[]> = {};
                                DAYS.forEach((d) => (nextTiers[d] = structuredClone(monTiers)));
                                updateLocal(gt.id, {
                                  bonus_time_json: { ...bt, tiers: nextTiers },
                                });
                              }}
                              className="text-[12px] text-blue-600 dark:text-blue-400 hover:underline"
                            >
                              Copy Mon → All Days
                            </button>
                          )}
                        </div>
                        {bt.enabled && (
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            {DAYS.map((d) => (
                              <div
                                key={d}
                                className="rounded-lg border border-gray-200 dark:border-gray-700 p-3 space-y-2"
                              >
                                <div className="flex items-center justify-between">
                                  <span className="text-[12.5px] font-semibold">{d}</span>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const curr = bt.tiers[d] || [];
                                      const nextMin = (curr.length + 1) * 60;
                                      const nextBonus = (curr.length + 1) * 15;
                                      updateLocal(gt.id, {
                                        bonus_time_json: {
                                          ...bt,
                                          tiers: {
                                            ...bt.tiers,
                                            [d]: [
                                              ...curr,
                                              { played_min: nextMin, bonus_min: nextBonus },
                                            ],
                                          },
                                        },
                                      });
                                    }}
                                    className="text-[11.5px] text-blue-600 dark:text-blue-400 hover:underline"
                                  >
                                    + Add Tier
                                  </button>
                                </div>
                                {(bt.tiers[d] || []).map((tier, ti) => (
                                  <div key={ti} className="flex items-center gap-2 text-[12px]">
                                    <span className="text-gray-500">Played</span>
                                    <input
                                      type="number"
                                      value={tier.played_min}
                                      onChange={(e) => {
                                        const curr = [...(bt.tiers[d] || [])];
                                        curr[ti] = {
                                          ...curr[ti],
                                          played_min: Number(e.target.value),
                                        };
                                        updateLocal(gt.id, {
                                          bonus_time_json: {
                                            ...bt,
                                            tiers: { ...bt.tiers, [d]: curr },
                                          },
                                        });
                                      }}
                                      className="w-16 px-2 py-1 rounded border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900"
                                    />
                                    <span className="text-gray-500">m → Bonus</span>
                                    <input
                                      type="number"
                                      value={tier.bonus_min}
                                      onChange={(e) => {
                                        const curr = [...(bt.tiers[d] || [])];
                                        curr[ti] = {
                                          ...curr[ti],
                                          bonus_min: Number(e.target.value),
                                        };
                                        updateLocal(gt.id, {
                                          bonus_time_json: {
                                            ...bt,
                                            tiers: { ...bt.tiers, [d]: curr },
                                          },
                                        });
                                      }}
                                      className="w-16 px-2 py-1 rounded border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900"
                                    />
                                    <span className="text-gray-500">m</span>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const curr = (bt.tiers[d] || []).filter(
                                          (_, i) => i !== ti
                                        );
                                        updateLocal(gt.id, {
                                          bonus_time_json: {
                                            ...bt,
                                            tiers: { ...bt.tiers, [d]: curr },
                                          },
                                        });
                                      }}
                                      className="p-1 text-rose-500"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                ))}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
