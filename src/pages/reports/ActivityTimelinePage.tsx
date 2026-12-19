import { useEffect, useState } from "react";
import {
  History,
  Play,
  Square,
  RotateCcw,
  Receipt,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
} from "lucide-react";
import { apiFetch, formatCurrency, formatDuration, getCached } from "../../lib/api";
import { useToast } from "../../components/Toast";
import { PageHeader } from "../../components/UiPrimitives";
import DateFilterBar, {
  getInitialDateFilter,
  resolveDateRange,
} from "../../components/DateFilterBar";

interface Resource {
  id: number;
  name: string;
}

interface TimelineEvent {
  id: number;
  resource_name: string;
  game_type_name: string;
  customer_name: string;
  duration_sec: number;
  gaming_cost: number;
  snacks_cost: number;
  status: string;
  started_at: string;
  ended_at: string | null;
  invoice_no: string | null;
  invoice_status: string | null;
}

interface TimelineResponse {
  kpis: {
    total_sessions: number;
    total_revenue: number;
    completed: number;
    incomplete: number;
  };
  events: TimelineEvent[];
}

function fmtHM(iso: string | null) {
  if (!iso) return "—";
  return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

export default function ActivityTimelinePage() {
  const { notify } = useToast();
  const [resources, setResources] = useState<Resource[]>([]);
  const [selected, setSelected] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "completed" | "incomplete">("all");
  const [filter, setFilter] = useState(() => getInitialDateFilter("date"));
  const [data, setData] = useState<TimelineResponse | null>(() => {
    const { from, to } = resolveDateRange(getInitialDateFilter("date"));
    return getCached<TimelineResponse>(
      `/api/reports/timeline?${new URLSearchParams({ resourceId: "all", from, to })}`
    );
  });
  const [openLogs, setOpenLogs] = useState<Record<number, boolean>>({});

  useEffect(() => {
    apiFetch<Resource[]>("/api/shop-setup/resources")
      .then(setResources)
      .catch(() => {});
  }, []);

  useEffect(() => {
    const { from, to } = resolveDateRange(filter);
    const qs = new URLSearchParams({ resourceId: selected, from, to });
    apiFetch<TimelineResponse>(`/api/reports/timeline?${qs}`)
      .then(setData)
      .catch((e) => notify(e.message, "error"));
  }, [selected, filter]);

  const visibleEvents = (data?.events || []).filter((ev) => {
    if (statusFilter === "completed") return ev.status === "Completed";
    if (statusFilter === "incomplete") return ev.status !== "Completed";
    return true;
  });

  return (
    <div className="space-y-4 max-w-5xl">
      <PageHeader
        title="Session Activity Log"
        subtitle="Audit every station cycle including completed sessions, resets, and invoices"
        icon={<History className="w-4 h-4" />}
      />

      <DateFilterBar
        value={filter}
        onChange={setFilter}
        showMonth={false}
        rightActions={
          <select
            value={selected}
            onChange={(e) => setSelected(e.target.value)}
            className="h-8 px-3 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-[12.5px]"
          >
            <option value="all">All Stations</option>
            {resources.map((r) => (
              <option key={r.id} value={String(r.id)}>
                {r.name}
              </option>
            ))}
          </select>
        }
      />

      {data && (
        <>
          {/* Clickable 4-tab KPI Strip */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-px bg-gray-200 dark:bg-gray-700 border border-gray-200 dark:border-gray-700 rounded-xl overflow-hidden">
            {[
              { id: "all", label: "Total Sessions", value: data.kpis.total_sessions, cls: "" },
              {
                id: "all_rev",
                label: "Total Revenue",
                value: formatCurrency(data.kpis.total_revenue),
                cls: "",
                clickable: false,
              },
              {
                id: "completed",
                label: "Completed",
                value: data.kpis.completed,
                cls: "text-emerald-600 dark:text-emerald-400",
              },
              {
                id: "incomplete",
                label: "Incomplete Cycle",
                value: data.kpis.incomplete,
                cls: "text-gray-600 dark:text-gray-300",
              },
            ].map((k) => {
              const isActive = statusFilter === k.id;
              return (
                <button
                  key={k.id}
                  type="button"
                  disabled={k.clickable === false}
                  onClick={() =>
                    k.clickable !== false &&
                    setStatusFilter(k.id as "all" | "completed" | "incomplete")
                  }
                  className={`p-4 text-left flex flex-col gap-1 transition-colors ${
                    isActive
                      ? "bg-blue-50/70 dark:bg-blue-950/30 border-b-2 border-blue-600"
                      : "bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700/40"
                  }`}
                >
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
                    {k.label}
                  </span>
                  <span className={`text-base font-bold tabular-nums ${k.cls}`}>{k.value}</span>
                </button>
              );
            })}
          </div>

          {/* Session Stepper Cards */}
          <div className="space-y-3">
            {visibleEvents.length === 0 ? (
              <div className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-8 text-center text-xs text-gray-400">
                No session activity recorded for this filter.
              </div>
            ) : (
              visibleEvents.map((ev) => {
                const total = Number(ev.gaming_cost) + Number(ev.snacks_cost);
                const isComplete = ev.status === "Completed";
                const isPaid = ev.invoice_status === "Paid";
                const logOpen = Boolean(openLogs[ev.id]);

                const steps = [
                  {
                    label: "Started",
                    time: fmtHM(ev.started_at),
                    bg: "bg-blue-600 text-white",
                    icon: <Play className="w-3 h-3" />,
                  },
                  ev.status === "Reset"
                    ? {
                        label: "Reset",
                        time: fmtHM(ev.ended_at),
                        bg: "bg-gray-500 text-white",
                        icon: <RotateCcw className="w-3 h-3" />,
                      }
                    : {
                        label: ev.status === "Running" ? "Running" : "Completed",
                        time: fmtHM(ev.ended_at),
                        bg: "bg-slate-700 text-white",
                        icon: <Square className="w-3 h-3" />,
                      },
                  ...(ev.invoice_no
                    ? [
                        {
                          label: "Invoiced",
                          time: ev.invoice_no,
                          bg: "bg-indigo-600 text-white",
                          icon: <Receipt className="w-3 h-3" />,
                        },
                        {
                          label: isPaid ? "Paid" : "Pending",
                          time: formatCurrency(total),
                          bg: isPaid ? "bg-emerald-600 text-white" : "bg-amber-500 text-white",
                          icon: <Check className="w-3 h-3" />,
                        },
                      ]
                    : []),
                ];

                return (
                  <div
                    key={ev.id}
                    className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-4 space-y-4"
                  >
                    {/* Header */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-[13px] font-bold">{ev.resource_name}</span>
                        <span className="text-xs font-mono text-gray-400">#{ev.id}</span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10.5px] font-semibold uppercase ${
                            isComplete
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                              : "bg-gray-100 text-gray-600 border border-gray-200"
                          }`}
                        >
                          {isComplete ? "COMPLETED" : "INCOMPLETE CYCLE"}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 text-xs">
                        <span className="inline-flex items-center gap-1 text-gray-500">
                          <Clock className="w-3.5 h-3.5" /> {formatDuration(ev.duration_sec)}
                        </span>
                        <span className="font-bold tabular-nums">{formatCurrency(total)}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setOpenLogs((p) => ({ ...p, [ev.id]: !logOpen }))
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-gray-200 dark:border-gray-700 text-[11.5px] font-medium hover:bg-gray-50 dark:hover:bg-gray-700"
                        >
                          Log {logOpen ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                        </button>
                      </div>
                    </div>

                    {/* Horizontal Step Stepper */}
                    <div className="relative flex items-start justify-between gap-2 pt-1">
                      <div className="absolute left-4 right-4 top-4 h-0.5 bg-blue-600/30" />
                      {steps.map((st, idx) => (
                        <div key={idx} className="relative z-10 flex flex-col items-center text-center min-w-[64px]">
                          <div className={`w-7 h-7 rounded-full flex items-center justify-center shadow-sm ${st.bg}`}>
                            {st.icon}
                          </div>
                          <div className="text-[11px] font-semibold mt-1">{st.label}</div>
                          <div className="text-[10.5px] text-gray-400 tabular-nums">{st.time}</div>
                        </div>
                      ))}
                    </div>

                    {/* Expandable Log Table */}
                    {logOpen && (
                      <div className="rounded-lg border border-gray-200 dark:border-gray-700 overflow-hidden">
                        <table className="w-full text-xs">
                          <thead className="bg-gray-50 dark:bg-gray-900">
                            <tr className="text-left text-[10px] uppercase text-gray-500 border-b border-gray-200 dark:border-gray-700">
                              <th className="py-2 px-3">Action</th>
                              <th className="py-2 px-3">Time</th>
                              <th className="py-2 px-3">Modified By</th>
                              <th className="py-2 px-3">Details</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-gray-100 dark:divide-gray-700/60">
                            <tr>
                              <td className="py-2 px-3 font-medium">Session Started</td>
                              <td className="py-2 px-3 font-mono text-gray-500">
                                {new Date(ev.started_at).toLocaleString()}
                              </td>
                              <td className="py-2 px-3">
                                <span className="px-2 py-0.5 rounded-full bg-blue-50 text-blue-600 text-[11px]">
                                  Shop Owner
                                </span>
                              </td>
                              <td className="py-2 px-3 text-gray-500">
                                {ev.customer_name || "Walk-in"} · {ev.game_type_name}
                              </td>
                            </tr>
                            {ev.ended_at && (
                              <tr>
                                <td className="py-2 px-3 font-medium">{ev.status}</td>
                                <td className="py-2 px-3 font-mono text-gray-500">
                                  {new Date(ev.ended_at).toLocaleString()}
                                </td>
                                <td className="py-2 px-3">
                                  <span className="px-2 py-0.5 rounded-full bg-blue-50 text-blue-600 text-[11px]">
                                    Shop Owner
                                  </span>
                                </td>
                                <td className="py-2 px-3 text-gray-500">
                                  Duration {formatDuration(ev.duration_sec)} · {formatCurrency(total)}
                                </td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </>
      )}
    </div>
  );
}
