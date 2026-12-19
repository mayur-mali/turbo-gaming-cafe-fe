const apiCache = new Map<string, unknown>();

export const API_BASE = (import.meta.env.VITE_API_URL || "").replace(
  /\/+$/,
  "",
);

export function getWsUrl(): string {
  if (API_BASE) {
    const parsed = new URL(API_BASE);
    const proto = parsed.protocol === "https:" ? "wss:" : "ws:";
    return `${proto}//${parsed.host}/ws`;
  }
  const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
  return `${proto}//${window.location.host}/ws`;
}

export function getCached<T>(key: string): T | null {
  return (apiCache.get(key) as T) ?? null;
}

export function setCached(key: string, value: unknown): void {
  apiCache.set(key, value);
}

export function clearApiCache(): void {
  apiCache.clear();
}

export async function apiFetch<T>(
  url: string,
  options?: RequestInit,
): Promise<T> {
  const token = localStorage.getItem("auth_token");
  const target = url.startsWith("/") ? `${API_BASE}${url}` : url;
  const res = await fetch(target, {
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options?.headers || {}),
    },
    ...options,
  });
  if (res.status === 401) {
    localStorage.removeItem("auth_token");
    localStorage.removeItem("auth_user");
    apiCache.clear();
    if (
      !window.location.pathname.startsWith("/login") &&
      !window.location.pathname.startsWith("/live")
    ) {
      window.location.href = "/login";
    }
  }
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || `Request failed (${res.status})`);
  }
  const data = (await res.json()) as T;
  if (!options?.method || options.method === "GET") {
    apiCache.set(url, data);
  }
  return data;
}

export function formatCurrency(amount: number | string | undefined): string {
  const n = Number(amount || 0);
  return `₹${n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function formatDuration(seconds: number | undefined): string {
  const s = Math.max(0, Math.round(Number(seconds || 0)));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

export function downloadCsv(filename: string, rows: object[]) {
  if (!rows.length) return;
  const records = rows as Record<string, unknown>[];
  const headers = Object.keys(records[0]);
  const escape = (v: unknown) => {
    const str = String(v ?? "");
    return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
  };
  const csv = [
    headers.join(","),
    ...records.map((r) => headers.map((h) => escape(r[h])).join(",")),
  ].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  link.click();
  URL.revokeObjectURL(link.href);
}
