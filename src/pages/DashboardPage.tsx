import { useEffect, useMemo, useRef, useState } from "react";
import {
  Eye,
  EyeOff,
  Coffee,
  ArrowLeftRight,
  ChevronDown,
  ChevronUp,
  Play,
  X,
  Plus,
  Printer,
  MessageCircle,
  Pencil,
  Settings,
  CreditCard,
  Check,
  Volume2,
  VolumeX,
} from "lucide-react";
import { apiFetch, formatCurrency, getCached, getWsUrl } from "../lib/api";
import { InvoiceTicket } from "../components/InvoiceTicket";
import { useToast } from "../components/Toast";

interface Resource {
  id: number;
  name: string;
  game_type_id: number;
  game_type_name: string;
  base_rate_per_hr: number;
  status: string;
}

interface AccessoryUsed {
  name: string;
  billing: "fixed" | "time_based";
  price: number;
  qty: number;
}

interface SnackUsed {
  snack_id: number;
  name: string;
  sale_price: number;
  qty: number;
}

interface Session {
  id: number;
  resource_id: number;
  resource_name?: string;
  game_type_id: number;
  game_type_name?: string;
  customer_name: string;
  customer_phone: string;
  players: number;
  started_at: string;
  ended_at: string | null;
  paused_at: string | null;
  accumulated_paused_sec: number;
  duration_sec: number;
  stop_after_min: number | null;
  status: "Running" | "Paused" | "Billing" | "Completed" | "Reset";
  gaming_cost: number;
  snacks_cost: number;
  accessories_cost: number;
  accessories_used_json: AccessoryUsed[];
  snacks_used_json: SnackUsed[];
}

interface GameType {
  id: number;
  name: string;
  pricing_mode: "fixed" | "custom";
  billing_interval_min: number;
  base_rate_per_hr: number;
  day_pricing_json: {
    players?: number;
    levels?: number[];
    fixed?: Record<string, number[]>;
    custom?: Record<number, Record<string, number[]>>;
  };
  accessories_json: {
    name: string;
    billing: "fixed" | "time_based";
    price: number;
  }[];
  grace_period_min?: number;
  happy_hours_json?: {
    enabled?: boolean;
    from?: string;
    to?: string;
    days?: string[];
    fixed?: Record<string, number[]>;
  };
  bonus_time_json?: {
    enabled?: boolean;
    tiers?: Record<string, { played_min: number; bonus_min: number }[]>;
  };
}

interface Snack {
  id: number;
  name: string;
  sale_price: number;
}

interface DashboardState {
  resources: Resource[];
  activeSessions: Session[];
  pendingBilling: Session[];
  gameTypes: GameType[];
  snacks: Snack[];
  todayRevenue: { total: number; cash: number; online: number };
  taxConfig: {
    gst_enabled: boolean;
    gaming_tax_pct: number;
    food_tax_pct: number;
  };
  shopSettings: { shop_name: string; upi_id: string; whatsapp_message: string };
}

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function getElapsedSec(s: Session, nowMs: number): number {
  const startMs = new Date(s.started_at).getTime();
  const paused = Number(s.accumulated_paused_sec || 0);
  if (s.status === "Paused" && s.paused_at) {
    return Math.max(
      0,
      Math.floor((new Date(s.paused_at).getTime() - startMs) / 1000) - paused,
    );
  }
  return Math.max(0, Math.floor((nowMs - startMs) / 1000) - paused);
}

function formatHMS(sec: number): string {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return [h, m, s].map((v) => String(v).padStart(2, "0")).join(":");
}

function formatShortTime(iso: string | null): string {
  if (!iso) return "";
  return new Date(iso).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
}

function calcLiveBreakdown(
  gt: GameType | undefined,
  s: Session,
  elapsedSec: number,
) {
  if (!gt)
    return { total: 0, gaming: 0, units: 1, intervalMin: 60, hourly: 80 };
  const day = DAYS[new Date(s.started_at).getDay()];
  const pIdx = Math.max(0, (s.players || 1) - 1);
  const dp = gt.day_pricing_json || {};
  const intervalMin = Math.max(1, Number(gt.billing_interval_min || 60));
  const graceMin = Math.max(0, Number(gt.grace_period_min || 0));

  let effectiveSec = elapsedSec;
  const bt = gt.bonus_time_json;
  if (bt && bt.enabled && Array.isArray(bt.tiers?.[day])) {
    const elapsedMin = elapsedSec / 60;
    let bestBonus = 0;
    for (const tier of bt.tiers[day]) {
      if (elapsedMin >= Number(tier.played_min || 0)) {
        bestBonus = Math.max(bestBonus, Number(tier.bonus_min || 0));
      }
    }
    effectiveSec = Math.max(0, effectiveSec - bestBonus * 60);
  }

  let effectiveMin = effectiveSec / 60;
  if (graceMin > 0 && effectiveMin > intervalMin) {
    const rem = effectiveMin % intervalMin;
    if (rem > 0 && rem <= graceMin) effectiveMin -= rem;
  }

  const hh = gt.happy_hours_json;
  let useHH = false;
  if (hh && hh.enabled && Array.isArray(hh.days) && hh.days.includes(day)) {
    const d = new Date(s.started_at);
    const hhmm = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
    if (hh.from && hh.to && hhmm >= hh.from && hhmm <= hh.to) useHH = true;
  }

  const fixedTable = useHH && hh?.fixed ? hh.fixed : dp.fixed;
  const hourly = Number(
    fixedTable?.[day]?.[pIdx] ??
      fixedTable?.[day]?.[0] ??
      gt.base_rate_per_hr ??
      80,
  );

  let gaming = 0;
  let units = 1;
  if (gt.pricing_mode === "custom" && dp.levels?.length && dp.custom) {
    const row = dp.custom[pIdx]?.[day] || dp.custom[0]?.[day] || [];
    let matched = false;
    for (let i = 0; i < dp.levels.length; i++) {
      if (effectiveMin <= dp.levels[i]) {
        gaming = Number(row[i] ?? hourly);
        matched = true;
        break;
      }
    }
    if (!matched) {
      const maxLvl = dp.levels[dp.levels.length - 1];
      const maxPrice = Number(row[dp.levels.length - 1] ?? hourly);
      const extraUnits = Math.ceil(
        Math.max(0, effectiveMin - maxLvl) / intervalMin,
      );
      units = 1 + extraUnits;
      gaming = maxPrice + extraUnits * hourly;
    }
  } else {
    units = Math.max(1, Math.ceil(effectiveMin / intervalMin));
    gaming = units * hourly;
  }

  const accHours = Math.max(1, Math.ceil(elapsedSec / 3600));
  const acc = (s.accessories_used_json || []).reduce(
    (sum, a) =>
      sum +
      (a.billing === "time_based"
        ? a.price * accHours * a.qty
        : a.price * a.qty),
    0,
  );
  const snk = (s.snacks_used_json || []).reduce(
    (sum, x) => sum + x.sale_price * x.qty,
    0,
  );
  return {
    total: Number((gaming + acc + snk).toFixed(2)),
    gaming: Number(gaming.toFixed(2)),
    units,
    intervalMin,
    hourly,
  };
}

function playChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + i * 0.14);
      gain.gain.setValueAtTime(0.001, now + i * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.18, now + i * 0.14 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.14 + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.14);
      osc.stop(now + i * 0.14 + 0.36);
    });
  } catch {}
}

const speechQueue: string[] = [];
let isProcessingSpeech = false;

function processSpeechQueue() {
  if (isProcessingSpeech || speechQueue.length === 0) return;
  const text = speechQueue.shift()!;
  isProcessingSpeech = true;
  playChime();
  try {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      const msg = new SpeechSynthesisUtterance(text);
      msg.lang = "en-IN";
      msg.rate = 0.98;
      const done = () => {
        setTimeout(() => {
          isProcessingSpeech = false;
          processSpeechQueue();
        }, 400);
      };
      msg.onend = done;
      msg.onerror = done;
      window.speechSynthesis.speak(msg);
      return;
    }
  } catch {}
  setTimeout(() => {
    isProcessingSpeech = false;
    processSpeechQueue();
  }, 600);
}

function announceSessionCompleted(stationName: string, minutes: number) {
  const phrase = `${stationName} is completed, ${minutes} minutes session`;
  // Queue 2 announcements for each completed session so simultaneous completions play one by one
  speechQueue.push(phrase, phrase);
  processSpeechQueue();
}

export default function DashboardPage() {
  const { notify } = useToast();
  const [state, setState] = useState<DashboardState | null>(() =>
    getCached<DashboardState>("/api/dashboard/state"),
  );
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [hideRev, setHideRev] = useState(true);
  const [voiceMuted, setVoiceMuted] = useState(
    () => localStorage.getItem("voice_alerts_muted") === "true",
  );
  const voiceMutedRef = useRef(voiceMuted);
  useEffect(() => {
    voiceMutedRef.current = voiceMuted;
    localStorage.setItem("voice_alerts_muted", String(voiceMuted));
  }, [voiceMuted]);
  const [openDetails, setOpenDetails] = useState<Record<number, boolean>>({});
  const [openCustomer, setOpenCustomer] = useState<Record<number, boolean>>({});
  const [stopTimerOn, setStopTimerOn] = useState<Record<number, boolean>>({});
  const [stopTimers, setStopTimers] = useState<Record<number, string>>({});
  const autoStoppedRef = useRef<Set<number>>(new Set());
  const lastLocalMutationRef = useRef<number>(0);

  const patchState = (updater: (prev: DashboardState) => DashboardState) => {
    setState((prev) => (prev ? updater(prev) : prev));
  };

  const clearStopTimer = (resourceId?: number) => {
    if (!resourceId) return;
    setStopTimerOn((prev) => {
      if (!prev[resourceId]) return prev;
      const next = { ...prev };
      delete next[resourceId];
      return next;
    });
    setStopTimers((prev) => {
      if (!(resourceId in prev)) return prev;
      const next = { ...prev };
      delete next[resourceId];
      return next;
    });
  };

  const applySessionDelta = (
    action: string,
    session?: Session,
    resetInfo?: { sessionId?: number; resourceId?: number },
  ) => {
    if (action === "done" && session?.resource_id) {
      clearStopTimer(session.resource_id);
    }
    if (action === "reset" && resetInfo?.resourceId) {
      clearStopTimer(resetInfo.resourceId);
      if (resetInfo.sessionId) {
        setSelectedIds((ids) => ids.filter((id) => id !== resetInfo.sessionId));
      }
    }
    patchState((prev) => {
      if (action === "start" && session) {
        return {
          ...prev,
          activeSessions: [
            ...prev.activeSessions.filter((x) => x.id !== session.id),
            session,
          ],
          resources: prev.resources.map((r) =>
            r.id === session.resource_id ? { ...r, status: "Running" } : r,
          ),
        };
      }
      if ((action === "pause" || action === "resume") && session) {
        return {
          ...prev,
          activeSessions: prev.activeSessions.map((x) =>
            x.id === session.id ? { ...x, ...session } : x,
          ),
          resources: prev.resources.map((r) =>
            r.id === session.resource_id ? { ...r, status: session.status } : r,
          ),
        };
      }
      if (action === "done" && session) {
        return {
          ...prev,
          activeSessions: prev.activeSessions.filter(
            (x) => x.id !== session.id,
          ),
          pendingBilling: [
            session,
            ...prev.pendingBilling.filter((x) => x.id !== session.id),
          ],
          resources: prev.resources.map((r) =>
            r.id === session.resource_id ? { ...r, status: "Idle" } : r,
          ),
        };
      }
      if (action === "continue" && session) {
        return {
          ...prev,
          pendingBilling: prev.pendingBilling.filter(
            (x) => x.id !== session.id,
          ),
          activeSessions: [
            ...prev.activeSessions.filter((x) => x.id !== session.id),
            session,
          ],
          resources: prev.resources.map((r) =>
            r.id === session.resource_id ? { ...r, status: "Running" } : r,
          ),
        };
      }
      if (action === "reset" && resetInfo?.sessionId) {
        return {
          ...prev,
          activeSessions: prev.activeSessions.filter(
            (x) => x.id !== resetInfo.sessionId,
          ),
          pendingBilling: prev.pendingBilling.filter(
            (x) => x.id !== resetInfo.sessionId,
          ),
          resources: prev.resources.map((r) =>
            r.id === resetInfo.resourceId ? { ...r, status: "Idle" } : r,
          ),
        };
      }
      if (action === "details" && session) {
        return {
          ...prev,
          activeSessions: prev.activeSessions.map((x) =>
            x.id === session.id ? { ...x, ...session } : x,
          ),
        };
      }
      return prev;
    });
  };

  // Billing Panel state
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [discOpen, setDiscOpen] = useState(false);
  const [discPercent, setDiscPercent] = useState(false);
  const [discVal, setDiscVal] = useState("0");
  const discGaming = true;
  const [discFood, setDiscFood] = useState(false);
  const [discAcc, setDiscAcc] = useState(false);
  const [payMode, setPayMode] = useState<
    "" | "Cash" | "Online" | "Split" | "Credit"
  >("");
  const [splitCash, setSplitCash] = useState("");
  const [splitOnline, setSplitOnline] = useState("");
  const [billName, setBillName] = useState("");
  const [billPhone, setBillPhone] = useState("");
  const [custDrafts, setCustDrafts] = useState<
    Record<number, { name: string; phone: string }>
  >({});
  const [reviewModalOpen, setReviewModalOpen] = useState(false);
  const [printSettingsOpen, setPrintSettingsOpen] = useState(false);
  const [paperWidth, setPaperWidth] = useState<"80mm" | "58mm">(
    () =>
      (localStorage.getItem("pos_paper_width") as "80mm" | "58mm") || "80mm",
  );

  // Modals
  const [transferModal, setTransferModal] = useState(false);
  const [transferFrom, setTransferFrom] = useState<number>(0);
  const [transferTo, setTransferTo] = useState<number>(0);

  const [snacksModal, setSnacksModal] = useState(false);
  const [snackCart, setSnackCart] = useState<SnackUsed[]>([]);
  const [snackSearch, setSnackSearch] = useState("");
  const [snackDiscount, setSnackDiscount] = useState("0");
  const [snackPayMode, setSnackPayMode] = useState<"Cash" | "Online">("Cash");
  const [snackCustName, setSnackCustName] = useState("");
  const [snackCustPhone, setSnackCustPhone] = useState("");

  const [receiptModal, setReceiptModal] = useState<{
    invoice_no: string;
    total_amount: number;
    payment_mode: string;
    customer_name: string;
    customer_phone: string;
  } | null>(null);

  const [editTimerModal, setEditTimerModal] = useState<{
    sessionId: number;
    stationName: string;
    hh: string;
    mm: string;
    ss: string;
  } | null>(null);

  const loadState = async () => {
    const data = await apiFetch<DashboardState>("/api/dashboard/state");
    setState(data);
    setSelectedIds(data.pendingBilling.map((b) => b.id));
    setCustDrafts((prev) => {
      const next = { ...prev };
      for (const s of data.activeSessions) {
        if (!next[s.id]) {
          next[s.id] = {
            name: s.customer_name || "",
            phone: s.customer_phone || "",
          };
        }
      }
      return next;
    });
  };

  useEffect(() => {
    loadState().catch((e) => notify(e.message, "error"));
    const timer = setInterval(() => setNowMs(Date.now()), 1000);

    const ws = new WebSocket(getWsUrl());
    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data);
        if (msg.type === "dashboard:update") {
          // Ignore self-echoed events shortly after our own mutation
          if (Date.now() - lastLocalMutationRef.current < 1500) return;
          if (
            msg.action &&
            ["start", "pause", "resume", "done", "continue", "reset"].includes(
              msg.action,
            )
          ) {
            applySessionDelta(msg.action, msg.session, {
              sessionId: msg.sessionId,
              resourceId: msg.resourceId,
            });
            if (msg.action === "done" && msg.session?.id) {
              setSelectedIds((ids) =>
                ids.includes(msg.session.id) ? ids : [msg.session.id, ...ids],
              );
            }
          } else {
            loadState();
          }
        }
      } catch {}
    };

    const keepAlive = setInterval(
      () => {
        apiFetch("/api/ping").catch(() => {});
      },
      10 * 60 * 1000,
    );

    return () => {
      clearInterval(timer);
      clearInterval(keepAlive);
      ws.close();
    };
  }, []);

  useEffect(() => {
    if (!state) return;
    for (const s of state.activeSessions) {
      if (
        s.status === "Running" &&
        s.stop_after_min &&
        !autoStoppedRef.current.has(s.id) &&
        getElapsedSec(s, nowMs) >= s.stop_after_min * 60
      ) {
        autoStoppedRef.current.add(s.id);
        const stationName =
          state.resources.find((r) => r.id === s.resource_id)?.name ||
          `Station ${s.resource_id}`;
        const limitMin = s.stop_after_min;
        lastLocalMutationRef.current = Date.now();
        apiFetch<Session>(`/api/dashboard/sessions/${s.id}/done`, {
          method: "POST",
        })
          .then((billingRow) => {
            applySessionDelta("done", billingRow);
            setSelectedIds((ids) =>
              ids.includes(billingRow.id) ? ids : [billingRow.id, ...ids],
            );
            notify(
              `${stationName} completed (${limitMin} min) — moved to Billing`,
            );
            if (!voiceMutedRef.current) {
              announceSessionCompleted(stationName, limitMin);
            }
          })
          .catch(() => {
            autoStoppedRef.current.delete(s.id);
          });
      }
    }
  }, [nowMs, state]);

  const gameTypeMap = useMemo(() => {
    const map = new Map<number, GameType>();
    state?.gameTypes.forEach((g) => map.set(g.id, g));
    return map;
  }, [state?.gameTypes]);

  const sessionByResource = useMemo(() => {
    const map = new Map<number, Session>();
    state?.activeSessions.forEach((s) => map.set(s.resource_id, s));
    return map;
  }, [state?.activeSessions]);

  const startSession = async (resourceId: number) => {
    const mins = stopTimerOn[resourceId]
      ? Number(stopTimers[resourceId] || 60)
      : 0;
    lastLocalMutationRef.current = Date.now();
    const created = await apiFetch<Session>("/api/dashboard/sessions/start", {
      method: "POST",
      body: JSON.stringify({
        resource_id: resourceId,
        players: 1,
        stop_after_min: mins > 0 ? mins : null,
      }),
    });
    applySessionDelta("start", created);
    notify("Session started");
  };

  const pauseOrResume = async (s: Session) => {
    const ep = s.status === "Paused" ? "resume" : "pause";
    lastLocalMutationRef.current = Date.now();
    const updated = await apiFetch<Session>(
      `/api/dashboard/sessions/${s.id}/${ep}`,
      { method: "POST" },
    );
    applySessionDelta(ep, updated);
  };

  const markDone = async (s: Session) => {
    lastLocalMutationRef.current = Date.now();
    const draft = custDrafts[s.id];
    if (
      draft &&
      (draft.name !== (s.customer_name || "") ||
        draft.phone !== (s.customer_phone || ""))
    ) {
      await apiFetch(`/api/dashboard/sessions/${s.id}/details`, {
        method: "POST",
        body: JSON.stringify({
          customer_name: draft.name,
          customer_phone: draft.phone,
        }),
      });
    }
    const billingRow = await apiFetch<Session>(
      `/api/dashboard/sessions/${s.id}/done`,
      { method: "POST" },
    );
    applySessionDelta("done", billingRow);
    setSelectedIds((ids) =>
      ids.includes(billingRow.id) ? ids : [billingRow.id, ...ids],
    );
    notify("Moved to Billing");
  };

  const resetSession = async (s: Session) => {
    const label =
      s.status === "Billing"
        ? "Remove this session from Billing without generating an invoice?"
        : "Reset this station without billing?";
    if (!confirm(label)) return;
    lastLocalMutationRef.current = Date.now();
    await apiFetch(`/api/dashboard/sessions/${s.id}/reset`, { method: "POST" });
    applySessionDelta("reset", undefined, {
      sessionId: s.id,
      resourceId: s.resource_id,
    });
    notify(s.status === "Billing" ? "Removed from Billing" : "Station reset");
  };

  const continueSession = async (s: Session) => {
    try {
      lastLocalMutationRef.current = Date.now();
      const restored = await apiFetch<Session>(
        `/api/dashboard/sessions/${s.id}/continue`,
        {
          method: "POST",
        },
      );
      applySessionDelta("continue", restored);
      setSelectedIds((ids) => ids.filter((id) => id !== restored.id));
      notify("Session restored to station");
    } catch (e: unknown) {
      notify((e as Error).message, "error");
    }
  };

  const updateSessionDetails = async (
    s: Session,
    patch: Record<string, unknown>,
  ) => {
    lastLocalMutationRef.current = Date.now();
    const updated = await apiFetch<Session>(
      `/api/dashboard/sessions/${s.id}/details`,
      {
        method: "POST",
        body: JSON.stringify(patch),
      },
    );
    applySessionDelta("details", updated);
  };

  const selectedBills = (state?.pendingBilling || []).filter((b) =>
    selectedIds.includes(b.id),
  );

  // Auto-sync customer name & phone from selected Billing sessions
  useEffect(() => {
    if (!selectedBills.length) {
      setBillName("");
      setBillPhone("");
      return;
    }
    const withCust = selectedBills.find(
      (b) => b.customer_name || b.customer_phone,
    );
    if (withCust) {
      if (withCust.customer_name) setBillName(withCust.customer_name);
      if (withCust.customer_phone) setBillPhone(withCust.customer_phone);
    }
  }, [selectedIds.join(","), state?.pendingBilling.length]);
  const billGaming = selectedBills.reduce(
    (sum, s) => sum + Number(s.gaming_cost),
    0,
  );
  const billAcc = selectedBills.reduce(
    (sum, s) => sum + Number(s.accessories_cost),
    0,
  );
  const billSnacks = selectedBills.reduce(
    (sum, s) => sum + Number(s.snacks_cost),
    0,
  );

  const discBase =
    (discGaming ? billGaming : 0) +
    (discFood ? billSnacks : 0) +
    (discAcc ? billAcc : 0);
  const billDisc = discPercent
    ? (discBase * Number(discVal || 0)) / 100
    : Number(discVal || 0);

  const buckets = { play: billGaming, accessories: billAcc, food: billSnacks };
  if (billDisc > 0 && discBase > 0) {
    const applied = Math.min(billDisc, discBase);
    if (discGaming)
      buckets.play = Math.max(
        0,
        buckets.play - applied * (billGaming / discBase),
      );
    if (discAcc)
      buckets.accessories = Math.max(
        0,
        buckets.accessories - applied * (billAcc / discBase),
      );
    if (discFood)
      buckets.food = Math.max(
        0,
        buckets.food - applied * (billSnacks / discBase),
      );
  }
  const netGaming = buckets.play + buckets.accessories;
  const netFood = buckets.food;
  const billTax = state?.taxConfig?.gst_enabled
    ? Number(
        (
          (netGaming * Number(state.taxConfig.gaming_tax_pct || 0)) / 100 +
          (netFood * Number(state.taxConfig.food_tax_pct || 0)) / 100
        ).toFixed(2),
      )
    : 0;
  const billTotal = Math.max(
    0,
    Number((netGaming + netFood + billTax).toFixed(2)),
  );

  const confirmGenerateInvoice = async () => {
    if (!payMode) {
      notify("Please select a Payment Mode", "error");
      return;
    }
    try {
      const res = await apiFetch<{
        invoice: {
          invoice_no: string;
          total_amount: number;
          payment_mode: string;
          customer_name: string;
          customer_phone: string;
        };
      }>("/api/dashboard/billing/generate", {
        method: "POST",
        body: JSON.stringify({
          session_ids: selectedIds,
          customer_name: billName,
          customer_phone: billPhone,
          payment_mode: payMode,
          cash_amount: Number(splitCash || 0),
          online_amount: Number(splitOnline || 0),
          discount_type: discPercent ? "percent" : "flat",
          discount_value: Number(discVal || 0),
          discount_on: {
            play: discGaming,
            food: discFood,
            accessories: discAcc,
          },
        }),
      });
      setReviewModalOpen(false);
      setPayMode("");
      setSplitCash("");
      setSplitOnline("");
      setBillName("");
      setBillPhone("");
      setDiscVal("0");
      notify(
        `Invoice ${res.invoice.invoice_no} saved (${res.invoice.payment_mode})`,
      );
      loadState();
    } catch (e: unknown) {
      notify((e as Error).message, "error");
    }
  };

  if (!state)
    return <div className="text-sm text-gray-500">Loading dashboard...</div>;

  const runningList = state.activeSessions;
  const idleList = state.resources.filter((r) => r.status === "Idle");
  const allSelected =
    state.pendingBilling.length > 0 &&
    selectedIds.length === state.pendingBilling.length;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[1fr_354px] gap-4 lg:gap-6 items-start">
      {/* Left Column: Fluid Stations Grid */}
      <div className="order-2 lg:order-1 flex flex-col gap-3">
        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => setVoiceMuted((m) => !m)}
            title={
              voiceMuted
                ? "Unmute session completion voice alert"
                : "Mute session completion voice alert"
            }
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-medium transition-colors ${
              voiceMuted
                ? "border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-500 dark:text-gray-400"
                : "border-emerald-200 dark:border-emerald-700/60 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300"
            }`}
          >
            {voiceMuted ? (
              <VolumeX className="w-3.5 h-3.5" />
            ) : (
              <Volume2 className="w-3.5 h-3.5" />
            )}
            Voice alert {voiceMuted ? "off" : "on"}
          </button>
        </div>
        <section
          aria-label="Gaming Stations"
          className="grid grid-cols-1 sm:grid-cols-[repeat(auto-fill,minmax(256px,1fr))] gap-3 sm:gap-4"
        >
          {state.resources.map((r) => {
            const s = sessionByResource.get(r.id);
            const gt = gameTypeMap.get(r.game_type_id);
            const elapsed = s ? getElapsedSec(s, nowMs) : 0;
            const breakdown = s ? calcLiveBreakdown(gt, s, elapsed) : null;
            const liveCost = breakdown ? breakdown.total : 0;
            const maxPlayers = Math.max(
              1,
              Number(gt?.day_pricing_json?.players || 1),
            );
            const isRunning = s?.status === "Running";
            const isPaused = s?.status === "Paused";
            const isExpanded = Boolean(openDetails[r.id]);
            const stopChecked = s
              ? Boolean(s.stop_after_min)
              : Boolean(stopTimerOn[r.id]);

            return (
              <div key={r.id} className="flex flex-col gap-1.5">
                {/* Top Stop timer Toggle Row (editable both before & during active session) */}
                <div className="flex items-center justify-end gap-1.5 w-full px-1">
                  {stopChecked && (
                    <input
                      type="number"
                      min="1"
                      placeholder="60m"
                      value={
                        stopTimers[r.id] !== undefined
                          ? stopTimers[r.id]
                          : s?.stop_after_min
                            ? String(s.stop_after_min)
                            : "60"
                      }
                      onChange={(e) =>
                        setStopTimers((p) => ({ ...p, [r.id]: e.target.value }))
                      }
                      onBlur={async () => {
                        if (!s) return;
                        const mins = Math.max(
                          1,
                          Number(stopTimers[r.id] ?? s.stop_after_min ?? 60),
                        );
                        if (mins === Number(s.stop_after_min || 0)) return;
                        try {
                          await updateSessionDetails(s, {
                            stop_after_min: mins,
                          });
                          notify(`Stop timer updated to ${mins} min`);
                        } catch (e: unknown) {
                          notify((e as Error).message, "error");
                        }
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          (e.currentTarget as HTMLInputElement).blur();
                        }
                      }}
                      title={
                        s
                          ? "Edit stop timer minutes (press Enter or click away to save)"
                          : "Stop timer minutes"
                      }
                      className="w-14 px-1.5 py-0.5 rounded border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-[11px] tabular-nums"
                    />
                  )}
                  <span className="text-[11px] font-semibold text-gray-600 dark:text-gray-300">
                    Stop timer
                  </span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={stopChecked}
                    onClick={async () => {
                      if (!s) {
                        setStopTimerOn((p) => ({ ...p, [r.id]: !p[r.id] }));
                        return;
                      }
                      const nextOn = !stopChecked;
                      const mins = Math.max(
                        1,
                        Number(stopTimers[r.id] ?? s.stop_after_min ?? 60),
                      );
                      try {
                        if (nextOn) {
                          setStopTimers((p) => ({
                            ...p,
                            [r.id]: String(mins),
                          }));
                          await updateSessionDetails(s, {
                            stop_after_min: mins,
                          });
                          notify(`Stop timer set to ${mins} min`);
                        } else {
                          await updateSessionDetails(s, {
                            stop_after_min: null,
                          });
                          notify("Stop timer turned off");
                        }
                      } catch (e: unknown) {
                        notify((e as Error).message, "error");
                      }
                    }}
                    className={`h-4 w-7 rounded-full p-0.5 flex items-center transition-colors cursor-pointer ${
                      stopChecked
                        ? "bg-emerald-600 justify-end"
                        : "bg-gray-300 dark:bg-gray-700 justify-start"
                    }`}
                  >
                    <span className="w-3 h-3 rounded-full bg-white shadow-sm" />
                  </button>
                </div>

                {/* Station Card */}
                <article
                  className={`bg-white dark:bg-gray-800 rounded-2xl p-4 border transition-all duration-300 flex flex-col ${
                    isRunning
                      ? "border-emerald-300 dark:border-emerald-500/70 ring-4 ring-emerald-500/10 shadow-[0_14px_30px_-18px_rgba(5,150,105,0.45)]"
                      : isPaused
                        ? "border-amber-300 dark:border-amber-400/60 shadow-sm"
                        : "border-slate-200/80 dark:border-gray-700 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_10px_24px_-20px_rgba(15,23,42,0.35)]"
                  }`}
                >
                  {/* Header */}
                  <header className="flex items-center justify-between gap-2 mb-3">
                    <div className="flex items-center gap-2 min-w-0">
                      {isPaused ? (
                        <span className="px-1.5 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 text-[10px] font-semibold shrink-0">
                          Paused
                        </span>
                      ) : (
                        <span
                          className={`w-2 h-2 rounded-full shrink-0 ${
                            isRunning
                              ? "bg-emerald-500 animate-pulse"
                              : "bg-gray-400 dark:bg-gray-500"
                          }`}
                        />
                      )}
                      <h3 className="text-[13px] font-semibold text-gray-900 dark:text-white truncate leading-tight">
                        {r.name} - {r.game_type_name}
                      </h3>
                    </div>
                    {s && (
                      <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums shrink-0">
                        Start: {formatShortTime(s.started_at)}
                      </span>
                    )}
                  </header>

                  {/* Timer Well */}
                  <div
                    className={`rounded-xl px-4 py-2.5 mb-3 border flex items-center justify-between ${
                      isRunning
                        ? "bg-emerald-50/70 border-emerald-100 dark:bg-emerald-500/15 dark:border-emerald-500/40"
                        : "bg-slate-50 border-slate-100 dark:bg-gray-900/40 dark:border-gray-700"
                    }`}
                  >
                    <span
                      className={`text-2xl font-bold tabular-nums tracking-tight ${
                        isRunning
                          ? "text-emerald-900 dark:text-white"
                          : isPaused
                            ? "text-amber-600 dark:text-amber-300"
                            : "text-slate-900 dark:text-gray-400"
                      }`}
                    >
                      {formatHMS(elapsed)}
                    </span>
                    {s && (
                      <button
                        type="button"
                        title="Edit timer"
                        onClick={() => {
                          const h = Math.floor(elapsed / 3600);
                          const m = Math.floor((elapsed % 3600) / 60);
                          const sec = elapsed % 60;
                          setEditTimerModal({
                            sessionId: s.id,
                            stationName: r.name,
                            hh: String(h).padStart(2, "0"),
                            mm: String(m).padStart(2, "0"),
                            ss: String(sec).padStart(2, "0"),
                          });
                        }}
                        className="w-7 h-7 rounded-full bg-white/80 dark:bg-gray-700/80 border border-gray-200 dark:border-gray-600 flex items-center justify-center text-gray-500 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {/* 4-Button Control Bar */}
                  <div className="grid grid-flow-col auto-cols-fr gap-1 mb-2">
                    {!s ? (
                      <button
                        type="button"
                        onClick={() => startSession(r.id)}
                        className="h-7 px-2 rounded-md bg-indigo-600 hover:bg-indigo-700 text-white border border-indigo-600 text-[11.5px] font-semibold leading-none"
                      >
                        Start
                      </button>
                    ) : isPaused ? (
                      <button
                        type="button"
                        onClick={() => pauseOrResume(s)}
                        className="h-7 px-2 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-[11.5px] font-semibold leading-none"
                      >
                        Resume
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled
                        className="h-7 px-2 rounded-md bg-slate-100 dark:bg-gray-700/60 text-slate-400 dark:text-gray-500 border border-slate-200 dark:border-gray-600 text-[11.5px] font-semibold leading-none cursor-not-allowed"
                      >
                        Start
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={!s || isPaused}
                      onClick={() => s && pauseOrResume(s)}
                      className={`h-7 px-2 rounded-md text-[11.5px] font-semibold leading-none border ${
                        isRunning
                          ? "bg-slate-800 hover:bg-slate-900 text-white border-slate-800 dark:bg-gray-900 dark:border-gray-600"
                          : "bg-slate-100 dark:bg-gray-700/60 text-slate-400 dark:text-gray-500 border-slate-200 dark:border-gray-600 cursor-not-allowed"
                      }`}
                    >
                      Pause
                    </button>

                    <button
                      type="button"
                      disabled={!s}
                      onClick={() => s && markDone(s)}
                      className={`h-7 px-2 rounded-md text-[11.5px] font-semibold leading-none ${
                        s
                          ? "bg-emerald-600 hover:bg-emerald-700 text-white"
                          : "bg-slate-100 dark:bg-gray-700/60 text-slate-400 dark:text-gray-500 border border-slate-200 dark:border-gray-600 cursor-not-allowed"
                      }`}
                    >
                      Done
                    </button>

                    <button
                      type="button"
                      disabled={!s}
                      onClick={() => s && resetSession(s)}
                      className={`h-7 px-2 rounded-md text-[11.5px] font-semibold leading-none border ${
                        s
                          ? "bg-white dark:bg-gray-700 hover:bg-slate-50 dark:hover:bg-gray-600 text-slate-700 dark:text-gray-200 border-slate-200 dark:border-gray-600"
                          : "bg-white/60 dark:bg-gray-700/40 text-slate-400 dark:text-gray-500 border-slate-200 dark:border-gray-600 cursor-not-allowed"
                      }`}
                    >
                      Reset
                    </button>
                  </div>

                  {/* Collapsible 1P Details Pill */}
                  <button
                    type="button"
                    disabled={!s}
                    onClick={() =>
                      setOpenDetails((p) => ({ ...p, [r.id]: !isExpanded }))
                    }
                    className="w-full h-[30.5px] flex items-center justify-between gap-2 mt-1 px-2 rounded-md bg-gray-50 dark:bg-gray-900/50 hover:bg-gray-100 dark:hover:bg-gray-700 border border-gray-100 dark:border-gray-700 text-[11px] font-semibold text-gray-600 dark:text-gray-300 mb-2 disabled:opacity-80"
                  >
                    <span>
                      <span className="text-indigo-600 dark:text-indigo-400 font-bold">
                        {s ? `${s.players}P` : "1P"}
                      </span>{" "}
                      Details · ₹
                      {Number(breakdown?.hourly ?? r.base_rate_per_hr).toFixed(
                        2,
                      )}
                      /hr
                    </span>
                    {isExpanded ? (
                      <ChevronUp className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" />
                    )}
                  </button>

                  {/* Expanded Details */}
                  {s && isExpanded && (
                    <div className="rounded-md bg-gray-50 dark:bg-gray-900/60 border border-gray-200 dark:border-gray-700 p-2.5 mb-2 space-y-2 text-[11.5px]">
                      <div className="flex items-center justify-between">
                        <span className="text-gray-500 font-medium">
                          Players
                        </span>
                        <div className="flex gap-1">
                          {Array.from(
                            { length: maxPlayers },
                            (_, i) => i + 1,
                          ).map((n) => (
                            <button
                              key={n}
                              type="button"
                              onClick={() =>
                                updateSessionDetails(s, { players: n })
                              }
                              className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                                s.players === n
                                  ? "bg-indigo-600 text-white"
                                  : "bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700"
                              }`}
                            >
                              {n}P
                            </button>
                          ))}
                        </div>
                      </div>

                      {gt?.accessories_json?.length ? (
                        <div className="pt-1.5 border-t border-gray-200 dark:border-gray-700">
                          <div className="text-[10.5px] text-gray-500 mb-1">
                            Accessories
                          </div>
                          <div className="flex flex-wrap gap-1">
                            {gt.accessories_json.map((acc) => (
                              <button
                                key={acc.name}
                                type="button"
                                onClick={() => {
                                  const next = [
                                    ...(s.accessories_used_json || []),
                                  ];
                                  const idx = next.findIndex(
                                    (x) => x.name === acc.name,
                                  );
                                  if (idx >= 0) next[idx].qty += 1;
                                  else next.push({ ...acc, qty: 1 });
                                  updateSessionDetails(s, {
                                    accessories_used_json: next,
                                  });
                                }}
                                className="px-2 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 text-[10.5px] font-medium"
                              >
                                + {acc.name} (₹{acc.price})
                              </button>
                            ))}
                          </div>
                        </div>
                      ) : null}

                      <div className="pt-1.5 border-t border-gray-200 dark:border-gray-700">
                        <div className="text-[10.5px] text-gray-500 mb-1">
                          Snacks
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {state.snacks.map((sn) => (
                            <button
                              key={sn.id}
                              type="button"
                              onClick={() => {
                                const next = [...(s.snacks_used_json || [])];
                                const idx = next.findIndex(
                                  (x) => x.snack_id === sn.id,
                                );
                                if (idx >= 0) next[idx].qty += 1;
                                else
                                  next.push({
                                    snack_id: sn.id,
                                    name: sn.name,
                                    sale_price: Number(sn.sale_price),
                                    qty: 1,
                                  });
                                updateSessionDetails(s, {
                                  snacks_used_json: next,
                                });
                              }}
                              className="px-2 py-0.5 rounded bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 text-[10.5px] font-medium"
                            >
                              + {sn.name} (₹{sn.sale_price})
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Footer Cost Row */}
                  <footer className="pt-2 border-t border-gray-200 dark:border-gray-700 flex items-center justify-between">
                    <span className="text-xs text-gray-600 dark:text-gray-300 font-medium">
                      Cost:
                    </span>
                    <span className="text-lg font-bold tabular-nums text-gray-900 dark:text-white">
                      {formatCurrency(liveCost)}
                    </span>
                  </footer>
                </article>

                {/* Below Active Card: Enter Customer Details (Optional) */}
                {s && (
                  <div>
                    <button
                      type="button"
                      onClick={() =>
                        setOpenCustomer((p) => ({ ...p, [r.id]: !p[r.id] }))
                      }
                      className="w-full text-[11px] font-semibold text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white text-center py-0.5"
                    >
                      {openCustomer[r.id]
                        ? "Hide Customer Details"
                        : "Enter Customer Details (Optional)"}
                    </button>
                    {openCustomer[r.id] && (
                      <div className="grid grid-cols-2 gap-1.5 mt-1">
                        <input
                          type="text"
                          placeholder="Customer name"
                          value={
                            custDrafts[s.id]?.name ?? s.customer_name ?? ""
                          }
                          onChange={(e) =>
                            setCustDrafts((prev) => ({
                              ...prev,
                              [s.id]: {
                                name: e.target.value,
                                phone:
                                  prev[s.id]?.phone ?? s.customer_phone ?? "",
                              },
                            }))
                          }
                          onBlur={(e) =>
                            updateSessionDetails(s, {
                              customer_name: e.target.value,
                            })
                          }
                          className="px-2.5 py-1 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-[11.5px]"
                        />
                        <input
                          type="tel"
                          inputMode="numeric"
                          placeholder="Customer phone"
                          value={
                            custDrafts[s.id]?.phone ?? s.customer_phone ?? ""
                          }
                          onChange={(e) =>
                            setCustDrafts((prev) => ({
                              ...prev,
                              [s.id]: {
                                name: prev[s.id]?.name ?? s.customer_name ?? "",
                                phone: e.target.value,
                              },
                            }))
                          }
                          onBlur={(e) =>
                            updateSessionDetails(s, {
                              customer_phone: e.target.value,
                            })
                          }
                          className="px-2.5 py-1 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-[11.5px]"
                        />
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </section>
      </div>

      {/* Right Column (354px Fixed): Action Bar + Sticky Billing Card */}
      <aside
        aria-label="Billing and Quick Actions"
        className="order-1 lg:order-2 flex flex-col gap-3 lg:sticky lg:top-[89px]"
      >
        {/* Top-Right Action Bar (354x46px) */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-white dark:bg-gray-800 rounded-2xl border border-slate-200/80 dark:border-gray-700 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_10px_24px_-20px_rgba(15,23,42,0.35)]">
          <div className="flex items-center gap-1.5 whitespace-nowrap">
            <span className="text-[11px] font-semibold uppercase text-gray-500 dark:text-gray-400">
              REVENUE
            </span>
            <span className="text-[13px] font-bold tabular-nums text-gray-900 dark:text-white">
              {hideRev ? "₹****" : formatCurrency(state.todayRevenue.total)}
            </span>
            <button
              type="button"
              onClick={() => setHideRev((h) => !h)}
              aria-label="Toggle today's revenue"
              className="text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white flex items-center"
            >
              {hideRev ? (
                <Eye className="w-3.5 h-3.5" />
              ) : (
                <EyeOff className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setSnackCart([]);
                setSnacksModal(true);
              }}
              className="h-7 px-2 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 text-xs font-medium flex items-center gap-1 whitespace-nowrap"
            >
              <Coffee className="w-3.5 h-3.5" /> Snacks Sale
            </button>
            <button
              type="button"
              disabled={!runningList.length || !idleList.length}
              onClick={() => {
                setTransferFrom(runningList[0]?.id || 0);
                setTransferTo(idleList[0]?.id || 0);
                setTransferModal(true);
              }}
              className="h-7 px-2 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-100 text-xs font-medium flex items-center gap-1 whitespace-nowrap disabled:opacity-40"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" /> Transfer
            </button>
          </div>
        </div>

        {/* Sticky Billing Card */}
        <section className="bg-white dark:bg-gray-800 rounded-2xl p-4 lg:p-5 border border-slate-200/80 dark:border-gray-700 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_18px_40px_-24px_rgba(15,23,42,0.35)] flex flex-col gap-3.5">
          {/* Header */}
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">
              Billing
            </h2>
            {state.pendingBilling.length > 0 && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setSelectedIds(
                      allSelected ? [] : state.pendingBilling.map((b) => b.id),
                    )
                  }
                  className="text-[12px] font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
                >
                  {allSelected ? "Unselect all" : "Select all"}
                </button>
                <span className="text-[11px] text-gray-500 dark:text-gray-400 tabular-nums">
                  {selectedIds.length} of {state.pendingBilling.length} selected
                </span>
              </div>
            )}
          </div>

          {/* Completed Sessions */}
          {state.pendingBilling.length === 0 ? (
            <div className="py-6 text-center text-xs font-semibold text-gray-500 dark:text-gray-400 border border-dashed border-gray-200 dark:border-gray-700 rounded-xl px-4">
              No completed sessions yet. Click &quot;Done&quot; on a station to
              add it here.
            </div>
          ) : (
            <div className="space-y-2 max-h-60 sm:max-h-72 overflow-y-auto">
              {state.pendingBilling.map((b) => {
                const checked = selectedIds.includes(b.id);
                const sub =
                  Number(b.gaming_cost) +
                  Number(b.accessories_cost) +
                  Number(b.snacks_cost);
                return (
                  <div
                    key={b.id}
                    className={`rounded-md border shadow-sm transition-colors ${
                      checked
                        ? "border-blue-500 bg-blue-50/70 dark:bg-blue-950/20"
                        : "border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900/40"
                    }`}
                  >
                    <div className="p-2.5 flex items-start justify-between gap-2">
                      <label className="flex items-center gap-2 cursor-pointer min-w-0">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) =>
                            setSelectedIds((prev) =>
                              e.target.checked
                                ? [...prev, b.id]
                                : prev.filter((x) => x !== b.id),
                            )
                          }
                          className="w-4 h-4 rounded text-blue-600"
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-semibold truncate">
                            {b.resource_name}
                            {b.customer_name && (
                              <span className="ml-1.5 font-normal text-indigo-600 dark:text-indigo-400">
                                · {b.customer_name}
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] font-semibold text-gray-500 tabular-nums">
                            {formatShortTime(b.started_at)} –{" "}
                            {formatShortTime(b.ended_at)} ·{" "}
                            {formatHMS(b.duration_sec)}
                          </div>
                        </div>
                      </label>
                      <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-semibold uppercase shrink-0">
                        DONE
                      </span>
                    </div>

                    <div className="px-3 pb-2.5 pt-2 border-t border-gray-200/80 dark:border-gray-700 bg-gray-50/80 dark:bg-gray-900/40 rounded-b-md space-y-1.5">
                      {(() => {
                        const gt = gameTypeMap.get(b.game_type_id);
                        const intervalMin = Math.max(
                          1,
                          Number(gt?.billing_interval_min || 60),
                        );
                        const units = Math.max(
                          1,
                          Math.ceil(b.duration_sec / 60 / intervalMin),
                        );
                        return (
                          <div className="flex justify-between text-[11.5px] text-gray-600 dark:text-gray-300">
                            <span>
                              Base ({b.players}P) × {units}{" "}
                              {units === 1 ? "unit" : "units"} ({intervalMin}{" "}
                              min)
                            </span>
                            <span className="tabular-nums">
                              {formatCurrency(b.gaming_cost)}
                            </span>
                          </div>
                        );
                      })()}
                      {Number(b.snacks_cost) > 0 && (
                        <div className="flex justify-between text-[11.5px] text-gray-600 dark:text-gray-300">
                          <span>Snacks</span>
                          <span className="tabular-nums">
                            {formatCurrency(b.snacks_cost)}
                          </span>
                        </div>
                      )}
                      {Number(b.accessories_cost) > 0 && (
                        <div className="flex justify-between text-[11.5px] text-gray-600 dark:text-gray-300">
                          <span>Accessories</span>
                          <span className="tabular-nums">
                            {formatCurrency(b.accessories_cost)}
                          </span>
                        </div>
                      )}
                      <div className="flex items-center justify-between pt-1.5 border-t border-gray-200 dark:border-gray-700">
                        <span className="text-sm font-semibold tabular-nums">
                          Total: {formatCurrency(sub)}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => continueSession(b)}
                            className="px-2 py-1 rounded-md bg-emerald-50 text-emerald-700 hover:bg-emerald-100 text-[11px] font-medium inline-flex items-center gap-1"
                          >
                            <Play className="w-3 h-3" /> Continue
                          </button>
                          <button
                            type="button"
                            onClick={() => resetSession(b)}
                            className="px-2 py-1 rounded-md bg-rose-50 text-rose-700 hover:bg-rose-100 text-[11px] font-medium inline-flex items-center gap-1"
                          >
                            <X className="w-3 h-3" /> Reset
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Discount / Adjustment Accordion */}
          <div className="bg-gray-50 dark:bg-gray-900/50 p-3 rounded-md border border-gray-200 dark:border-gray-700 space-y-2.5">
            <button
              type="button"
              onClick={() => setDiscOpen((o) => !o)}
              className="w-full flex items-center justify-between text-xs font-semibold text-gray-700 dark:text-gray-200"
            >
              <span>Discount / Adjustment</span>
              {discOpen ? (
                <ChevronUp className="w-4 h-4 text-gray-400" />
              ) : (
                <ChevronDown className="w-4 h-4 text-gray-400" />
              )}
            </button>
            {discOpen && (
              <div className="space-y-2 pt-1">
                <div className="flex items-center gap-2">
                  <label className="flex items-center gap-1.5 text-[11.5px] text-gray-600 dark:text-gray-300">
                    <input
                      type="checkbox"
                      checked={discPercent}
                      onChange={(e) => setDiscPercent(e.target.checked)}
                      className="w-3.5 h-3.5 accent-blue-600"
                    />
                    % discount
                  </label>
                  <div className="flex-1 relative flex items-center">
                    <input
                      type="number"
                      min="0"
                      value={discVal}
                      onChange={(e) => setDiscVal(e.target.value)}
                      className="w-full px-3 py-1.5 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-lg text-sm font-semibold tabular-nums"
                    />
                    <span className="ml-1.5 text-xs text-gray-500">
                      {discPercent ? "%" : "₹"}
                    </span>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-3 text-[11px] text-gray-500">
                  <span>Discount on:</span>
                  <label className="flex items-center gap-1 opacity-70">
                    <input type="checkbox" checked={discGaming} disabled />{" "}
                    Gaming
                  </label>
                  <label className="flex items-center gap-1">
                    <input
                      type="checkbox"
                      checked={discFood}
                      onChange={(e) => setDiscFood(e.target.checked)}
                    />{" "}
                    Food & Beverages
                  </label>
                  <label className="flex items-center gap-1">
                    <input
                      type="checkbox"
                      checked={discAcc}
                      onChange={(e) => setDiscAcc(e.target.checked)}
                    />{" "}
                    Accessories
                  </label>
                </div>
              </div>
            )}
          </div>

          {/* Final Total Row */}
          <div className="pt-3 pb-1 border-t border-gray-200 dark:border-gray-700 flex items-baseline justify-between">
            <span className="text-sm font-semibold text-gray-700 dark:text-gray-300">
              Final Total:
            </span>
            <span className="text-[30px] leading-9 font-bold tabular-nums text-gray-900 dark:text-white">
              {formatCurrency(billTotal)}
            </span>
          </div>

          {/* Customer Inputs */}
          <div className="space-y-2.5">
            <input
              type="tel"
              inputMode="numeric"
              placeholder="Customer Phone Number"
              value={billPhone}
              onChange={(e) => setBillPhone(e.target.value)}
              className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-3 py-2 text-[13px]"
            />
            <input
              type="text"
              placeholder="Customer Name"
              value={billName}
              onChange={(e) => setBillName(e.target.value)}
              className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-3 py-2 text-[13px]"
            />
          </div>

          {/* Primary CTA (44px tall) */}
          <button
            type="button"
            disabled={!selectedIds.length}
            onClick={() => {
              setPayMode("");
              setSplitCash("");
              setSplitOnline("");
              setReviewModalOpen(true);
            }}
            className={`w-full h-[44px] rounded-md font-medium text-sm shadow-sm transition-colors ${
              selectedIds.length
                ? "bg-blue-600 hover:bg-blue-700 text-white"
                : "bg-gray-300 dark:bg-gray-700 text-gray-500 dark:text-gray-400 cursor-not-allowed"
            }`}
          >
            Generate Invoice
          </button>
        </section>
      </aside>

      {/* Transfer Modal */}
      {transferModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">Transfer Station</h3>
              <button type="button" onClick={() => setTransferModal(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3 text-sm">
              <div>
                <label className="block text-xs text-gray-500 mb-1">
                  From Running Station
                </label>
                <select
                  value={transferFrom}
                  onChange={(e) => setTransferFrom(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900"
                >
                  {runningList.map((s) => {
                    const r = state.resources.find(
                      (x) => x.id === s.resource_id,
                    );
                    return (
                      <option key={s.id} value={s.id}>
                        {r?.name} ({s.customer_name || "Walk-in"})
                      </option>
                    );
                  })}
                </select>
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">
                  To Idle Station
                </label>
                <select
                  value={transferTo}
                  onChange={(e) => setTransferTo(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900"
                >
                  {idleList.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name} ({r.game_type_name})
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setTransferModal(false)}
                className="h-8 px-3 rounded-lg border border-gray-200 dark:border-gray-700 text-xs"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  await apiFetch(
                    `/api/dashboard/sessions/${transferFrom}/transfer`,
                    {
                      method: "POST",
                      body: JSON.stringify({ to_resource_id: transferTo }),
                    },
                  );
                  setTransferModal(false);
                  notify("Session transferred");
                  loadState();
                }}
                className="h-8 px-3.5 rounded-lg bg-blue-600 text-white text-xs font-medium"
              >
                Confirm Transfer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Standalone Snacks Sale Modal */}
      {snacksModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">Counter Snacks Sale</h3>
              <button type="button" onClick={() => setSnacksModal(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="search"
              placeholder="Search snacks..."
              value={snackSearch}
              onChange={(e) => setSnackSearch(e.target.value)}
              className="w-full px-3 py-1.5 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-xs"
            />
            <div className="flex flex-wrap gap-1.5">
              {state.snacks
                .filter((sn) =>
                  sn.name.toLowerCase().includes(snackSearch.toLowerCase()),
                )
                .map((sn) => (
                  <button
                    key={sn.id}
                    type="button"
                    onClick={() =>
                      setSnackCart((prev) => {
                        const idx = prev.findIndex((x) => x.snack_id === sn.id);
                        if (idx >= 0) {
                          const copy = [...prev];
                          copy[idx] = { ...copy[idx], qty: copy[idx].qty + 1 };
                          return copy;
                        }
                        return [
                          ...prev,
                          {
                            snack_id: sn.id,
                            name: sn.name,
                            sale_price: Number(sn.sale_price),
                            qty: 1,
                          },
                        ];
                      })
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 text-xs font-medium"
                  >
                    <Plus className="w-3 h-3" /> {sn.name} (₹{sn.sale_price})
                  </button>
                ))}
            </div>
            {snackCart.length > 0 && (
              <div className="divide-y divide-gray-200 dark:divide-gray-700 text-xs">
                {snackCart.map((c) => (
                  <div key={c.snack_id} className="py-1.5 flex justify-between">
                    <span>
                      {c.name} × {c.qty}
                    </span>
                    <span className="font-semibold">
                      {formatCurrency(c.sale_price * c.qty)}
                    </span>
                  </div>
                ))}
              </div>
            )}
            <div className="grid grid-cols-4 gap-2 text-xs">
              <input
                type="text"
                placeholder="Customer Name"
                value={snackCustName}
                onChange={(e) => setSnackCustName(e.target.value)}
                className="px-2.5 py-1.5 rounded border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900"
              />
              <input
                type="text"
                placeholder="Phone"
                value={snackCustPhone}
                onChange={(e) => setSnackCustPhone(e.target.value)}
                className="px-2.5 py-1.5 rounded border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900"
              />
              <input
                type="number"
                min="0"
                placeholder="Disc ₹"
                value={snackDiscount}
                onChange={(e) => setSnackDiscount(e.target.value)}
                className="px-2.5 py-1.5 rounded border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900"
              />
              <select
                value={snackPayMode}
                onChange={(e) =>
                  setSnackPayMode(e.target.value as "Cash" | "Online")
                }
                className="px-2.5 py-1.5 rounded border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900"
              >
                <option value="Cash">Cash</option>
                <option value="Online">Online</option>
              </select>
            </div>
            <div className="flex justify-between items-center pt-2 border-t border-gray-200 dark:border-gray-700">
              <div className="text-sm font-bold">
                Total:{" "}
                {formatCurrency(
                  Math.max(
                    0,
                    snackCart.reduce(
                      (sum, i) => sum + i.sale_price * i.qty,
                      0,
                    ) - Number(snackDiscount || 0),
                  ),
                )}
              </div>
              <button
                type="button"
                disabled={!snackCart.length}
                onClick={async () => {
                  const res = await apiFetch<{
                    invoice: {
                      invoice_no: string;
                      total_amount: number;
                      payment_mode: string;
                      customer_name: string;
                      customer_phone: string;
                    };
                  }>("/api/dashboard/snacks-sale", {
                    method: "POST",
                    body: JSON.stringify({
                      items: snackCart,
                      customer_name: snackCustName,
                      customer_phone: snackCustPhone,
                      payment_mode: snackPayMode,
                      discount_amount: Number(snackDiscount || 0),
                    }),
                  });
                  setSnacksModal(false);
                  setSnackSearch("");
                  setSnackDiscount("0");
                  setReceiptModal(res.invoice);
                  notify(`Snack bill ${res.invoice.invoice_no} generated`);
                  loadState();
                }}
                className="h-8 px-3.5 rounded-lg bg-blue-600 text-white text-xs font-medium disabled:opacity-40"
              >
                Generate Bill
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Review Invoice Modal (GameBiller Generate Invoice flow) */}
      {reviewModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-2 sm:p-4">
          <div className="max-w-[98vw] sm:max-w-[760px] w-full max-h-[95vh] rounded-xl shadow-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 flex flex-col overflow-hidden">
            {/* Header */}
            <div className="p-3 sm:p-4 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-lg sm:text-xl font-semibold text-gray-900 dark:text-white leading-tight">
                  Invoice
                </h2>
                <p className="text-xs sm:text-sm font-light text-gray-500 dark:text-gray-400">
                  Review invoice
                </p>
              </div>
              <div className="flex items-center gap-1.5 relative">
                <button
                  type="button"
                  title="Print POS Thermal Receipt"
                  onClick={() => window.print()}
                  className="p-2 bg-gray-50 text-gray-700 border border-gray-200 rounded-md hover:bg-gray-100"
                >
                  <Printer className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  title="Print settings"
                  onClick={() => setPrintSettingsOpen((o) => !o)}
                  className="h-8 w-8 rounded-lg border border-gray-200 bg-gray-50 text-gray-500 hover:bg-gray-100 flex items-center justify-center"
                >
                  <Settings className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  aria-label="Close"
                  onClick={() => setReviewModalOpen(false)}
                  className="h-8 w-8 rounded-lg text-gray-500 hover:text-red-500 hover:bg-red-50 flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
                {printSettingsOpen && (
                  <div className="absolute right-0 top-10 z-20 w-64 rounded-xl border border-gray-200 bg-white p-3 shadow-xl text-gray-800 space-y-2.5">
                    <div className="text-[11px] uppercase tracking-wide text-gray-400 font-semibold">
                      Print settings · this device
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {(["80mm", "58mm"] as const).map((w) => (
                        <button
                          key={w}
                          type="button"
                          onClick={() => {
                            setPaperWidth(w);
                            localStorage.setItem("pos_paper_width", w);
                          }}
                          className={`py-1.5 rounded-lg border text-xs font-medium ${
                            paperWidth === w
                              ? "border-blue-600 bg-blue-50 text-blue-700"
                              : "border-gray-200 bg-white text-gray-600"
                          }`}
                        >
                          {w === "80mm" ? "80 mm" : "58 mm"}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Action Bar */}
            <div className="px-4 py-3 bg-gray-50 dark:bg-gray-900/60 border-b border-gray-200 dark:border-gray-700 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative w-full sm:w-48">
                  <CreditCard className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <select
                    aria-label="Payment Mode"
                    value={payMode}
                    onChange={(e) =>
                      setPayMode(
                        e.target.value as
                          "" | "Cash" | "Online" | "Split" | "Credit",
                      )
                    }
                    className={`h-9 pl-8 pr-7 w-full rounded-lg border bg-white dark:bg-gray-800 text-[13px] font-medium ${
                      !payMode
                        ? "border-red-300 dark:border-red-500 text-red-600"
                        : "border-gray-300 dark:border-gray-600"
                    }`}
                  >
                    <option value="">Payment Mode *</option>
                    <option value="Cash">Cash Payment</option>
                    <option value="Online">Online / UPI</option>
                    <option value="Split">Split (Cash + UPI)</option>
                    <option value="Credit">Credits</option>
                  </select>
                </div>

                {payMode === "Split" && (
                  <div className="flex items-center gap-1.5">
                    <div className="flex items-center border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 px-2 h-9">
                      <span className="text-xs text-gray-400 mr-1">₹</span>
                      <input
                        type="number"
                        placeholder="Cash"
                        value={splitCash}
                        onChange={(e) => setSplitCash(e.target.value)}
                        className="w-20 text-xs bg-transparent outline-none"
                      />
                    </div>
                    <div className="flex items-center border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 px-2 h-9">
                      <span className="text-xs text-gray-400 mr-1">₹</span>
                      <input
                        type="number"
                        placeholder="Online"
                        value={splitOnline}
                        onChange={(e) => setSplitOnline(e.target.value)}
                        className="w-20 text-xs bg-transparent outline-none"
                      />
                    </div>
                  </div>
                )}

                {payMode === "Credit" && (
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="text-gray-500 font-medium">
                      Collecting now (optional):
                    </span>
                    <input
                      type="number"
                      placeholder="Cash now"
                      value={splitCash}
                      onChange={(e) => setSplitCash(e.target.value)}
                      className="w-24 h-8 px-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800"
                    />
                    <input
                      type="number"
                      placeholder="Online now"
                      value={splitOnline}
                      onChange={(e) => setSplitOnline(e.target.value)}
                      className="w-24 h-8 px-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800"
                    />
                    <span className="text-[11px] text-amber-600">
                      The whole bill — {formatCurrency(billTotal)} — goes on
                      pending payment.
                    </span>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2 ml-auto">
                {billPhone.trim() && (
                  <a
                    href={`https://wa.me/${billPhone.trim()}?text=${encodeURIComponent(
                      `${state.shopSettings.shop_name || "Turbo Gaming Zone"} | Total: ₹${billTotal}`,
                    )}`}
                    target="_blank"
                    rel="noreferrer"
                    className="h-9 px-3 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 text-[13px] font-medium inline-flex items-center gap-1.5"
                  >
                    <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
                  </a>
                )}
                <button
                  type="button"
                  onClick={confirmGenerateInvoice}
                  className="h-9 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[13px] font-semibold shadow-sm inline-flex items-center gap-1.5"
                >
                  <Check className="w-4 h-4" />
                  {payMode === "Credit" ? "Mark as Pending" : "Mark as Paid"}
                </button>
              </div>
            </div>

            {/* Paper Preview */}
            <div className="flex-1 overflow-y-auto bg-slate-100 dark:bg-gray-900 p-4 sm:p-5">
              <InvoiceTicket
                shopName={state.shopSettings.shop_name || "Turbo Gaming Zone"}
                invoiceNo="PREVIEW INVOICE"
                createdAt={new Date()}
                customerName={billName}
                customerPhone={billPhone}
                sessions={selectedBills.map((b) => ({
                  id: b.id,
                  resource_name: b.resource_name || "Station",
                  game_type_name: b.game_type_name,
                  players: b.players,
                  duration_sec: b.duration_sec,
                  gaming_cost: b.gaming_cost,
                  snacks_cost: b.snacks_cost,
                  accessories_cost: b.accessories_cost,
                  interval_min:
                    gameTypeMap.get(b.game_type_id)?.billing_interval_min || 60,
                }))}
                snacks={selectedBills.flatMap((b) =>
                  (b.snacks_used_json || []).map((sn) => ({
                    snack_name: sn.name,
                    qty: sn.qty,
                    line_total: sn.sale_price * sn.qty,
                  })),
                )}
                discountAmount={billDisc}
                taxAmount={billTax}
                totalAmount={billTotal}
                showStamp={false}
              />
            </div>
          </div>
        </div>
      )}

      {/* Edit Timer Modal */}
      {editTimerModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">
                Edit timer — {editTimerModal.stationName}
              </h3>
              <button type="button" onClick={() => setEditTimerModal(null)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-gray-500">
              Set the elapsed time for this session.
            </p>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div>
                <label className="block text-[11px] text-gray-500 mb-1">
                  HH
                </label>
                <input
                  type="number"
                  min="0"
                  value={editTimerModal.hh}
                  onChange={(e) =>
                    setEditTimerModal({ ...editTimerModal, hh: e.target.value })
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-center font-semibold tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[11px] text-gray-500 mb-1">
                  MM
                </label>
                <input
                  type="number"
                  min="0"
                  max="59"
                  value={editTimerModal.mm}
                  onChange={(e) =>
                    setEditTimerModal({ ...editTimerModal, mm: e.target.value })
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-center font-semibold tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[11px] text-gray-500 mb-1">
                  SS
                </label>
                <input
                  type="number"
                  min="0"
                  max="59"
                  value={editTimerModal.ss}
                  onChange={(e) =>
                    setEditTimerModal({ ...editTimerModal, ss: e.target.value })
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-center font-semibold tabular-nums"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditTimerModal(null)}
                className="h-8 px-3 rounded-lg border border-gray-200 dark:border-gray-700 text-xs"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  const totalSec =
                    Number(editTimerModal.hh || 0) * 3600 +
                    Number(editTimerModal.mm || 0) * 60 +
                    Number(editTimerModal.ss || 0);
                  await apiFetch(
                    `/api/dashboard/sessions/${editTimerModal.sessionId}/edit-timer`,
                    {
                      method: "POST",
                      body: JSON.stringify({ elapsed_sec: totalSec }),
                    },
                  );
                  setEditTimerModal(null);
                  notify("Timer updated");
                  loadState();
                }}
                className="h-8 px-3.5 rounded-lg bg-blue-600 text-white text-xs font-medium"
              >
                Update timer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Invoice Receipt Modal */}
      {receiptModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 p-5 space-y-4 text-center">
            <div className="text-emerald-600 font-bold text-lg">
              Invoice Generated
            </div>
            <div className="text-sm font-semibold">
              {receiptModal.invoice_no}
            </div>
            <div className="text-2xl font-bold tabular-nums">
              {formatCurrency(receiptModal.total_amount)}
            </div>
            <div className="text-xs text-gray-500">
              {receiptModal.payment_mode} ·{" "}
              {receiptModal.customer_name || "Walk-in"}
            </div>
            <div className="flex gap-2 justify-center pt-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1 h-8 px-3 rounded-lg border border-gray-200 dark:border-gray-700 text-xs font-medium"
              >
                <Printer className="w-3.5 h-3.5" /> Print
              </button>
              <a
                href={`https://wa.me/${receiptModal.customer_phone || ""}?text=${encodeURIComponent(
                  `${state.shopSettings.whatsapp_message || "Bill"} | ${receiptModal.invoice_no}: ₹${receiptModal.total_amount}`,
                )}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 h-8 px-3 rounded-lg bg-emerald-600 text-white text-xs font-medium"
              >
                <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
              </a>
              <button
                type="button"
                onClick={() => setReceiptModal(null)}
                className="h-8 px-3 rounded-lg bg-blue-600 text-white text-xs font-medium"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
