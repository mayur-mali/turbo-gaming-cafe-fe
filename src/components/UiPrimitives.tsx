import React from "react";

export function PageHeader({
  title,
  subtitle,
  icon,
  actions,
}: {
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 px-4 py-3 mb-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
      <div className="flex items-center gap-3">
        {icon && (
          <div className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0">
            {icon}
          </div>
        )}
        <div>
          <h2 className="text-[15px] font-semibold leading-5 text-gray-900 dark:text-white">
            {title}
          </h2>
          {subtitle && (
            <p className="text-[12px] text-gray-500 dark:text-gray-400 mt-0.5">{subtitle}</p>
          )}
        </div>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export interface KpiStripItem {
  label: string;
  value: string | number;
  sub?: string;
  valueClass?: string;
}

export function KpiStrip({ items }: { items: KpiStripItem[] }) {
  return (
    <section
      className={`grid grid-cols-2 ${
        items.length >= 5 ? "lg:grid-cols-5" : "md:grid-cols-4"
      } gap-px bg-gray-200 dark:bg-gray-700 border border-gray-200 dark:border-gray-700 rounded-xl overflow-hidden`}
    >
      {items.map((item) => (
        <div
          key={item.label}
          className="bg-white dark:bg-gray-800 p-4 flex flex-col gap-1"
        >
          <span className="text-[11px] font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
            {item.label}
          </span>
          <span
            className={`text-base font-bold tabular-nums ${
              item.valueClass || "text-gray-900 dark:text-white"
            }`}
          >
            {item.value}
          </span>
          {item.sub && (
            <span className="text-[11px] text-gray-500 dark:text-gray-400 tabular-nums">
              {item.sub}
            </span>
          )}
        </div>
      ))}
    </section>
  );
}

export function ToggleSwitch({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="inline-flex items-center gap-2.5 cursor-pointer"
    >
      <span
        className={`w-11 h-6 rounded-full p-0.5 flex items-center transition-colors ${
          checked ? "bg-blue-600 justify-end" : "bg-slate-200 dark:bg-gray-700 justify-start"
        }`}
      >
        <span className="w-5 h-5 rounded-full bg-white shadow" />
      </span>
      {label && (
        <span className="text-[13px] font-medium text-gray-700 dark:text-gray-200">
          {label}
        </span>
      )}
    </button>
  );
}

export function KpiCard({
  label,
  value,
  sub,
  accent = "indigo",
}: {
  label: string;
  value: string | number;
  sub?: string;
  accent?: "indigo" | "emerald" | "amber" | "rose" | "slate";
}) {
  const accentMap = {
    indigo: "border-l-indigo-500",
    emerald: "border-l-emerald-500",
    amber: "border-l-amber-500",
    rose: "border-l-rose-500",
    slate: "border-l-slate-400",
  };
  return (
    <div
      className={`rounded-xl border border-gray-200 dark:border-gray-700 border-l-4 ${accentMap[accent]} bg-white dark:bg-gray-800 p-4`}
    >
      <div className="text-[11px] font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
        {label}
      </div>
      <div className="text-lg font-bold mt-1 tabular-nums">{value}</div>
      {sub && <div className="text-[11.5px] text-gray-500 dark:text-gray-400 mt-1">{sub}</div>}
    </div>
  );
}

export function Card({
  title,
  subtitle,
  actions,
  children,
  className = "",
}: {
  title?: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 ${className}`}
    >
      {(title || actions) && (
        <div className="px-4 py-3 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between gap-3">
          <div>
            {title && (
              <h3 className="text-[13px] font-semibold text-gray-900 dark:text-gray-100">
                {title}
              </h3>
            )}
            {subtitle && (
              <p className="text-[12px] text-gray-500 dark:text-gray-400 mt-0.5">{subtitle}</p>
            )}
          </div>
          {actions}
        </div>
      )}
      <div className="p-4">{children}</div>
    </div>
  );
}

export function MiniBarChart({
  data,
  height = 140,
  barColor = "bg-blue-600",
}: {
  data: { label: string; value: number; tooltip?: string }[];
  height?: number;
  barColor?: string;
}) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div className="w-full">
      <div className="flex items-end gap-1.5" style={{ height }}>
        {data.map((d, i) => {
          const pct = Math.round((d.value / max) * 100);
          return (
            <div
              key={i}
              className="flex-1 flex flex-col items-center justify-end h-full group relative"
            >
              <div
                title={d.tooltip || `${d.label}: ${d.value}`}
                className={`w-full rounded-t-md ${barColor} opacity-85 group-hover:opacity-100 transition-all min-h-[3px]`}
                style={{ height: `${Math.max(3, pct)}%` }}
              />
            </div>
          );
        })}
      </div>
      <div className="flex gap-1.5 mt-1.5">
        {data.map((d, i) => (
          <div
            key={i}
            className="flex-1 text-center text-[10px] text-gray-500 dark:text-gray-400 truncate"
          >
            {d.label}
          </div>
        ))}
      </div>
    </div>
  );
}
