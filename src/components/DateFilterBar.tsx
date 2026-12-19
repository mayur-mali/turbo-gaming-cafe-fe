import React from "react";
import { Calendar, ChevronLeft, ChevronRight } from "lucide-react";

export type DateFilterMode = "date" | "month" | "range";

export interface DateFilterValue {
  mode: DateFilterMode;
  date: string; // YYYY-MM-DD
  month: number; // 1-12
  year: number;
  from: string; // YYYY-MM-DD
  to: string; // YYYY-MM-DD
}

export function getInitialDateFilter(mode: DateFilterMode = "date"): DateFilterValue {
  const now = new Date();
  const today = now.toISOString().slice(0, 10);
  return {
    mode,
    date: today,
    month: now.getMonth() + 1,
    year: now.getFullYear(),
    from: today,
    to: today,
  };
}

export function resolveDateRange(v: DateFilterValue): { from: string; to: string } {
  if (v.mode === "date") return { from: v.date, to: v.date };
  if (v.mode === "month") {
    const start = `${v.year}-${String(v.month).padStart(2, "0")}-01`;
    const lastDay = new Date(v.year, v.month, 0).getDate();
    const end = `${v.year}-${String(v.month).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`;
    return { from: start, to: end };
  }
  return { from: v.from, to: v.to };
}

function shiftDay(dateStr: string, delta: number): string {
  const d = new Date(`${dateStr}T00:00:00`);
  d.setDate(d.getDate() + delta);
  return d.toISOString().slice(0, 10);
}

export default function DateFilterBar({
  value,
  onChange,
  showMonth = true,
  rightActions,
}: {
  value: DateFilterValue;
  onChange: (next: DateFilterValue) => void;
  showMonth?: boolean;
  rightActions?: React.ReactNode;
}) {
  const modes: DateFilterMode[] = showMonth ? ["date", "month", "range"] : ["date", "range"];

  return (
    <div className="bg-white dark:bg-gray-800 p-2 rounded-xl border border-gray-200 dark:border-gray-700 flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-2">
        {value.mode === "date" && (
          <>
            <button
              type="button"
              aria-label="Previous day"
              onClick={() => onChange({ ...value, date: shiftDay(value.date, -1) })}
              className="p-1.5 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg text-gray-500 transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <div className="relative">
              <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
              <input
                type="date"
                value={value.date}
                onChange={(e) => onChange({ ...value, date: e.target.value })}
                className="pl-10 pr-3 py-1.5 bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-600 rounded-lg text-[13px] focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none cursor-pointer"
              />
            </div>
            <button
              type="button"
              aria-label="Next day"
              onClick={() => onChange({ ...value, date: shiftDay(value.date, 1) })}
              className="p-1.5 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg text-gray-500 transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() =>
                onChange({ ...value, date: new Date().toISOString().slice(0, 10) })
              }
              className="px-3 py-1.5 text-xs font-medium text-blue-600 bg-white dark:bg-gray-900 rounded-lg border border-gray-300 dark:border-gray-600 hover:bg-blue-50 dark:hover:bg-gray-700 transition-colors"
            >
              Today
            </button>
          </>
        )}

        {value.mode === "month" && (
          <>
            <button
              type="button"
              aria-label="Previous month"
              onClick={() => {
                const m = value.month === 1 ? 12 : value.month - 1;
                const y = value.month === 1 ? value.year - 1 : value.year;
                onChange({ ...value, month: m, year: y });
              }}
              className="p-1.5 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg text-gray-500 transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <select
              value={value.month}
              onChange={(e) => onChange({ ...value, month: Number(e.target.value) })}
              className="px-3 py-1.5 bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-600 rounded-lg text-[13px] cursor-pointer"
            >
              {Array.from({ length: 12 }, (_, i) => (
                <option key={i + 1} value={i + 1}>
                  {new Date(2026, i, 1).toLocaleString("en-US", { month: "short" })}
                </option>
              ))}
            </select>
            <select
              value={value.year}
              onChange={(e) => onChange({ ...value, year: Number(e.target.value) })}
              className="px-3 py-1.5 bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-600 rounded-lg text-[13px] cursor-pointer"
            >
              {[2024, 2025, 2026, 2027].map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
            <button
              type="button"
              aria-label="Next month"
              onClick={() => {
                const m = value.month === 12 ? 1 : value.month + 1;
                const y = value.month === 12 ? value.year + 1 : value.year;
                onChange({ ...value, month: m, year: y });
              }}
              className="p-1.5 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg text-gray-500 transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                const now = new Date();
                onChange({
                  ...value,
                  month: now.getMonth() + 1,
                  year: now.getFullYear(),
                });
              }}
              className="px-3 py-1.5 text-xs font-medium text-blue-600 bg-white dark:bg-gray-900 rounded-lg border border-gray-300 dark:border-gray-600 hover:bg-blue-50 dark:hover:bg-gray-700 transition-colors"
            >
              Current
            </button>
          </>
        )}

        {value.mode === "range" && (
          <div className="flex gap-2 items-center">
            <input
              type="date"
              value={value.from}
              onChange={(e) => onChange({ ...value, from: e.target.value })}
              className="px-2 py-1.5 bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-600 rounded-lg text-[13px] w-32"
            />
            <span className="text-gray-400">-</span>
            <input
              type="date"
              value={value.to}
              onChange={(e) => onChange({ ...value, to: e.target.value })}
              className="px-2 py-1.5 bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-600 rounded-lg text-[13px] w-32"
            />
          </div>
        )}

        <div className="flex bg-gray-100 dark:bg-gray-900 p-1 rounded-lg">
          {modes.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => onChange({ ...value, mode: m })}
              className={`px-3 py-1 text-[12.5px] font-medium rounded-md capitalize transition-all ${
                value.mode === m
                  ? "bg-white dark:bg-gray-700 text-gray-900 dark:text-white shadow-sm"
                  : "text-gray-500 hover:text-gray-900 dark:hover:text-white"
              }`}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      {rightActions && <div className="flex items-center gap-2">{rightActions}</div>}
    </div>
  );
}
