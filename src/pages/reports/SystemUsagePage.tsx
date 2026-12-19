import { useEffect, useState } from "react";
import { Download, RefreshCw, Activity, BarChart2, Clock, TrendingUp } from "lucide-react";
import { apiFetch, downloadCsv, formatCurrency, formatDuration, getCached } from "../../lib/api";
import { useToast } from "../../components/Toast";
import { Card, KpiStrip, PageHeader } from "../../components/UiPrimitives";
import {
  CollapsibleAnalyticsCard,
  HourlyAreaChart,
  PlatformBarChart,
  ShareDistributionList,
} from "../../components/Charts";
import DateFilterBar, {
  getInitialDateFilter,
  resolveDateRange,
} from "../../components/DateFilterBar";

interface UsageResponse {
  kpis: {
    total_seconds: number;
    total_sessions: number;
    avg_seconds: number;
    peak_hour: string;
  };
  hourly: { hour: number; sessions: number; revenue: number }[];
  byGameType: { game_type: string; sessions: number; total_seconds: number; revenue: number }[];
  sessions: {
    id: number;
    resource_name: string;
    game_type_name: string;
    customer_name: string;
    players: number;
    duration_sec: number;
    gaming_cost: number;
    status: string;
    started_at: string;
  }[];
}

export default function SystemUsagePage() {
  const { notify } = useToast();
  const [filter, setFilter] = useState(() => getInitialDateFilter("date"));
  const [data, setData] = useState<UsageResponse | null>(() => {
    const { from, to } = resolveDateRange(getInitialDateFilter("date"));
    return getCached<UsageResponse>(`/api/reports/usage?${new URLSearchParams({ from, to })}`);
  });

  const load = async () => {
    const { from, to } = resolveDateRange(filter);
    const qs = new URLSearchParams({ from, to });
    const res = await apiFetch<UsageResponse>(`/api/reports/usage?${qs}`);
    setData(res);
  };

  useEffect(() => {
    load().catch((e) => notify(e.message, "error"));
  }, [filter]);

  return (
    <div className="space-y-4 max-w-7xl">
      <PageHeader
        title="System Usage Analytics"
        subtitle="Track playtime, peak hours, platform distribution, and session logs"
        icon={<Activity className="w-4 h-4" />}
      />

      <DateFilterBar
        value={filter}
        onChange={setFilter}
        showMonth={true}
        rightActions={
          <>
            <button
              type="button"
              onClick={() => load()}
              className="h-8 px-3 rounded-lg border border-gray-200 dark:border-gray-700 text-[12px] font-medium inline-flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Refresh
            </button>
            <button
              type="button"
              onClick={() => data && downloadCsv("system-usage.csv", data.sessions)}
              className="h-8 px-3 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[12px] font-medium inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" /> Export CSV
            </button>
          </>
        }
      />

      {data && (
        <>
          <KpiStrip
            items={[
              { label: "Total Playtime", value: formatDuration(data.kpis.total_seconds) },
              { label: "Total Sessions", value: data.kpis.total_sessions },
              { label: "Avg Duration", value: formatDuration(data.kpis.avg_seconds) },
              {
                label: "Peak Hour",
                value: data.kpis.peak_hour,
                valueClass: "text-rose-600 dark:text-rose-400",
              },
            ]}
          />

          {(() => {
            const totalHrs = Math.max(
              0.01,
              (data.byGameType || []).reduce((s, g) => s + g.total_seconds / 3600, 0)
            );
            return (
              <CollapsibleAnalyticsCard
                title="Usage charts"
                icon={<Activity className="w-4 h-4" />}
              >
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <PlatformBarChart
                    title="Usage By Platform"
                    icon={<BarChart2 className="w-3.5 h-3.5" />}
                    data={(data.byGameType || []).map((g) => ({
                      label: g.game_type,
                      value: Number((g.total_seconds / 3600).toFixed(2)),
                    }))}
                    formatVal={(v) => `${v}h`}
                  />
                  <ShareDistributionList
                    title="Usage Distribution"
                    icon={<Clock className="w-3.5 h-3.5" />}
                    items={(data.byGameType || []).map((g) => {
                      const hrs = g.total_seconds / 3600;
                      return {
                        label: g.game_type,
                        sub: `${g.sessions} sessions`,
                        valueText: `${hrs.toFixed(2)} hrs`,
                        pct: (hrs / totalHrs) * 100,
                      };
                    })}
                  />
                </div>
                <HourlyAreaChart
                  title="Hourly Usage Trend"
                  icon={<TrendingUp className="w-3.5 h-3.5" />}
                  peakBadge={
                    data.kpis.peak_hour !== "—" ? `PEAK: ${data.kpis.peak_hour}` : undefined
                  }
                  data={data.hourly.map((h) => ({ hour: h.hour, value: h.sessions }))}
                  formatVal={(v) => `${v} sessions`}
                />
              </CollapsibleAnalyticsCard>
            );
          })()}

          <Card title="Session Log">
            <div className="overflow-x-auto">
              <table className="w-full text-[13px]">
                <thead className="bg-gray-50/80 dark:bg-gray-900/50">
                  <tr className="text-left text-[11.5px] font-medium text-gray-500 border-b border-gray-200 dark:border-gray-700">
                    <th className="py-2.5 px-3">Station</th>
                    <th className="py-2.5 px-3">Customer</th>
                    <th className="py-2.5 px-3">Duration</th>
                    <th className="py-2.5 px-3">Gaming Cost</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3">Started</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-700/60">
                  {data.sessions.map((s) => (
                    <tr key={s.id} className="hover:bg-gray-50/60 dark:hover:bg-gray-700/30">
                      <td className="py-2.5 px-3 font-medium">
                        {s.resource_name}{" "}
                        <span className="text-xs text-gray-400">({s.game_type_name})</span>
                      </td>
                      <td className="py-2.5 px-3">{s.customer_name || "Walk-in"}</td>
                      <td className="py-2.5 px-3">{formatDuration(s.duration_sec)}</td>
                      <td className="py-2.5 px-3 tabular-nums">{formatCurrency(s.gaming_cost)}</td>
                      <td className="py-2.5 px-3">
                        <span className="px-2 py-0.5 rounded-full text-[11px] bg-gray-100 dark:bg-gray-700 font-medium">
                          {s.status}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-[12px] text-gray-500">
                        {new Date(s.started_at).toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
