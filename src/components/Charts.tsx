import React, { useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";

export function CollapsibleAnalyticsCard({
  title,
  icon,
  defaultOpen = true,
  children,
}: {
  title: string;
  icon?: React.ReactNode;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-gray-50/70 dark:hover:bg-gray-700/40 transition-colors"
      >
        <span className="flex items-center gap-2 text-[13px] font-semibold text-gray-900 dark:text-white">
          {icon && <span className="text-blue-600 dark:text-blue-400">{icon}</span>}
          <span>{title}</span>
        </span>
        {open ? (
          <ChevronUp className="w-4 h-4 text-gray-400" />
        ) : (
          <ChevronDown className="w-4 h-4 text-gray-400" />
        )}
      </button>
      {open && (
        <div className="p-4 pt-2 border-t border-gray-100 dark:border-gray-700/70 space-y-4">
          {children}
        </div>
      )}
    </div>
  );
}

export function PlatformBarChart({
  title,
  icon,
  data,
  formatVal = (v) => String(v),
}: {
  title: string;
  icon?: React.ReactNode;
  data: { label: string; value: number }[];
  formatVal?: (v: number) => string;
}) {
  const max = Math.max(1, ...data.map((d) => d.value));
  const yTicks = [max, max * 0.75, max * 0.5, max * 0.25, 0];

  return (
    <div className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-4 flex flex-col gap-3">
      <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
        {icon}
        <span>{title}</span>
      </div>

      {data.length === 0 ? (
        <div className="h-[190px] flex items-center justify-center text-xs text-gray-400">
          No activity recorded for selected period.
        </div>
      ) : (
        <div className="flex gap-2 h-[190px]">
          <div className="flex flex-col justify-between text-[10px] text-gray-400 tabular-nums py-1 pr-1 text-right min-w-[44px]">
            {yTicks.map((t, i) => (
              <span key={i}>{formatVal(Math.round(t))}</span>
            ))}
          </div>
          <div className="flex-1 flex flex-col">
            <div className="flex-1 relative border-l border-b border-gray-200 dark:border-gray-700 flex items-end gap-3 px-3 pt-2">
              {/* Dashed gridlines */}
              <div className="absolute inset-0 flex flex-col justify-between pointer-events-none">
                {[0, 1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="w-full border-t border-dashed border-gray-100 dark:border-gray-700/60"
                  />
                ))}
                <div />
              </div>
              {data.map((d, i) => {
                const pct = Math.max(3, Math.round((d.value / max) * 100));
                return (
                  <div
                    key={i}
                    className="flex-1 flex flex-col items-center justify-end h-full z-10 group"
                  >
                    <div
                      title={`${d.label}: ${formatVal(d.value)}`}
                      className="w-full max-w-[48px] rounded-t-md bg-blue-600 hover:bg-blue-700 transition-all"
                      style={{ height: `${pct}%` }}
                    />
                  </div>
                );
              })}
            </div>
            <div className="flex gap-3 px-3 pt-1.5">
              {data.map((d, i) => (
                <div
                  key={i}
                  className="flex-1 text-center text-[10.5px] text-gray-500 dark:text-gray-400 truncate"
                >
                  {d.label}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function ShareDistributionList({
  title,
  icon,
  items,
}: {
  title: string;
  icon?: React.ReactNode;
  items: { label: string; sub?: string; valueText: string; pct: number }[];
}) {
  return (
    <div className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-4 flex flex-col gap-3">
      <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
        {icon}
        <span>{title}</span>
      </div>

      {items.length === 0 ? (
        <div className="h-[190px] flex items-center justify-center text-xs text-gray-400">
          No data for selected period.
        </div>
      ) : (
        <div className="space-y-2 max-h-[190px] overflow-y-auto pr-1">
          {items.map((item) => (
            <div
              key={item.label}
              className="rounded-lg bg-slate-50 dark:bg-gray-900/60 px-3 py-2.5 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-2.5 h-2.5 rounded-full bg-blue-600 shrink-0" />
                <div className="min-w-0">
                  <div className="text-[12px] font-semibold uppercase truncate">{item.label}</div>
                  {item.sub && (
                    <div className="text-[11px] text-gray-500 dark:text-gray-400">{item.sub}</div>
                  )}
                </div>
              </div>
              <div className="text-right shrink-0">
                <div className="text-[12.5px] font-bold tabular-nums">{item.valueText}</div>
                <div className="text-[11px] text-gray-500 tabular-nums">{item.pct.toFixed(1)}%</div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function HourlyAreaChart({
  title,
  icon,
  peakBadge,
  data,
  formatVal = (v) => String(v),
}: {
  title: string;
  icon?: React.ReactNode;
  peakBadge?: string;
  data: { hour: number; value: number }[];
  formatVal?: (v: number) => string;
}) {
  const hasActivity = data.some((d) => d.value > 0);
  const max = Math.max(1, ...data.map((d) => d.value));
  const W = 720;
  const H = 160;
  const padX = 16;
  const padY = 14;
  const innerW = W - padX * 2;
  const innerH = H - padY * 2;

  const pts = data.map((d, i) => {
    const x = padX + (i / Math.max(1, data.length - 1)) * innerW;
    const y = padY + innerH - (d.value / max) * innerH;
    return { x, y, ...d };
  });

  const linePath = pts.map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
  const areaPath = `${linePath} L${pts[pts.length - 1]?.x.toFixed(1)},${(padY + innerH).toFixed(1)} L${padX},${(padY + innerH).toFixed(1)} Z`;
  const peakPt = pts.reduce((a, b) => (b.value > a.value ? b : a), pts[0] || { x: 0, y: 0, value: 0, hour: 0 });

  return (
    <div className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-4 flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
          {icon}
          <span>{title}</span>
        </div>
        {peakBadge && (
          <span className="px-3 py-0.5 rounded-full bg-rose-50 text-rose-600 border border-rose-200 text-[11px] font-semibold tabular-nums">
            {peakBadge}
          </span>
        )}
      </div>

      {!hasActivity ? (
        <div className="h-[160px] flex items-center justify-center text-xs text-gray-400">
          No activity recorded for selected period.
        </div>
      ) : (
        <div>
          <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-40">
            <defs>
              <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#2563eb" stopOpacity="0.28" />
                <stop offset="100%" stopColor="#2563eb" stopOpacity="0.02" />
              </linearGradient>
            </defs>
            {[0, 0.25, 0.5, 0.75, 1].map((t, i) => {
              const y = padY + innerH * t;
              return (
                <line
                  key={i}
                  x1={padX}
                  y1={y}
                  x2={W - padX}
                  y2={y}
                  stroke="#e5e7eb"
                  strokeDasharray="3 3"
                  strokeWidth="1"
                />
              );
            })}
            <path d={areaPath} fill="url(#areaGrad)" />
            <path d={linePath} fill="none" stroke="#2563eb" strokeWidth="2.5" strokeLinejoin="round" />
            {peakPt.value > 0 && (
              <>
                <line
                  x1={peakPt.x}
                  y1={padY}
                  x2={peakPt.x}
                  y2={padY + innerH}
                  stroke="#e11d48"
                  strokeDasharray="4 4"
                  strokeWidth="1.2"
                />
                <circle cx={peakPt.x} cy={peakPt.y} r="4.5" fill="#e11d48" stroke="#fff" strokeWidth="1.5">
                  <title>{`${String(peakPt.hour).padStart(2, "0")}:00 — ${formatVal(peakPt.value)}`}</title>
                </circle>
              </>
            )}
          </svg>
          <div className="flex justify-between text-[10px] text-gray-400 px-2 tabular-nums">
            {[0, 4, 8, 12, 16, 20, 23].map((h) => (
              <span key={h}>{`${String(h).padStart(2, "0")}:00`}</span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
