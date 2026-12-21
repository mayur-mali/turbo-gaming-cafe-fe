import { useEffect, useMemo, useState } from "react";
import {
  Database,
  Activity,
  HardDrive,
  RefreshCw,
  ShieldAlert,
  Cpu,
  Wifi,
  Clock,
} from "lucide-react";
import { apiFetch } from "../../lib/api";
import { Card, PageHeader } from "../../components/UiPrimitives";
import { useAuth } from "../../context/AuthContext";

interface NeonUsageResponse {
  generatedAt: string;
  limits: {
    storageBytes: number;
    computeCuHours: number;
    dataTransferBytes: number;
  };
  database: {
    sizeBytes: number;
    remainingStorageBytes: number;
    storageUsedPct: number;
    activeConnections: number;
    cacheHitPct: number;
    pgVersion: string;
  };
  tables: { tableName: string; rowCount: number; totalBytes: number }[];
  serviceTotals: {
    service: string;
    requests: number;
    errors: number;
    bytesOut: number;
    avgMs: number;
  }[];
  dailyUsage: {
    date: string;
    service: string;
    requests: number;
    errors: number;
    bytesOut: number;
    avgMs: number;
  }[];
  neonApi: {
    configured: boolean;
    hint?: string;
    error?: string;
    projectName?: string;
    regionId?: string;
    computeSecondsUsed?: number | null;
    activeTimeSeconds?: number | null;
    dataTransferBytes?: number | null;
    writtenDataBytes?: number | null;
    syntheticStorageBytes?: number | null;
    dailyHistory?: {
      date: string;
      computeSeconds: number;
      activeSeconds: number;
      dataTransferBytes: number;
      writtenDataBytes: number;
    }[];
  };
}

function fmtBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.min(
    units.length - 1,
    Math.floor(Math.log(bytes) / Math.log(1024)),
  );
  return `${(bytes / Math.pow(1024, i)).toFixed(i === 0 ? 0 : 2)} ${units[i]}`;
}

const SERVICE_COLORS: Record<string, string> = {
  Dashboard: "bg-indigo-500",
  "Shop Setup": "bg-emerald-500",
  Reports: "bg-amber-500",
  Auth: "bg-sky-500",
  "Public Live": "bg-purple-500",
  Admin: "bg-rose-500",
  Health: "bg-slate-400",
  Other: "bg-gray-400",
};

export default function NeonUsagePage() {
  const { user } = useAuth();
  const [days, setDays] = useState(14);
  const [data, setData] = useState<NeonUsageResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async (windowDays = days) => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<NeonUsageResponse>(
        `/api/admin/neon-usage?days=${windowDays}`,
      );
      setData(res);
    } catch (e: unknown) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user?.isOwner) load(days);
    else setLoading(false);
  }, [days, user?.isOwner]);

  const dailyTotals = useMemo(() => {
    if (!data) return [];
    const byDate = new Map<string, number>();
    for (const row of data.dailyUsage) {
      byDate.set(row.date, (byDate.get(row.date) || 0) + row.requests);
    }
    return Array.from(byDate.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, requests]) => ({ date, requests }));
  }, [data]);

  const maxDailyReqs = Math.max(1, ...dailyTotals.map((d) => d.requests));
  const totalServiceReqs =
    data?.serviceTotals.reduce((acc, s) => acc + s.requests, 0) || 1;

  if (!user?.isOwner) {
    return (
      <div className="max-w-lg mx-auto mt-12 p-6 rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30 text-center space-y-2">
        <ShieldAlert className="w-8 h-8 text-rose-500 mx-auto" />
        <h2 className="text-base font-semibold text-rose-700 dark:text-rose-300">
          Admin Access Required
        </h2>
        <p className="text-xs text-rose-600 dark:text-rose-400">
          Only the Shop Owner (Admin) can view Neon Database usage and system
          quotas.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5 max-w-6xl">
      <PageHeader
        title="Neon DB Usage & Monitoring"
        subtitle="Admin-only live view of database storage, remaining free-tier quota, and daily usage by service."
        actions={
          <div className="flex items-center gap-2">
            <select
              value={days}
              onChange={(e) => setDays(Number(e.target.value))}
              className="h-8 px-2.5 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-[12px]"
            >
              <option value={7}>Last 7 days</option>
              <option value={14}>Last 14 days</option>
              <option value={30}>Last 30 days</option>
            </select>
            <button
              type="button"
              onClick={() => load(days)}
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[12px] font-medium"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`}
              />
              Refresh
            </button>
          </div>
        }
      />

      {error && (
        <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs">
          {error}
        </div>
      )}

      {loading && !data ? (
        <div className="text-sm text-gray-500">
          Loading live database metrics...
        </div>
      ) : data ? (
        <>
          {/* KPI Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="p-4 rounded-xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 space-y-2">
              <div className="flex items-center justify-between text-xs text-gray-500">
                <span>DB Storage Used</span>
                <HardDrive className="w-4 h-4 text-indigo-500" />
              </div>
              <div className="text-xl font-bold tabular-nums">
                {fmtBytes(data.database.sizeBytes)}
              </div>
              <div className="w-full h-1.5 rounded-full bg-gray-100 dark:bg-gray-700 overflow-hidden">
                <div
                  className="h-full bg-indigo-500 rounded-full"
                  style={{
                    width: `${Math.min(100, Math.max(2, data.database.storageUsedPct))}%`,
                  }}
                />
              </div>
              <div className="text-[11px] text-gray-500">
                Remaining:{" "}
                <strong className="text-emerald-600 dark:text-emerald-400">
                  {fmtBytes(data.database.remainingStorageBytes)}
                </strong>{" "}
                of {fmtBytes(data.limits.storageBytes)}
              </div>
            </div>

            <div className="p-4 rounded-xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 space-y-2">
              <div className="flex items-center justify-between text-xs text-gray-500">
                <span>Active Connections</span>
                <Activity className="w-4 h-4 text-emerald-500" />
              </div>
              <div className="text-xl font-bold tabular-nums">
                {data.database.activeConnections}
              </div>
              <div className="text-[11px] text-gray-500">
                Cache Hit Ratio:{" "}
                <strong className="text-emerald-600 dark:text-emerald-400">
                  {data.database.cacheHitPct}%
                </strong>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 space-y-2">
              <div className="flex items-center justify-between text-xs text-gray-500">
                <span>Compute (Neon API)</span>
                <Cpu className="w-4 h-4 text-amber-500" />
              </div>
              <div className="text-xl font-bold tabular-nums">
                {data.neonApi.configured &&
                data.neonApi.computeSecondsUsed !== null &&
                data.neonApi.computeSecondsUsed !== undefined
                  ? `${(data.neonApi.computeSecondsUsed / 3600).toFixed(2)} CU-hrs`
                  : "Not linked"}
              </div>
              <div className="text-[11px] text-gray-500">
                {data.neonApi.configured
                  ? `Quota: ${data.limits.computeCuHours} CU-hrs/mo`
                  : "Set NEON_API_KEY + NEON_PROJECT_ID"}
              </div>
            </div>

            <div className="p-4 rounded-xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 space-y-2">
              <div className="flex items-center justify-between text-xs text-gray-500">
                <span>Network Egress (Neon API)</span>
                <Wifi className="w-4 h-4 text-sky-500" />
              </div>
              <div className="text-xl font-bold tabular-nums">
                {data.neonApi.configured &&
                data.neonApi.dataTransferBytes !== null &&
                data.neonApi.dataTransferBytes !== undefined
                  ? fmtBytes(data.neonApi.dataTransferBytes)
                  : "Not linked"}
              </div>
              <div className="text-[11px] text-gray-500">
                {data.neonApi.configured
                  ? `Quota: ${fmtBytes(data.limits.dataTransferBytes)}/mo`
                  : "Postgres v" + data.database.pgVersion.split(" ")[0]}
              </div>
            </div>
          </div>

          {!data.neonApi.configured && data.neonApi.hint && (
            <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-[12px] text-amber-800 dark:text-amber-200 flex items-center gap-2">
              <Database className="w-4 h-4 shrink-0" />
              <span>{data.neonApi.hint}</span>
            </div>
          )}

          {/* Graphs Row */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2">
              <Card title={`Daily API Requests (Last ${days} Days)`}>
                {dailyTotals.length === 0 ? (
                  <div className="py-10 text-center text-xs text-gray-500">
                    No usage recorded yet. Make a few requests and click
                    Refresh.
                  </div>
                ) : (
                  <div className="h-44 flex items-end gap-2 pt-4 px-1">
                    {dailyTotals.map((d) => {
                      const pct = Math.max(
                        6,
                        Math.round((d.requests / maxDailyReqs) * 100),
                      );
                      return (
                        <div
                          key={d.date}
                          className="flex-1 flex flex-col items-center gap-1 min-w-[20px]"
                          title={`${d.date}: ${d.requests} requests`}
                        >
                          <span className="text-[10px] text-gray-500 tabular-nums">
                            {d.requests}
                          </span>
                          <div
                            className="w-full max-w-[36px] rounded-t-md bg-indigo-500 hover:bg-indigo-400 transition-colors"
                            style={{ height: `${pct}%` }}
                          />
                          <span className="text-[10px] text-gray-400 tabular-nums">
                            {d.date.slice(5)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </Card>
            </div>

            <Card title="Usage by Service">
              <div className="space-y-3">
                {data.serviceTotals.length === 0 ? (
                  <div className="py-6 text-center text-xs text-gray-500">
                    No service data yet.
                  </div>
                ) : (
                  data.serviceTotals.map((s) => {
                    const pct = Math.round(
                      (s.requests / totalServiceReqs) * 100,
                    );
                    const color = SERVICE_COLORS[s.service] || "bg-gray-400";
                    return (
                      <div key={s.service} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium">{s.service}</span>
                          <span className="text-gray-500 tabular-nums">
                            {s.requests} req ({pct}%)
                          </span>
                        </div>
                        <div className="w-full h-2 rounded-full bg-gray-100 dark:bg-gray-700 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${color}`}
                            style={{ width: `${Math.max(3, pct)}%` }}
                          />
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </Card>
          </div>

          {/* Tables Row */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card title="Daily Usage Breakdown by Service">
              <div className="overflow-x-auto max-h-80">
                <table className="w-full text-[12.5px]">
                  <thead>
                    <tr className="text-left text-[11px] text-gray-500 border-b border-gray-200 dark:border-gray-700">
                      <th className="py-2">Date</th>
                      <th className="py-2">Service</th>
                      <th className="py-2 text-right">Requests</th>
                      <th className="py-2 text-right">Avg Latency</th>
                      <th className="py-2 text-right">Data Out</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-gray-700/60">
                    {data.dailyUsage.map((row, idx) => (
                      <tr key={`${row.date}-${row.service}-${idx}`}>
                        <td className="py-2 tabular-nums">{row.date}</td>
                        <td className="py-2 font-medium">{row.service}</td>
                        <td className="py-2 text-right tabular-nums">
                          {row.requests}
                          {row.errors > 0 && (
                            <span className="ml-1 text-[10px] text-rose-500">
                              ({row.errors} err)
                            </span>
                          )}
                        </td>
                        <td className="py-2 text-right tabular-nums text-gray-500">
                          {row.avgMs} ms
                        </td>
                        <td className="py-2 text-right tabular-nums text-gray-500">
                          {fmtBytes(row.bytesOut)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>

            <Card title={`Postgres Tables (${data.tables.length})`}>
              <div className="overflow-x-auto max-h-80">
                <table className="w-full text-[12.5px]">
                  <thead>
                    <tr className="text-left text-[11px] text-gray-500 border-b border-gray-200 dark:border-gray-700">
                      <th className="py-2">Table</th>
                      <th className="py-2 text-right">Rows (est.)</th>
                      <th className="py-2 text-right">Size</th>
                      <th className="py-2 text-right">Share</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-gray-700/60">
                    {data.tables.map((t) => {
                      const share =
                        data.database.sizeBytes > 0
                          ? (
                              (t.totalBytes / data.database.sizeBytes) *
                              100
                            ).toFixed(1)
                          : "0.0";
                      return (
                        <tr key={t.tableName}>
                          <td className="py-2 font-mono text-[12px]">
                            {t.tableName}
                          </td>
                          <td className="py-2 text-right tabular-nums">
                            {t.rowCount.toLocaleString()}
                          </td>
                          <td className="py-2 text-right tabular-nums">
                            {fmtBytes(t.totalBytes)}
                          </td>
                          <td className="py-2 text-right tabular-nums text-gray-500">
                            {share}%
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Card>
          </div>

          <div className="flex items-center justify-end gap-1.5 text-[11px] text-gray-400">
            <Clock className="w-3 h-3" />
            Last updated: {new Date(data.generatedAt).toLocaleString()}
          </div>
        </>
      ) : null}
    </div>
  );
}
